import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, BarChart3, Bell, CheckCircle2, Globe, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { apiRequest } from '../../api/client';
import DomainsD3Charts from './DomainsD3Charts';
import InvoiceTemplateModal, {
  type EnrichedInvoiceDocument,
  type ErpCompanyContext,
  type ErpInvoiceProfileContext,
} from './InvoiceTemplateModal';
import {
  buildDomainHostingAnalytics,
  calculateKaiaQuoteTotal,
  calculateMarkupMarginPct,
  calculatePriceFromMarginEuro,
  calculatePriceFromMarginPct,
  computeNextRenewalDate,
  KAIA_MODULAR_EXTRAS,
  KAIA_SERVICES_CATALOG,
  type DomainHostingPeriod,
  type DomainRenewalStatus,
  type SubscriptionSummaryCategory,
} from '../../utils/facturascriptsMath';

interface ClientItem {
  codcliente: string;
  nombre: string;
  cifnif: string;
}

interface SupplierItem {
  codproveedor: string;
  nombre: string;
}

interface DomainHostingItem {
  id: number;
  codcliente: string;
  nombre_cliente: string;
  tipo: 'Dominio' | 'Hosting' | 'Pack';
  dominio: string;
  proveedor: string;
  codproveedor: string;
  plan_servicio: string;
  fecha_compra: string;
  fecha_renovacion: string;
  coste_compra: number;
  precio_cliente: number;
  periodicidad: DomainHostingPeriod;
  titularidad: 'Cliente' | 'Agencia';
  autorenovar: number;
  estado: 'Activo' | 'Por renovar' | 'Suspendido' | 'Transferido';
  notas_tecnicas: string;
  codigo_factura_compra: string;
  codigo_factura_venta: string;
  margenEuro: number;
  margenPct: number;
  daysUntilRenewal: number;
  renewalStatus: DomainRenewalStatus;
}

interface DomainHostingResponse {
  items: DomainHostingItem[];
  totals: {
    activeCount: number;
    totalCost: number;
    totalClientPrice: number;
    totalMargin: number;
    dueSoonCount: number;
  };
}

type SubTab = 'dashboard' | 'registry' | 'kaia-pricing' | 'kaia-audit';

const DISMISSED_ALERTS_KEY = 'fs_dh_dismissed_alerts_v1';

function makeAlertKey(id: number, renewalDate: string): string {
  return `${id}:${renewalDate}`;
}

export default function DomainsHostingView({
  company,
  invoiceProfile,
}: {
  company?: ErpCompanyContext;
  invoiceProfile?: ErpInvoiceProfileContext;
}) {
  const [subTab, setSubTab] = useState<SubTab>('dashboard');
  const [selectedChartCategory, setSelectedChartCategory] = useState<SubscriptionSummaryCategory | 'all'>('all');
  const [showDismissedAlerts, setShowDismissedAlerts] = useState(false);
  const [dismissedAlertKeys, setDismissedAlertKeys] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(DISMISSED_ALERTS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  });
  const [data, setData] = useState<DomainHostingResponse>({
    items: [],
    totals: { activeCount: 0, totalCost: 0, totalClientPrice: 0, totalMargin: 0, dueSoonCount: 0 },
  });
  const [clients, setClients] = useState<ClientItem[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierItem[]>([]);
  const [filterClient, setFilterClient] = useState('');
  const [filterTipo, setFilterTipo] = useState<'Todos' | 'Dominio' | 'Hosting' | 'Pack'>('Todos');
  const [search, setSearch] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [marginEurDraft, setMarginEurDraft] = useState<string | null>(null);
  const [marginPctDraft, setMarginPctDraft] = useState<string | null>(null);
  const [previewInvoice, setPreviewInvoice] = useState<EnrichedInvoiceDocument | null>(null);

  const openInvoiceByCode = async (codigo: string) => {
    try {
      const doc = await apiRequest<EnrichedInvoiceDocument>(`/api/documents/by-code/${encodeURIComponent(codigo)}`);
      setPreviewInvoice(doc);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : `No se pudo abrir la factura ${codigo}.`);
    }
  };

  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({
    codcliente: '',
    tipo: 'Pack' as 'Dominio' | 'Hosting' | 'Pack',
    dominio: '',
    proveedor: 'DonDominio',
    codproveedor: '',
    plan_servicio: 'WordPress NVMe + Dominio .es',
    fecha_compra: today,
    fecha_renovacion: computeNextRenewalDate(today, 'Anual'),
    coste_compra: 45,
    precio_cliente: 120,
    periodicidad: 'Anual' as DomainHostingPeriod,
    titularidad: 'Cliente' as 'Cliente' | 'Agencia',
    autorenovar: true,
    estado: 'Activo' as 'Activo' | 'Por renovar' | 'Suspendido' | 'Transferido',
    notas_tecnicas: '',
    generarFacturaVenta: false,
    generarFacturaCompra: false,
  });

  // Configurador de presupuestos Grupo KAIA
  const [quoteClient, setQuoteClient] = useState('');
  const [baseCode, setBaseCode] = useState<'WEB-LANDING' | 'WEB-REDISENO' | 'WEB-CORP'>('WEB-CORP');
  const [extraPages, setExtraPages] = useState(0);
  const [extraLanguages, setExtraLanguages] = useState(0);
  const [includeBooking, setIncludeBooking] = useState(false);
  const [includeCatalog, setIncludeCatalog] = useState(false);
  const [includeLocalSeo, setIncludeLocalSeo] = useState(false);
  const [includeMaintenance, setIncludeMaintenance] = useState(true);
  const [domainHostingPrice, setDomainHostingPrice] = useState(0);

  const loadAll = useCallback(async () => {
    try {
      const [dhRes, cliRes, supRes] = await Promise.all([
        apiRequest<DomainHostingResponse>('/api/domains-hosting'),
        apiRequest<ClientItem[]>('/api/customers'),
        apiRequest<SupplierItem[]>('/api/suppliers'),
      ]);
      setData(dhRes);
      setClients(cliRes);
      setSuppliers(supRes);
      if (cliRes.length > 0) {
        setForm((prev) => (prev.codcliente ? prev : { ...prev, codcliente: cliRes[0].codcliente }));
        setQuoteClient((prev) => prev || cliRes[0].codcliente);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error cargando dominios y hosting.');
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.items.filter((item) => {
      if (filterClient && item.codcliente !== filterClient) return false;
      if (filterTipo !== 'Todos' && item.tipo !== filterTipo) return false;
      if (!q) return true;
      return (
        item.dominio.toLowerCase().includes(q) ||
        item.nombre_cliente.toLowerCase().includes(q) ||
        item.proveedor.toLowerCase().includes(q) ||
        item.plan_servicio.toLowerCase().includes(q)
      );
    });
  }, [data.items, filterClient, filterTipo, search]);

  const analytics = useMemo(() => buildDomainHostingAnalytics(data.items), [data.items]);

  const unreadNotifications = useMemo(
    () =>
      analytics.notifications.filter(
        (n) => !dismissedAlertKeys.includes(makeAlertKey(n.id, n.fecha_renovacion))
      ),
    [analytics.notifications, dismissedAlertKeys]
  );

  const visibleNotifications = useMemo(
    () => (showDismissedAlerts ? analytics.notifications : unreadNotifications),
    [analytics.notifications, unreadNotifications, showDismissedAlerts]
  );

  const dashboardFilteredItems = useMemo(() => {
    if (selectedChartCategory === 'all') return data.items;
    return data.items.filter((item) => {
      if (item.estado === 'Suspendido' || item.estado === 'Transferido') {
        return selectedChartCategory === 'inactivas';
      }
      if (item.daysUntilRenewal < 0) return selectedChartCategory === 'vencidas';
      if (item.daysUntilRenewal <= 30) return selectedChartCategory === 'proximas';
      return selectedChartCategory === 'activas';
    });
  }, [data.items, selectedChartCategory]);

  const persistDismissedKeys = (nextKeys: string[]) => {
    setDismissedAlertKeys(nextKeys);
    try {
      window.localStorage.setItem(DISMISSED_ALERTS_KEY, JSON.stringify(nextKeys));
    } catch {
      // Ignora cuotas de almacenamiento local si el entorno bloquea storage
    }
  };

  const toggleDismissNotification = (id: number, renewalDate: string) => {
    const key = makeAlertKey(id, renewalDate);
    if (dismissedAlertKeys.includes(key)) {
      persistDismissedKeys(dismissedAlertKeys.filter((k) => k !== key));
    } else {
      persistDismissedKeys([...dismissedAlertKeys, key]);
    }
  };

  const dismissAllNotifications = () => {
    const next = Array.from(
      new Set([
        ...dismissedAlertKeys,
        ...analytics.notifications.map((n) => makeAlertKey(n.id, n.fecha_renovacion)),
      ])
    );
    persistDismissedKeys(next);
  };

  const liveFormMargin = useMemo(() => {
    const coste = Number(form.coste_compra || 0);
    const precio = Number(form.precio_cliente || 0);
    const margin = precio - coste;
    const pct = calculateMarkupMarginPct(coste, precio);
    return { margin, pct };
  }, [form.coste_compra, form.precio_cliente]);

  const kaiaQuote = useMemo(
    () =>
      calculateKaiaQuoteTotal({
        baseCode,
        extraPages,
        extraLanguages,
        includeBooking,
        includeCatalog,
        includeLocalSeo,
        includeMaintenance,
        domainHostingPrice,
      }),
    [baseCode, extraPages, extraLanguages, includeBooking, includeCatalog, includeLocalSeo, includeMaintenance, domainHostingPrice]
  );

  const resetForm = () => {
    setEditingId(null);
    setMarginEurDraft(null);
    setMarginPctDraft(null);
    setForm({
      codcliente: clients[0]?.codcliente || '',
      tipo: 'Pack',
      dominio: '',
      proveedor: 'DonDominio',
      codproveedor: '',
      plan_servicio: 'WordPress NVMe + Dominio .es',
      fecha_compra: today,
      fecha_renovacion: computeNextRenewalDate(today, 'Anual'),
      coste_compra: 45,
      precio_cliente: 120,
      periodicidad: 'Anual',
      titularidad: 'Cliente',
      autorenovar: true,
      estado: 'Activo',
      notas_tecnicas: '',
      generarFacturaVenta: false,
      generarFacturaCompra: false,
    });
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await apiRequest<{
        id: number;
        codigoFacturaVenta?: string;
        codigoFacturaCompra?: string;
      }>('/api/domains-hosting', {
        method: 'POST',
        body: JSON.stringify({
          ...(editingId ? { id: editingId } : {}),
          ...form,
        }),
      });
      const extraFact = [
        res.codigoFacturaVenta ? `Factura venta ${res.codigoFacturaVenta}` : '',
        res.codigoFacturaCompra ? `Factura compra ${res.codigoFacturaCompra}` : '',
      ]
        .filter(Boolean)
        .join(' · ');
      setStatusMsg(
        `${editingId ? 'Registro actualizado' : 'Compra registrada'} para ${form.dominio}${extraFact ? ` (${extraFact})` : ''}.`
      );
      resetForm();
      await loadAll();
      if (res.codigoFacturaVenta) {
        await openInvoiceByCode(res.codigoFacturaVenta);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error guardando registro.');
    }
  };

  const handleEdit = (item: DomainHostingItem) => {
    setEditingId(item.id);
    setMarginEurDraft(null);
    setMarginPctDraft(null);
    setForm({
      codcliente: item.codcliente,
      tipo: item.tipo,
      dominio: item.dominio,
      proveedor: item.proveedor,
      codproveedor: item.codproveedor || '',
      plan_servicio: item.plan_servicio,
      fecha_compra: item.fecha_compra,
      fecha_renovacion: item.fecha_renovacion,
      coste_compra: item.coste_compra,
      precio_cliente: item.precio_cliente,
      periodicidad: item.periodicidad,
      titularidad: item.titularidad,
      autorenovar: Boolean(item.autorenovar),
      estado: item.estado,
      notas_tecnicas: item.notas_tecnicas,
      generarFacturaVenta: false,
      generarFacturaCompra: false,
    });
  };

  const handleRenew = async (item: DomainHostingItem) => {
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await apiRequest<{ fecha_renovacion: string }>(`/api/domains-hosting/${item.id}/renew`, {
        method: 'POST',
      });
      setStatusMsg(`${item.dominio} renovado hasta ${res.fecha_renovacion}.`);
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error renovando.');
    }
  };

  const handleInvoice = async (item: DomainHostingItem, kind: 'sales' | 'purchase') => {
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await apiRequest<{ codigo: string }>(`/api/domains-hosting/${item.id}/invoice`, {
        method: 'POST',
        body: JSON.stringify({ kind, codproveedor: item.codproveedor }),
      });
      setStatusMsg(
        `Factura de ${kind === 'sales' ? 'venta' : 'compra'} ${res.codigo} generada para ${item.dominio} y contabilizada.`
      );
      await loadAll();
      await openInvoiceByCode(res.codigo);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo generar la factura.');
    }
  };

  const handleDelete = async (item: DomainHostingItem) => {
    setErrorMsg('');
    setStatusMsg('');
    try {
      await apiRequest(`/api/domains-hosting/${item.id}`, { method: 'DELETE' });
      setStatusMsg(`Registro ${item.dominio} eliminado.`);
      if (editingId === item.id) resetForm();
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error eliminando registro.');
    }
  };

  const handleSeedKaiaCatalog = async () => {
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await apiRequest<{ synced: number }>('/api/kaia/seed-catalog', { method: 'POST' });
      setStatusMsg(`${res.synced} tarifas y extras modulares de Grupo KAIA sincronizados en Almacén y Ventas.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error sincronizando tarifas.');
    }
  };

  const handleCreateKaiaDocument = async (tipodoc: 'Presupuesto' | 'Factura') => {
    setErrorMsg('');
    setStatusMsg('');
    if (!quoteClient) {
      setErrorMsg('Selecciona un cliente para emitir el documento.');
      return;
    }
    try {
      const res = await apiRequest<{ codigo: string; total: number }>('/api/documents', {
        method: 'POST',
        body: JSON.stringify({
          modulo: 'sales',
          tipodoc,
          codserie: 'A',
          codsujeto: quoteClient,
          operacion: 'NONE',
          observaciones: `Propuesta Grupo KAIA · ${kaiaQuote.basePackage.name} (${kaiaQuote.basePackage.delivery})`,
          lines: kaiaQuote.lines,
        }),
      });
      setStatusMsg(`${tipodoc} ${res.codigo} generado en Ventas por ${res.total.toFixed(2)} € (IVA incluido).`);
      if (tipodoc === 'Factura') {
        await openInvoiceByCode(res.codigo);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : `Error creando ${tipodoc.toLowerCase()}.`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#F9F9F9] border border-[#D5D3D3] rounded-lg px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs text-[#6E7174] font-mono">
            Infraestructura por Cliente · Dominios, Hosting UE y Tarifas Web
          </div>
          <h1 className="text-xl font-bold text-[#232323] mt-0.5 flex items-center gap-2">
            <Globe className="w-5 h-5 text-[#111111]" />
            <span>Dominios, Hosting y Tarifas Web</span>
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#E7E5E5] border border-[#D5D3D3] rounded-md">
          <button
            type="button"
            onClick={() => setSubTab('dashboard')}
            className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors inline-flex items-center gap-1.5 ${
              subTab === 'dashboard' ? 'bg-[#111111] text-[#F9F9F9] shadow-sm' : 'text-[#232323] hover:bg-[#F9F9F9]'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>
              Resumen D3 y Alertas{unreadNotifications.length > 0 ? ` (${unreadNotifications.length})` : ''}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('registry')}
            className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors ${
              subTab === 'registry' ? 'bg-[#111111] text-[#F9F9F9] shadow-sm' : 'text-[#232323] hover:bg-[#F9F9F9]'
            }`}
          >
            Registro por Cliente ({data.items.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('kaia-pricing')}
            className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors ${
              subTab === 'kaia-pricing' ? 'bg-[#111111] text-[#F9F9F9] shadow-sm' : 'text-[#232323] hover:bg-[#F9F9F9]'
            }`}
          >
            Tarifas y Presupuestador KAIA
          </button>
          <button
            type="button"
            onClick={() => setSubTab('kaia-audit')}
            className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors ${
              subTab === 'kaia-audit' ? 'bg-[#111111] text-[#F9F9F9] shadow-sm' : 'text-[#232323] hover:bg-[#F9F9F9]'
            }`}
          >
            Auditoría groupkaia.com
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="p-3 text-xs font-medium text-[#232323] bg-[#F4F4F4] border border-[#D5D3D3] rounded-md">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div role="alert" className="p-3 text-xs font-medium text-[#F9F9F9] bg-[#232323] border border-[#111111] rounded-md">
          {errorMsg}
        </div>
      )}

      {subTab === 'dashboard' && (
        <div className="space-y-6">
          {/* KPIs resumen de suscripciones */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-[#F9F9F9] border border-[#D5D3D3] rounded-lg overflow-hidden">
              <div className="px-4 py-2 bg-[#E7E5E5]/65 border-b border-[#D5D3D3] text-xs font-semibold text-[#232323]">
                Total suscripciones
              </div>
              <div className="p-4">
                <div className="text-2xl font-bold font-mono tabular-nums text-[#232323]">
                  {analytics.totalSubscriptions}
                </div>
                <div className="text-xs text-[#6E7174] mt-1">Dominios, hostings y packs</div>
              </div>
            </div>

            <div className="bg-[#F9F9F9] border border-[#D5D3D3] rounded-lg overflow-hidden">
              <div className="px-4 py-2 bg-[#E7E5E5]/65 border-b border-[#D5D3D3] text-xs font-semibold text-[#232323]">
                Activas al día (&gt;30 días)
              </div>
              <div className="p-4">
                <div className="text-2xl font-bold font-mono tabular-nums text-[#232323]">
                  {analytics.activeHealthyCount}
                </div>
                <div className="text-xs text-[#6E7174] mt-1">Sin riesgo inmediato de corte</div>
              </div>
            </div>

            <div className="bg-[#F9F9F9] border border-[#D5D3D3] rounded-lg overflow-hidden">
              <div className="px-4 py-2 bg-[#E7E5E5]/65 border-b border-[#D5D3D3] text-xs font-semibold text-[#232323]">
                Próximas a vencer (≤30 días)
              </div>
              <div className="p-4">
                <div
                  className={`text-2xl font-bold font-mono tabular-nums ${
                    analytics.expiringSoonCount > 0 ? 'text-[#525252]' : 'text-[#232323]'
                  }`}
                >
                  {analytics.expiringSoonCount}
                </div>
                <div className="text-xs text-[#6E7174] mt-1">Ventana de preaviso 30 días</div>
              </div>
            </div>

            <div className="bg-[#F9F9F9] border border-[#D5D3D3] rounded-lg overflow-hidden">
              <div className="px-4 py-2 bg-[#E7E5E5]/65 border-b border-[#D5D3D3] text-xs font-semibold text-[#232323]">
                Vencidas / Importe en riesgo
              </div>
              <div className="p-4">
                <div
                  className={`text-2xl font-bold font-mono tabular-nums ${
                    analytics.overdueCount > 0 ? 'text-[#111111]' : 'text-[#232323]'
                  }`}
                >
                  {analytics.overdueCount}
                </div>
                <div className="text-xs text-[#6E7174] font-mono tabular-nums mt-1">
                  A renovar: {analytics.atRiskRevenue.toFixed(2)} €
                </div>
              </div>
            </div>
          </section>

          {/* Gráficos estadísticos D3 */}
          <DomainsD3Charts
            slices={analytics.statusSlices}
            byType={analytics.byType}
            totalSubscriptions={analytics.totalSubscriptions}
            selectedCategory={selectedChartCategory}
            onSelectCategory={setSelectedChartCategory}
          />

          {/* Sistema de Notificaciones (30 días de antelación) */}
          <section
            aria-label="Notificaciones de caducidad con 30 días de antelación"
            className="bg-[#F9F9F9] border border-[#D5D3D3] rounded-lg overflow-hidden"
          >
            <div className="px-5 py-3 bg-[#E7E5E5]/75 border-b border-[#D5D3D3] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <Bell className="w-4 h-4 text-[#111111] shrink-0" />
                <h2 className="text-sm font-semibold text-[#232323] truncate">
                  Notificaciones de caducidad (30 días)
                </h2>
                <span className="text-xs font-mono tabular-nums text-[#6E7174] whitespace-nowrap shrink-0">
                  ({unreadNotifications.length}/{analytics.notifications.length} pendientes)
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {analytics.notifications.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowDismissedAlerts((prev) => !prev)}
                    className="px-3 py-1.5 text-xs font-medium text-[#232323] bg-[#F9F9F9] border border-[#D5D3D3] hover:bg-[#E7E5E5] rounded-md whitespace-nowrap shrink-0 transition-colors"
                  >
                    {showDismissedAlerts ? 'Ocultar leídas' : 'Mostrar todas'}
                  </button>
                )}
                {unreadNotifications.length > 0 && (
                  <button
                    type="button"
                    onClick={dismissAllNotifications}
                    className="px-3 py-1.5 text-xs font-medium text-[#232323] bg-[#F9F9F9] border border-[#D5D3D3] hover:bg-[#E7E5E5] rounded-md whitespace-nowrap shrink-0 transition-colors"
                  >
                    Marcar todas como leídas
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSubTab('registry')}
                  className="px-3.5 py-1.5 text-xs font-semibold text-[#F9F9F9] bg-[#111111] hover:bg-[#000000] rounded-md whitespace-nowrap shrink-0 transition-colors"
                >
                  Gestionar / nueva compra
                </button>
              </div>
            </div>

            {visibleNotifications.length === 0 ? (
              <div className="p-6 flex flex-wrap items-center justify-between gap-4 text-xs">
                <div className="flex items-center gap-2.5 text-[#232323]">
                  <CheckCircle2 className="w-4 h-4 text-[#232323] shrink-0" />
                  <span>
                    {analytics.notifications.length === 0
                      ? 'Sin avisos pendientes: no hay dominios ni hostings que caduquen en los próximos 30 días.'
                      : 'Has revisado todas las alertas activas. Pulsa "Mostrar todas" si deseas volver a consultarlas.'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSubTab('registry')}
                  className="text-[#111111] font-semibold hover:underline whitespace-nowrap shrink-0"
                >
                  Ir al registro por cliente
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-[#E7E5E5]">
                {visibleNotifications.map((alert) => {
                  const sourceItem = data.items.find((it) => it.id === alert.id);
                  const isDismissed = dismissedAlertKeys.includes(makeAlertKey(alert.id, alert.fecha_renovacion));
                  return (
                    <li
                      key={`${alert.id}-${alert.fecha_renovacion}`}
                      className={`px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 text-xs ${
                        isDismissed ? 'bg-[#E7E5E5]/40 opacity-75' : 'bg-[#F9F9F9] hover:bg-[#E7E5E5]/45'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <AlertTriangle
                          className={`w-4 h-4 mt-0.5 shrink-0 ${
                            alert.severity === 'vencido' || alert.severity === 'critico'
                              ? 'text-[#111111]'
                              : 'text-[#525252]'
                          }`}
                        />
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-bold text-[#232323]">{alert.dominio}</span>
                            <span className="text-[#6E7174]" aria-hidden="true">
                              ·
                            </span>
                            <span className="text-[#232323] font-medium">{alert.tipo}</span>
                            <span className="text-[#6E7174]" aria-hidden="true">
                              ·
                            </span>
                            <span
                              className={`font-mono tabular-nums font-semibold ${
                                alert.severity === 'vencido' || alert.severity === 'critico'
                                  ? 'text-[#111111]'
                                  : 'text-[#525252]'
                              }`}
                            >
                              {alert.message}
                            </span>
                          </div>
                          <div className="text-[#6E7174]">
                            Cliente: <strong className="text-[#232323]">{alert.nombre_cliente}</strong> ({alert.codcliente}) · Proveedor: {alert.proveedor} · PVP renovación:{' '}
                            <span className="font-mono tabular-nums font-semibold text-[#111111]">
                              {alert.precio_cliente.toFixed(2)} €
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {sourceItem && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleRenew(sourceItem)}
                              className="px-2.5 py-1.5 text-xs font-semibold text-[#F9F9F9] bg-[#111111] hover:bg-[#000000] rounded whitespace-nowrap transition-colors"
                            >
                              Renovar ahora
                            </button>
                            {sourceItem.precio_cliente > 0 && (
                              <button
                                type="button"
                                onClick={() => handleInvoice(sourceItem, 'sales')}
                                className="px-2.5 py-1.5 text-xs font-semibold text-[#232323] bg-[#F9F9F9] border border-[#232323] hover:bg-[#E7E5E5] rounded whitespace-nowrap transition-colors"
                              >
                                Emitir factura
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                handleEdit(sourceItem);
                                setSubTab('registry');
                              }}
                              className="px-2.5 py-1.5 text-xs font-medium text-[#232323] bg-[#E7E5E5]/60 border border-[#D5D3D3] hover:bg-[#E7E5E5] rounded whitespace-nowrap transition-colors"
                            >
                              Editar
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => toggleDismissNotification(alert.id, alert.fecha_renovacion)}
                          className="px-2.5 py-1.5 text-xs font-medium text-[#6E7174] hover:text-[#232323] hover:underline whitespace-nowrap"
                        >
                          {isDismissed ? 'Reactivar aviso' : 'Marcar vista'}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Vista rápida filtrada al pulsar un estado del gráfico D3 */}
          {selectedChartCategory !== 'all' && (
            <section className="bg-[#F9F9F9] border border-[#D5D3D3] rounded-lg overflow-hidden">
              <div className="px-5 py-3 bg-[#E7E5E5]/75 border-b border-[#D5D3D3] flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#232323]">
                  Suscripciones filtradas desde gráfico D3 ({dashboardFilteredItems.length})
                </h3>
                <button
                  type="button"
                  onClick={() => setSelectedChartCategory('all')}
                  className="text-xs font-semibold text-[#111111] hover:underline"
                >
                  Limpiar filtro
                </button>
              </div>
              {dashboardFilteredItems.length === 0 ? (
                <div className="p-5 text-xs text-[#6E7174]">
                  No hay suscripciones en esta categoría actualmente.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-[#F9F9F9] border-b border-[#D5D3D3] text-[#6E7174] font-semibold">
                      <tr>
                        <th className="py-2 px-4">Dominio</th>
                        <th className="py-2 px-3">Tipo</th>
                        <th className="py-2 px-3">Cliente</th>
                        <th className="py-2 px-3">Renovación</th>
                        <th className="py-2 px-4 text-right">PVP</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E7E5E5]">
                      {dashboardFilteredItems.map((it) => (
                        <tr key={it.id} className="even:bg-[#E7E5E5]/30 hover:bg-[#E7E5E5]/65">
                          <td className="py-2 px-4 font-mono font-semibold text-[#232323]">{it.dominio}</td>
                          <td className="py-2 px-3 text-[#6E7174]">{it.tipo}</td>
                          <td className="py-2 px-3 text-[#232323]">{it.nombre_cliente}</td>
                          <td className="py-2 px-3 font-mono tabular-nums text-[#232323]">{it.fecha_renovacion}</td>
                          <td className="py-2 px-4 text-right font-mono tabular-nums font-semibold text-[#111111]">
                            {it.precio_cliente.toFixed(2)} €
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {subTab === 'registry' && (
        <div className="space-y-6">
          {unreadNotifications.length > 0 && (
            <div
              role="status"
              className="px-4 py-3 bg-[#F4F4F4] border border-[#BDBDBD] rounded-lg flex flex-wrap items-center justify-between gap-3 text-xs"
            >
              <div className="flex items-center gap-2 text-[#232323]">
                <Bell className="w-4 h-4 text-[#111111] shrink-0" />
                <span>
                  Tienes <strong className="font-mono tabular-nums">{unreadNotifications.length}</strong>{' '}
                  {unreadNotifications.length === 1
                    ? 'dominio o hosting que caduca en ≤30 días o está vencido'
                    : 'dominios o hostings que caducan en ≤30 días o están vencidos'}
                  : {unreadNotifications.slice(0, 3).map((n) => `${n.dominio} (${n.message})`).join(' · ')}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSubTab('dashboard')}
                className="font-semibold text-[#111111] hover:underline whitespace-nowrap shrink-0"
              >
                Ver resumen D3 y alertas
              </button>
            </div>
          )}
          {/* KPI corporativos de dominios y hosting */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-[#F9F9F9] border border-[#D5D3D3] rounded-lg overflow-hidden">
              <div className="px-4 py-2 bg-[#E7E5E5]/65 border-b border-[#D5D3D3] text-xs font-semibold text-[#232323]">
                Dominios / Hosting activos
              </div>
              <div className="p-4">
                <div className="text-2xl font-bold font-mono tabular-nums text-[#232323]">
                  {data.totals.activeCount}
                </div>
                <div className="text-xs text-[#6E7174] mt-1">Servicios registrados</div>
              </div>
            </div>

            <div className="bg-[#F9F9F9] border border-[#D5D3D3] rounded-lg overflow-hidden">
              <div className="px-4 py-2 bg-[#E7E5E5]/65 border-b border-[#D5D3D3] text-xs font-semibold text-[#232323]">
                Coste proveedor (sin IVA)
              </div>
              <div className="p-4">
                <div className="text-2xl font-bold font-mono tabular-nums text-[#232323]">
                  {data.totals.totalCost.toFixed(2)} €
                </div>
                <div className="text-xs text-[#6E7174] mt-1">Inversión en registradores</div>
              </div>
            </div>

            <div className="bg-[#F9F9F9] border border-[#D5D3D3] rounded-lg overflow-hidden">
              <div className="px-4 py-2 bg-[#E7E5E5]/65 border-b border-[#D5D3D3] text-xs font-semibold text-[#232323]">
                Facturación / Margen neto
              </div>
              <div className="p-4">
                <div className="text-2xl font-bold font-mono tabular-nums text-[#111111]">
                  {data.totals.totalClientPrice.toFixed(2)} €
                </div>
                <div className="text-xs text-[#232323] font-semibold font-mono tabular-nums mt-1">
                  Margen: +{data.totals.totalMargin.toFixed(2)} €
                </div>
              </div>
            </div>

            <div className="bg-[#F9F9F9] border border-[#D5D3D3] rounded-lg overflow-hidden">
              <div className="px-4 py-2 bg-[#E7E5E5]/65 border-b border-[#D5D3D3] text-xs font-semibold text-[#232323]">
                Renovaciones ≤30 días / vencidas
              </div>
              <div className="p-4">
                <div
                  className={`text-2xl font-bold font-mono tabular-nums ${
                    data.totals.dueSoonCount > 0 ? 'text-[#111111]' : 'text-[#525252]'
                  }`}
                >
                  {data.totals.dueSoonCount}
                </div>
                <div className="text-xs text-[#6E7174] mt-1">Alertas de vencimiento</div>
              </div>
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Tabla de dominios y hosting */}
            <div className="lg:col-span-8 bg-[#F9F9F9] border border-[#D5D3D3] rounded-lg overflow-hidden">
              <div className="px-5 py-3 bg-[#E7E5E5]/75 border-b border-[#D5D3D3] flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-[#232323]">
                  Compras de dominio y hosting por cliente
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <label htmlFor="dh-filter-client" className="sr-only">
                    Filtrar por cliente
                  </label>
                  <select
                    id="dh-filter-client"
                    value={filterClient}
                    onChange={(e) => setFilterClient(e.target.value)}
                    className="px-2.5 py-1.5 text-xs bg-white border border-[#D5D3D3] rounded-md text-[#232323]"
                  >
                    <option value="">Todos los clientes</option>
                    {clients.map((c) => (
                      <option key={c.codcliente} value={c.codcliente}>
                        {c.codcliente} · {c.nombre}
                      </option>
                    ))}
                  </select>

                  <label htmlFor="dh-filter-tipo" className="sr-only">
                    Filtrar por tipo
                  </label>
                  <select
                    id="dh-filter-tipo"
                    value={filterTipo}
                    onChange={(e) => setFilterTipo(e.target.value as 'Todos' | 'Dominio' | 'Hosting' | 'Pack')}
                    className="px-2.5 py-1.5 text-xs bg-white border border-[#D5D3D3] rounded-md text-[#232323]"
                  >
                    <option value="Todos">Todos</option>
                    <option value="Pack">Pack</option>
                    <option value="Dominio">Dominio</option>
                    <option value="Hosting">Hosting</option>
                  </select>

                  <label htmlFor="dh-search" className="sr-only">
                    Buscar dominio o proveedor
                  </label>
                  <input
                    id="dh-search"
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar dominio o proveedor..."
                    className="px-3 py-1.5 text-xs bg-white border border-[#D5D3D3] rounded-md w-44 text-[#232323]"
                  />
                </div>
              </div>

              {filteredItems.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#6E7174]">
                  No hay compras de dominio o hosting registradas con este filtro. Registra la primera desde el formulario lateral.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-[#F9F9F9] border-b border-[#D5D3D3] text-[#6E7174] font-semibold">
                      <tr>
                        <th className="py-2.5 px-3">Dominio / Plan</th>
                        <th className="py-2.5 px-3">Cliente</th>
                        <th className="py-2.5 px-3">Proveedor</th>
                        <th className="py-2.5 px-3">Renovación</th>
                        <th className="py-2.5 px-3 text-right">Coste / PVP</th>
                        <th className="py-2.5 px-3">Facturas</th>
                        <th className="py-2.5 px-3 text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E7E5E5]">
                      {filteredItems.map((item) => (
                        <tr key={item.id} className="even:bg-[#E7E5E5]/30 hover:bg-[#E7E5E5]/65">
                          <td className="py-2.5 px-3">
                            <div className="font-mono font-semibold text-[#232323]">{item.dominio}</div>
                            <div className="text-[#6E7174]">
                              {item.tipo} · {item.plan_servicio || 'Sin plan'}
                            </div>
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-medium text-[#232323]">{item.nombre_cliente}</div>
                            <div className="text-[#6E7174] font-mono">
                              {item.codcliente} · Titular: {item.titularidad}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-[#232323]">
                            <div>{item.proveedor}</div>
                            <div className="text-[#6E7174]">{item.periodicidad}</div>
                          </td>
                          <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap">
                            <div className="text-[#232323] font-semibold">{item.fecha_renovacion}</div>
                            <div
                              className={
                                item.renewalStatus === 'Vencido'
                                  ? 'text-[#111111] font-bold'
                                  : item.renewalStatus === 'Proximo'
                                    ? 'text-[#525252] font-semibold'
                                    : 'text-[#6E7174]'
                              }
                            >
                              {item.renewalStatus === 'Vencido'
                                ? `Vencido (${Math.abs(item.daysUntilRenewal)}d)`
                                : item.renewalStatus === 'Proximo'
                                  ? `En ${item.daysUntilRenewal} días`
                                  : 'Al día'}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                            <div className="text-[#6E7174]">{item.coste_compra.toFixed(2)} €</div>
                            <div className="font-semibold text-[#111111]">{item.precio_cliente.toFixed(2)} €</div>
                            <div className={item.margenEuro >= 0 ? 'text-[#232323]' : 'text-[#525252] font-semibold'}>
                              {item.margenEuro >= 0 ? '+' : ''}
                              {item.margenEuro.toFixed(2)} €
                            </div>
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[#6E7174] whitespace-nowrap">
                            <div>
                              V:{' '}
                              {item.codigo_factura_venta ? (
                                <button
                                  type="button"
                                  onClick={() => openInvoiceByCode(item.codigo_factura_venta)}
                                  className="text-[#111111] font-semibold hover:underline"
                                >
                                  {item.codigo_factura_venta}
                                </button>
                              ) : (
                                '—'
                              )}
                            </div>
                            <div>
                              C:{' '}
                              {item.codigo_factura_compra ? (
                                <button
                                  type="button"
                                  onClick={() => openInvoiceByCode(item.codigo_factura_compra)}
                                  className="text-[#525252] font-semibold hover:underline"
                                >
                                  {item.codigo_factura_compra}
                                </button>
                              ) : (
                                '—'
                              )}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <div className="flex flex-wrap items-center justify-end gap-x-2.5 gap-y-1">
                              <button
                                type="button"
                                onClick={() => handleEdit(item)}
                                className="text-[#111111] hover:underline font-semibold whitespace-nowrap"
                              >
                                Editar
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRenew(item)}
                                title="Extender renovación"
                                className="text-[#232323] hover:underline font-semibold inline-flex items-center gap-0.5 whitespace-nowrap"
                              >
                                <RefreshCw className="w-3 h-3" />
                                Renovar
                              </button>
                              <button
                                type="button"
                                disabled={item.precio_cliente <= 0}
                                aria-label={`Emitir factura para ${item.dominio}`}
                                title={
                                  item.precio_cliente <= 0
                                    ? 'Define un PVP cliente mayor que 0 para emitir factura'
                                    : item.codigo_factura_venta
                                      ? `Emitir nueva factura de venta (última: ${item.codigo_factura_venta})`
                                      : 'Emitir factura de venta al cliente'
                                }
                                onClick={() => handleInvoice(item, 'sales')}
                                className="text-[#111111] hover:underline font-semibold whitespace-nowrap disabled:text-[#6E7174] disabled:no-underline disabled:cursor-not-allowed"
                              >
                                Emitir factura
                              </button>
                              {item.codproveedor && item.coste_compra > 0 && (
                                <button
                                  type="button"
                                  aria-label={`Factura de compra para ${item.dominio}`}
                                  title={
                                    item.codigo_factura_compra
                                      ? `Registrar nueva factura de compra (última: ${item.codigo_factura_compra})`
                                      : 'Registrar factura de compra a proveedor ERP'
                                  }
                                  onClick={() => handleInvoice(item, 'purchase')}
                                  className="text-[#6E7174] hover:text-[#232323] hover:underline font-semibold whitespace-nowrap"
                                >
                                  Fact. compra
                                </button>
                              )}
                              <button
                                type="button"
                                aria-label={`Eliminar ${item.dominio}`}
                                onClick={() => handleDelete(item)}
                                className="text-[#6E7174] hover:text-[#111111] inline-flex items-center"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Formulario de alta / edición de compra dominio/hosting */}
            <form
              onSubmit={handleSave}
              className="lg:col-span-4 bg-[#F9F9F9] border border-[#D5D3D3] rounded-lg overflow-hidden text-xs"
            >
              <div className="px-5 py-3 bg-[#E7E5E5]/75 border-b border-[#D5D3D3] flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#232323]">
                  {editingId ? 'Editar dominio / hosting' : 'Registrar compra dominio / hosting'}
                </h3>
                {editingId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="text-xs text-[#111111] hover:underline font-medium"
                  >
                    Cancelar
                  </button>
                )}
              </div>

              <div className="p-5 space-y-3">
                <div>
                  <label htmlFor="dh-cli" className="block text-[#6E7174] mb-1">
                    Cliente
                  </label>
                  <select
                    id="dh-cli"
                    required
                    value={form.codcliente}
                    onChange={(e) => setForm((p) => ({ ...p, codcliente: e.target.value }))}
                    className="w-full px-3 py-2 border border-[#D5D3D3] rounded-md bg-white text-[#232323]"
                  >
                    {clients.map((c) => (
                      <option key={c.codcliente} value={c.codcliente}>
                        {c.codcliente} · {c.nombre}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="dh-tipo" className="block text-[#6E7174] mb-1">
                      Tipo de compra
                    </label>
                    <select
                      id="dh-tipo"
                      value={form.tipo}
                      onChange={(e) => setForm((p) => ({ ...p, tipo: e.target.value as 'Dominio' | 'Hosting' | 'Pack' }))}
                      className="w-full px-3 py-2 border border-[#D5D3D3] rounded-md bg-white text-[#232323]"
                    >
                      <option value="Pack">Pack Dominio + Hosting</option>
                      <option value="Dominio">Solo Dominio</option>
                      <option value="Hosting">Solo Hosting</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="dh-per" className="block text-[#6E7174] mb-1">
                      Periodicidad
                    </label>
                    <select
                      id="dh-per"
                      value={form.periodicidad}
                      onChange={(e) => {
                        const per = e.target.value as DomainHostingPeriod;
                        setForm((p) => ({
                          ...p,
                          periodicidad: per,
                          fecha_renovacion: editingId
                            ? p.fecha_renovacion
                            : computeNextRenewalDate(p.fecha_compra, per),
                        }));
                      }}
                      className="w-full px-3 py-2 border border-[#D5D3D3] rounded-md bg-white text-[#232323]"
                    >
                      <option value="Anual">Anual</option>
                      <option value="Mensual">Mensual</option>
                      <option value="Bienal">Bienal</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="dh-dom" className="block text-[#6E7174] mb-1">
                    Dominio principal
                  </label>
                  <input
                    id="dh-dom"
                    type="text"
                    required
                    placeholder="ej. clientemadrid.es"
                    value={form.dominio}
                    onChange={(e) => setForm((p) => ({ ...p, dominio: e.target.value }))}
                    className="w-full px-3 py-2 font-mono border border-[#D5D3D3] rounded-md bg-white text-[#232323]"
                  />
                </div>

                <div>
                  <label htmlFor="dh-prov" className="block text-[#6E7174] mb-1">
                    Proveedor / Registrador
                  </label>
                  <input
                    id="dh-prov"
                    type="text"
                    list="dh-proveedores-list"
                    required
                    value={form.proveedor}
                    onChange={(e) => setForm((p) => ({ ...p, proveedor: e.target.value }))}
                    className="w-full px-3 py-2 border border-[#D5D3D3] rounded-md bg-white text-[#232323]"
                  />
                  <datalist id="dh-proveedores-list">
                    <option value="DonDominio" />
                    <option value="Raiola Networks" />
                    <option value="Hetzner Cloud UE" />
                    <option value="OVHcloud" />
                    <option value="Webempresa" />
                    <option value="IONOS" />
                    <option value="Cloudflare" />
                  </datalist>
                </div>

                <div>
                  <label htmlFor="dh-plan" className="block text-[#6E7174] mb-1">
                    Plan / Servidor contratado
                  </label>
                  <input
                    id="dh-plan"
                    type="text"
                    value={form.plan_servicio}
                    onChange={(e) => setForm((p) => ({ ...p, plan_servicio: e.target.value }))}
                    className="w-full px-3 py-2 border border-[#D5D3D3] rounded-md bg-white text-[#232323]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="dh-fcompra" className="block text-[#6E7174] mb-1">
                      Fecha compra
                    </label>
                    <input
                      id="dh-fcompra"
                      type="date"
                      required
                      value={form.fecha_compra}
                      onChange={(e) => {
                        const fc = e.target.value;
                        setForm((p) => ({
                          ...p,
                          fecha_compra: fc,
                          fecha_renovacion: editingId
                            ? p.fecha_renovacion
                            : computeNextRenewalDate(fc, p.periodicidad),
                        }));
                      }}
                      className="w-full px-2.5 py-2 font-mono border border-[#D5D3D3] rounded-md bg-white text-[#232323]"
                    />
                  </div>
                  <div>
                    <label htmlFor="dh-fren" className="block text-[#6E7174] mb-1">
                      Fecha renovación
                    </label>
                    <input
                      id="dh-fren"
                      type="date"
                      required
                      value={form.fecha_renovacion}
                      onChange={(e) => setForm((p) => ({ ...p, fecha_renovacion: e.target.value }))}
                      className="w-full px-2.5 py-2 font-mono border border-[#D5D3D3] rounded-md bg-white text-[#232323]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="dh-coste" className="block text-[#6E7174] mb-1">
                      Coste compra (€)
                    </label>
                    <input
                      id="dh-coste"
                      type="number"
                      step="0.01"
                      value={form.coste_compra}
                      onChange={(e) => setForm((p) => ({ ...p, coste_compra: Number(e.target.value) || 0 }))}
                      className="w-full px-3 py-2 font-mono tabular-nums border border-[#D5D3D3] rounded-md bg-white text-[#232323]"
                    />
                  </div>
                  <div>
                    <label htmlFor="dh-pvp" className="block text-[#6E7174] mb-1">
                      PVP cliente (€)
                    </label>
                    <input
                      id="dh-pvp"
                      type="number"
                      step="0.01"
                      value={form.precio_cliente}
                      onChange={(e) => setForm((p) => ({ ...p, precio_cliente: Number(e.target.value) || 0 }))}
                      className="w-full px-3 py-2 font-mono tabular-nums border border-[#D5D3D3] rounded-md bg-white text-[#232323]"
                    />
                  </div>
                </div>

                <div className="px-3 py-2 bg-[#E7E5E5]/55 border border-[#D5D3D3] rounded-md flex flex-wrap items-center justify-between gap-2 font-mono tabular-nums">
                  <span className="text-[#6E7174] shrink-0">Margen previsto</span>
                  <span className="flex items-center gap-2 ml-auto">
                    <label htmlFor="dh-margen-eur" className="sr-only">
                      Margen en euros
                    </label>
                    <span className="inline-flex items-center gap-1">
                      <input
                        id="dh-margen-eur"
                        aria-label="Margen en euros"
                        type="number"
                        step="0.01"
                        value={marginEurDraft !== null ? marginEurDraft : Number(liveFormMargin.margin.toFixed(2))}
                        onFocus={() => setMarginEurDraft(String(Number(liveFormMargin.margin.toFixed(2))))}
                        onBlur={() => setMarginEurDraft(null)}
                        onChange={(e) => {
                          const raw = e.target.value;
                          setMarginEurDraft(raw);
                          if (raw !== '' && raw !== '-' && !Number.isNaN(Number(raw))) {
                            const nextPvp = calculatePriceFromMarginEuro(form.coste_compra, Number(raw));
                            setForm((p) => ({ ...p, precio_cliente: nextPvp }));
                          }
                        }}
                        className={`w-20 px-2 py-1 text-right text-xs font-bold bg-white border border-[#D5D3D3] rounded font-mono tabular-nums focus:outline-none focus:border-[#111111] ${
                          liveFormMargin.margin >= 0 ? 'text-[#111111]' : 'text-[#525252]'
                        }`}
                      />
                      <span className="text-[#6E7174] font-semibold">€</span>
                    </span>

                    <label htmlFor="dh-margen-pct" className="sr-only">
                      Margen porcentual sobre coste
                    </label>
                    <span className="inline-flex items-center gap-1">
                      <input
                        id="dh-margen-pct"
                        aria-label="Margen porcentual"
                        type="number"
                        step="0.1"
                        disabled={Number(form.coste_compra) <= 0}
                        title={
                          Number(form.coste_compra) <= 0
                            ? 'Introduce un coste de compra mayor que 0 para calcular por %'
                            : 'Margen porcentual sobre coste'
                        }
                        value={marginPctDraft !== null ? marginPctDraft : Number(liveFormMargin.pct.toFixed(1))}
                        onFocus={() => setMarginPctDraft(String(Number(liveFormMargin.pct.toFixed(1))))}
                        onBlur={() => setMarginPctDraft(null)}
                        onChange={(e) => {
                          const raw = e.target.value;
                          setMarginPctDraft(raw);
                          if (
                            raw !== '' &&
                            raw !== '-' &&
                            !Number.isNaN(Number(raw)) &&
                            Number(form.coste_compra) > 0
                          ) {
                            const nextPvp = calculatePriceFromMarginPct(form.coste_compra, Number(raw));
                            setForm((p) => ({ ...p, precio_cliente: nextPvp }));
                          }
                        }}
                        className={`w-16 px-2 py-1 text-right text-xs font-bold bg-white border border-[#D5D3D3] rounded font-mono tabular-nums focus:outline-none focus:border-[#111111] disabled:bg-[#E7E5E5] disabled:text-[#6E7174] ${
                          liveFormMargin.margin >= 0 ? 'text-[#111111]' : 'text-[#525252]'
                        }`}
                      />
                      <span className="text-[#6E7174] font-semibold">%</span>
                    </span>
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="dh-tit" className="block text-[#6E7174] mb-1">
                      Titularidad
                    </label>
                    <select
                      id="dh-tit"
                      value={form.titularidad}
                      onChange={(e) => setForm((p) => ({ ...p, titularidad: e.target.value as 'Cliente' | 'Agencia' }))}
                      className="w-full px-2.5 py-2 border border-[#D5D3D3] rounded-md bg-white text-[#232323]"
                    >
                      <option value="Cliente">A nombre del cliente</option>
                      <option value="Agencia">Cuenta agencia</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="dh-est" className="block text-[#6E7174] mb-1">
                      Estado
                    </label>
                    <select
                      id="dh-est"
                      value={form.estado}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          estado: e.target.value as 'Activo' | 'Por renovar' | 'Suspendido' | 'Transferido',
                        }))
                      }
                      className="w-full px-2.5 py-2 border border-[#D5D3D3] rounded-md bg-white text-[#232323]"
                    >
                      <option value="Activo">Activo</option>
                      <option value="Por renovar">Por renovar</option>
                      <option value="Suspendido">Suspendido</option>
                      <option value="Transferido">Transferido</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="dh-codprov" className="block text-[#6E7174] mb-1">
                    Proveedor contable ERP (opcional)
                  </label>
                  <select
                    id="dh-codprov"
                    value={form.codproveedor}
                    onChange={(e) => setForm((p) => ({ ...p, codproveedor: e.target.value }))}
                    className="w-full px-3 py-2 border border-[#D5D3D3] rounded-md bg-white text-[#232323]"
                  >
                    <option value="">Sin vincular a proveedor ERP</option>
                    {suppliers.map((s) => (
                      <option key={s.codproveedor} value={s.codproveedor}>
                        {s.codproveedor} · {s.nombre}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="dh-notas" className="block text-[#6E7174] mb-1">
                    Notas técnicas (DNS, panel, correo)
                  </label>
                  <input
                    id="dh-notas"
                    type="text"
                    value={form.notas_tecnicas}
                    onChange={(e) => setForm((p) => ({ ...p, notas_tecnicas: e.target.value }))}
                    placeholder="DNS Cloudflare · WP Admin · SSL..."
                    className="w-full px-3 py-2 border border-[#D5D3D3] rounded-md bg-white text-[#232323]"
                  />
                </div>

                <div className="space-y-1.5 pt-1">
                  <label className="flex items-center gap-2 text-[#232323]">
                    <input
                      type="checkbox"
                      checked={form.generarFacturaVenta}
                      onChange={(e) => setForm((p) => ({ ...p, generarFacturaVenta: e.target.checked }))}
                      className="accent-[#111111]"
                    />
                    <span>Emitir factura de venta al cliente</span>
                  </label>
                  {form.codproveedor && (
                    <label className="flex items-center gap-2 text-[#232323]">
                      <input
                        type="checkbox"
                        checked={form.generarFacturaCompra}
                        onChange={(e) => setForm((p) => ({ ...p, generarFacturaCompra: e.target.checked }))}
                        className="accent-[#111111]"
                      />
                      <span>Registrar factura de compra proveedor</span>
                    </label>
                  )}
                </div>

                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-[#F9F9F9] bg-[#111111] hover:bg-[#000000] rounded-md whitespace-nowrap shrink-0 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{editingId ? 'Guardar cambios' : 'Registrar compra'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {subTab === 'kaia-pricing' && (
        <div className="space-y-6">
          <div className="bg-[#F9F9F9] border border-[#D5D3D3] rounded-lg overflow-hidden">
            <div className="px-5 py-3 bg-[#E7E5E5]/75 border-b border-[#D5D3D3] flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-[#232323]">
                Tabla oficial de servicios WordPress y extras modulares · Grupo KAIA
              </h2>
              <button
                type="button"
                onClick={handleSeedKaiaCatalog}
                className="px-3.5 py-1.5 text-xs font-semibold text-[#F9F9F9] bg-[#111111] hover:bg-[#000000] rounded-md whitespace-nowrap shrink-0 transition-colors"
              >
                Sincronizar tarifas al catálogo ERP
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-[#F9F9F9] border-b border-[#D5D3D3] text-[#6E7174] font-semibold">
                  <tr>
                    <th className="py-2.5 px-4">Código</th>
                    <th className="py-2.5 px-4">Servicio</th>
                    <th className="py-2.5 px-4">Alcance incluido</th>
                    <th className="py-2.5 px-4">Entrega</th>
                    <th className="py-2.5 px-4 text-right">Precio base</th>
                    <th className="py-2.5 px-4 text-right">Rango</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E5E5]">
                  {KAIA_SERVICES_CATALOG.map((pkg) => (
                    <tr key={pkg.code} className="even:bg-[#E7E5E5]/30 hover:bg-[#E7E5E5]/65">
                      <td className="py-2.5 px-4 font-mono font-semibold text-[#232323]">{pkg.code}</td>
                      <td className="py-2.5 px-4 font-semibold text-[#232323]">{pkg.name}</td>
                      <td className="py-2.5 px-4 text-[#232323]">{pkg.scope}</td>
                      <td className="py-2.5 px-4 whitespace-nowrap text-[#6E7174]">{pkg.delivery}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-bold text-[#111111] whitespace-nowrap">
                        {pkg.price} €{pkg.recurringMonthly ? '/mes' : ''}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#6E7174] whitespace-nowrap">
                        {pkg.rangeLabel}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-5 py-3 bg-[#E7E5E5]/55 border-t border-[#D5D3D3] text-xs text-[#232323] flex flex-wrap gap-x-6 gap-y-1">
              <span className="font-semibold text-[#232323]">Extras modulares:</span>
              {KAIA_MODULAR_EXTRAS.map((ext) => (
                <span key={ext.code} className="font-mono">
                  {ext.name}: <strong className="text-[#111111]">{ext.perUnitLabel}</strong>
                </span>
              ))}
            </div>
          </div>

          {/* Presupuestador rápido directo a Ventas */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 bg-[#F9F9F9] border border-[#D5D3D3] rounded-lg overflow-hidden">
              <div className="px-5 py-3 bg-[#E7E5E5]/75 border-b border-[#D5D3D3]">
                <h3 className="text-sm font-semibold text-[#232323]">Configurador de presupuesto / factura para cliente</h3>
              </div>
              <div className="p-5 space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="q-client" className="block font-medium text-[#232323] mb-1">
                      Cliente destino
                    </label>
                    <select
                      id="q-client"
                      value={quoteClient}
                      onChange={(e) => setQuoteClient(e.target.value)}
                      className="w-full px-3 py-2 border border-[#D5D3D3] rounded-md bg-white text-[#232323]"
                    >
                      {clients.map((c) => (
                        <option key={c.codcliente} value={c.codcliente}>
                          {c.codcliente} · {c.nombre}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="q-base" className="block font-medium text-[#232323] mb-1">
                      Paquete base WordPress
                    </label>
                    <select
                      id="q-base"
                      value={baseCode}
                      onChange={(e) =>
                        setBaseCode(e.target.value as 'WEB-LANDING' | 'WEB-REDISENO' | 'WEB-CORP')
                      }
                      className="w-full px-3 py-2 border border-[#D5D3D3] rounded-md bg-white text-[#232323]"
                    >
                      <option value="WEB-LANDING">Web Simple (Landing) · 390 €</option>
                      <option value="WEB-REDISENO">Rediseño / Actualización · 400 €</option>
                      <option value="WEB-CORP">Web Corporativa Completa · 750 €</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="q-pages" className="block text-[#6E7174] mb-1">
                      Páginas adicionales (+80 €)
                    </label>
                    <input
                      id="q-pages"
                      type="number"
                      min={0}
                      value={extraPages}
                      onChange={(e) => setExtraPages(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full px-3 py-2 font-mono tabular-nums border border-[#D5D3D3] rounded-md bg-white text-[#232323]"
                    />
                  </div>
                  <div>
                    <label htmlFor="q-lang" className="block text-[#6E7174] mb-1">
                      Idiomas extra (+150 €)
                    </label>
                    <input
                      id="q-lang"
                      type="number"
                      min={0}
                      value={extraLanguages}
                      onChange={(e) => setExtraLanguages(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full px-3 py-2 font-mono tabular-nums border border-[#D5D3D3] rounded-md bg-white text-[#232323]"
                    />
                  </div>
                  <div>
                    <label htmlFor="q-dh" className="block text-[#6E7174] mb-1">
                      Dominio + Hosting anual (€)
                    </label>
                    <input
                      id="q-dh"
                      type="number"
                      min={0}
                      step="1"
                      value={domainHostingPrice}
                      onChange={(e) => setDomainHostingPrice(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full px-3 py-2 font-mono tabular-nums border border-[#D5D3D3] rounded-md bg-white text-[#232323]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
                  <label className="flex items-center gap-2 p-2.5 bg-[#E7E5E5]/45 border border-[#D5D3D3] rounded-md text-[#232323]">
                    <input
                      type="checkbox"
                      checked={includeBooking}
                      onChange={(e) => setIncludeBooking(e.target.checked)}
                      className="accent-[#111111]"
                    />
                    <span>Sistema de reservas (+120 €)</span>
                  </label>
                  <label className="flex items-center gap-2 p-2.5 bg-[#E7E5E5]/45 border border-[#D5D3D3] rounded-md text-[#232323]">
                    <input
                      type="checkbox"
                      checked={includeCatalog}
                      onChange={(e) => setIncludeCatalog(e.target.checked)}
                      className="accent-[#111111]"
                    />
                    <span>Catálogo simple sin pago (+180 €)</span>
                  </label>
                  <label className="flex items-center gap-2 p-2.5 bg-[#E7E5E5]/45 border border-[#D5D3D3] rounded-md text-[#232323]">
                    <input
                      type="checkbox"
                      checked={includeLocalSeo}
                      onChange={(e) => setIncludeLocalSeo(e.target.checked)}
                      className="accent-[#111111]"
                    />
                    <span>SEO Local avanzado (+120 €)</span>
                  </label>
                  <label className="flex items-center gap-2 p-2.5 bg-[#E7E5E5]/45 border border-[#D5D3D3] rounded-md text-[#232323]">
                    <input
                      type="checkbox"
                      checked={includeMaintenance}
                      onChange={(e) => setIncludeMaintenance(e.target.checked)}
                      className="accent-[#111111]"
                    />
                    <span>Mantenimiento mensual (39 €/mes)</span>
                  </label>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 bg-[#232323] border border-[#171717] text-[#F9F9F9] rounded-lg p-5 space-y-3 text-sm tabular-nums">
              <div className="flex justify-between text-xs text-[#E7E5E5]/80">
                <span>Resumen propuesta Grupo KAIA</span>
                <span>{kaiaQuote.basePackage.delivery}</span>
              </div>
              <div className="space-y-1 text-xs border-b border-[#6E7174]/40 pb-3">
                {kaiaQuote.lines.map((l) => (
                  <div key={l.referencia} className="flex justify-between gap-2 text-[#E7E5E5]">
                    <span className="truncate">
                      {l.cantidad > 1 ? `${l.cantidad}× ` : ''}
                      {l.descripcion}
                    </span>
                    <span className="font-mono shrink-0">{(l.cantidad * l.pvpunitario).toFixed(2)} €</span>
                  </div>
                ))}
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-[#E7E5E5]/80">Base imponible inicial</span>
                <span className="font-mono">{kaiaQuote.firstBillingNeto.toFixed(2)} €</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-[#E7E5E5]/80">IVA 21%</span>
                <span className="font-mono">{kaiaQuote.firstBillingIva.toFixed(2)} €</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#6E7174]/40 text-base font-bold">
                <span>Total primera factura</span>
                <span className="font-mono text-[#111111] bg-[#F9F9F9] px-2 py-0.5 rounded">{kaiaQuote.firstBillingTotal.toFixed(2)} €</span>
              </div>
              {kaiaQuote.monthlyNeto > 0 && (
                <div className="text-xs text-[#E7E5E5]/85">
                  Recurrencia posterior: {kaiaQuote.monthlyNeto.toFixed(2)} €/mes + IVA (sin permanencia).
                </div>
              )}
              <div className="grid grid-cols-2 gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => handleCreateKaiaDocument('Presupuesto')}
                  className="px-3 py-2.5 text-xs font-semibold text-[#232323] bg-[#F9F9F9] hover:bg-[#E7E5E5] rounded-md whitespace-nowrap shrink-0 transition-colors"
                >
                  Crear Presupuesto
                </button>
                <button
                  type="button"
                  onClick={() => handleCreateKaiaDocument('Factura')}
                  className="px-3 py-2.5 text-xs font-semibold text-[#111111] bg-[#F9F9F9] border border-[#D5D3D3] hover:bg-white rounded-md whitespace-nowrap shrink-0 transition-colors"
                >
                  Emitir Factura
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {subTab === 'kaia-audit' && (
        <div className="bg-[#F9F9F9] border border-[#D5D3D3] rounded-lg overflow-hidden">
          <div className="px-5 py-3 bg-[#E7E5E5]/75 border-b border-[#D5D3D3]">
            <h2 className="text-sm font-semibold text-[#232323]">
              Auditoría en vivo de https://groupkaia.com frente a tu nueva tabla de precios
            </h2>
          </div>
          <div className="p-6 space-y-5 text-xs text-[#232323] leading-relaxed">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 bg-white border border-[#D5D3D3] rounded-md space-y-1.5">
                <div className="font-semibold text-[#232323] text-sm">1. Desfase de precios y mensaje técnico</div>
                <p>
                  Tu web publicada (<code className="font-mono">groupkaia.com</code>) muestra 7 servicios con precios
                  desde <strong>760 € (Landing)</strong> y <strong>1.760 € (Web corporativa)</strong>, además de
                  afirmar <em>“Sin plantillas genéricas”</em>. Tu nueva tabla apuesta por{' '}
                  <strong>WordPress accesible</strong> (<strong>390 € Landing</strong>, <strong>400 € Rediseño</strong>,{' '}
                  <strong>750 € Corporativa</strong> y <strong>39 €/mes mantenimiento</strong>). Si envías presupuestos
                  con esta tarifa y el cliente visita la web, verá precios más del doble de altos.
                </p>
              </div>
              <div className="p-4 bg-white border border-[#D5D3D3] rounded-md space-y-1.5">
                <div className="font-semibold text-[#232323] text-sm">2. Conversión: falta formulario y WhatsApp</div>
                <p>
                  En la inspección técnica en navegador real se detectaron <strong>0 formularios HTML</strong> y{' '}
                  <strong>0 enlaces de WhatsApp</strong> en la página. La sección de contacto solo enlaza a{' '}
                  <code className="font-mono">mailto:info@groupkaia.com</code> y tiene un enlace circular{' '}
                  <em>“Sección de contacto ↓”</em> que apunta al mismo <code className="font-mono">#contacto</code>.
                </p>
              </div>
              <div className="p-4 bg-white border border-[#D5D3D3] rounded-md space-y-1.5">
                <div className="font-semibold text-[#232323] text-sm">3. Paquetes y extras ausentes en la web</div>
                <p>
                  El servicio de <strong>Rediseño / Actualización (400 €)</strong>, los{' '}
                  <strong>5 extras modulares</strong> (+80 € página, +150 € idioma, +120 € reservas, +180 € catálogo
                  simple, +120 € SEO local) y la cuota explícita de <strong>39 €/mes</strong> no están reflejados en el
                  estimador de la portada.
                </p>
              </div>
              <div className="p-4 bg-white border border-[#D5D3D3] rounded-md space-y-1.5">
                <div className="font-semibold text-[#232323] text-sm">4. Puntos fuertes a conservar</div>
                <p>
                  Buena estructura visual en WordPress (tema propio <code className="font-mono">grupo-kaia</code>),
                  0 errores de consola, 0 desbordamiento móvil en 390px y posicionamiento claro en cumplimiento{' '}
                  <strong>RGPD / LSSI / Verifactu</strong> y propiedad 100% del dominio y alojamiento por el cliente.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      <InvoiceTemplateModal
        doc={previewInvoice}
        company={company}
        invoiceProfile={invoiceProfile}
        onClose={() => setPreviewInvoice(null)}
      />
    </div>
  );
}
