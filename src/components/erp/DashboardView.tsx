import { useEffect, useState } from 'react';
import { apiRequest } from '../../api/client';

interface DashboardData {
  company: {
    nombre: string;
    cifnif: string;
    regimeniva: string;
    codpais: string;
  };
  kpis: {
    salesTotal: number;
    salesCount: number;
    purchaseTotal: number;
    purchaseCount: number;
    pendingReceivables: number;
    pendingReceivablesCount: number;
    estimatedProfit: number;
    salesVsPurchasesPct: number;
  };
  recentDocs: {
    iddoc: number;
    modulo: string;
    tipodoc: string;
    codigo: string;
    fecha: string;
    nombre_sujeto: string;
    total: number;
    pagada: number;
    editable: number;
  }[];
  lowStock: {
    referencia: string;
    descripcion: string;
    stockfis: number;
    reservada: number;
    disponible: number;
  }[];
  overdueReceipts: {
    idrecibo: number;
    codigo_doc: string;
    nombre_sujeto: string;
    importe: number;
    vencimiento: string;
  }[];
  expiringDomains?: {
    id: number;
    dominio: string;
    nombre_cliente: string;
    codcliente: string;
    tipo: 'Dominio' | 'Hosting' | 'Pack';
    proveedor: string;
    fecha_renovacion: string;
    precio_cliente: number;
    daysUntilRenewal: number;
    severity: 'vencido' | 'critico' | 'aviso';
    message: string;
  }[];
  domainSummary?: {
    total: number;
    activeHealthyCount: number;
    expiringSoonCount: number;
    overdueCount: number;
  };
  maintenanceSummary?: {
    month: string;
    totalIncidents: number;
    totalHours: number;
    totalBillableHours: number;
    clientsExceededCount: number;
    totalExcessHours: number;
    totalExcessAmount: number;
    reportsSentCount: number;
    exceededClients: {
      codcliente: string;
      nombre: string;
      horasIncluidas: number;
      horasComputables: number;
      horasExcedidas: number;
      importeExceso: number;
      codigo_factura_exceso: string;
    }[];
  };
}

interface DashboardViewProps {
  onNavigate: (tab: 'sales' | 'purchases' | 'domains' | 'maintenance' | 'warehouse' | 'accounting') => void;
}

export default function DashboardView({ onNavigate }: DashboardViewProps) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest<DashboardData>('/api/dashboard')
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Error cargando dashboard.'));
  }, []);

  if (error) {
    return (
      <div role="alert" className="p-4 bg-[#232323] border border-[#111111] rounded-lg text-sm text-[#F9F9F9]">
        {error}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-28 bg-[#F9F9F9] border border-[#D5D3D3] rounded-xl animate-pulse" />
        ))}
      </div>
    );
  }

  const maxBar = Math.max(data.kpis.salesTotal, data.kpis.purchaseTotal, data.kpis.pendingReceivables, 100);

  return (
    <div className="space-y-6">
      <div className="bg-[#F9F9F9] border border-[#D5D3D3] rounded-lg px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs text-[#6E7174] font-mono">
            {data.company.nombre} · {data.company.cifnif} · Régimen {data.company.regimeniva}
          </div>
          <h1 className="text-xl font-bold text-[#232323] mt-0.5">Panel de control ejecutivo</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('accounting')}
            className="px-3.5 py-2 text-xs font-medium text-[#232323] bg-[#E7E5E5]/60 border border-[#D5D3D3] hover:bg-[#E7E5E5] rounded-md whitespace-nowrap shrink-0 transition-colors"
          >
            Libro Diario y PGC
          </button>
          <button
            type="button"
            onClick={() => onNavigate('purchases')}
            className="px-3.5 py-2 text-xs font-medium text-[#232323] bg-[#E7E5E5]/60 border border-[#D5D3D3] hover:bg-[#E7E5E5] rounded-md whitespace-nowrap shrink-0 transition-colors"
          >
            Compras
          </button>
          <button
            type="button"
            onClick={() => onNavigate('sales')}
            className="px-4 py-2 text-xs font-semibold text-[#F9F9F9] bg-[#111111] hover:bg-[#000000] rounded-md whitespace-nowrap shrink-0 transition-colors"
          >
            + Nueva factura de venta
          </button>
        </div>
      </div>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#F9F9F9] border border-[#D5D3D3] rounded-lg overflow-hidden">
          <div className="px-4 py-2 bg-[#E7E5E5]/65 border-b border-[#D5D3D3] text-xs font-semibold text-[#232323]">
            Ventas facturadas ({data.kpis.salesCount})
          </div>
          <div className="p-4">
            <div className="text-2xl font-bold font-mono tabular-nums text-[#232323]">
              {data.kpis.salesTotal.toFixed(2)} €
            </div>
            <div className="text-xs text-[#232323] font-medium font-mono tabular-nums mt-1">
              {data.kpis.salesVsPurchasesPct >= 0 ? '+' : ''}
              {data.kpis.salesVsPurchasesPct}% frente a compras
            </div>
          </div>
        </div>

        <div className="bg-[#F9F9F9] border border-[#D5D3D3] rounded-lg overflow-hidden">
          <div className="px-4 py-2 bg-[#E7E5E5]/65 border-b border-[#D5D3D3] text-xs font-semibold text-[#232323]">
            Compras facturadas ({data.kpis.purchaseCount})
          </div>
          <div className="p-4">
            <div className="text-2xl font-bold font-mono tabular-nums text-[#232323]">
              {data.kpis.purchaseTotal.toFixed(2)} €
            </div>
            <div className="text-xs text-[#6E7174] mt-1">Facturas de proveedor registradas</div>
          </div>
        </div>

        <div className="bg-[#F9F9F9] border border-[#D5D3D3] rounded-lg overflow-hidden">
          <div className="px-4 py-2 bg-[#E7E5E5]/65 border-b border-[#D5D3D3] text-xs font-semibold text-[#232323]">
            Cobros pendientes ({data.kpis.pendingReceivablesCount})
          </div>
          <div className="p-4">
            <div className="text-2xl font-bold font-mono tabular-nums text-[#525252]">
              {data.kpis.pendingReceivables.toFixed(2)} €
            </div>
            <div className="text-xs text-[#6E7174] mt-1">Recibos de cliente sin liquidar</div>
          </div>
        </div>

        <div className="bg-[#F9F9F9] border border-[#D5D3D3] rounded-lg overflow-hidden">
          <div className="px-4 py-2 bg-[#E7E5E5]/65 border-b border-[#D5D3D3] text-xs font-semibold text-[#232323]">
            Margen bruto acumulado
          </div>
          <div className="p-4">
            <div className="text-2xl font-bold font-mono tabular-nums text-[#111111]">
              {data.kpis.estimatedProfit.toFixed(2)} €
            </div>
            <div className="text-xs text-[#6E7174] mt-1">Neto facturado menos coste</div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 bg-[#F9F9F9] border border-[#D5D3D3] rounded-lg overflow-hidden">
          <div className="px-5 py-3 bg-[#E7E5E5]/75 border-b border-[#D5D3D3] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#232323]">Últimos documentos comerciales</h2>
            <button
              type="button"
              onClick={() => onNavigate('sales')}
              className="text-xs font-semibold text-[#111111] hover:underline whitespace-nowrap shrink-0"
            >
              Ver todos
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#F9F9F9] border-b border-[#D5D3D3] text-[#6E7174] font-semibold">
                  <th className="py-2.5 px-4">Código</th>
                  <th className="py-2.5 px-3">Tipo</th>
                  <th className="py-2.5 px-3">Tercero</th>
                  <th className="py-2.5 px-3">Estado</th>
                  <th className="py-2.5 px-4 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E5E5]">
                {data.recentDocs.map((doc) => (
                  <tr key={doc.iddoc} className="even:bg-[#E7E5E5]/30 hover:bg-[#E7E5E5]/65">
                    <td className="py-2.5 px-4 font-mono font-semibold text-[#232323]">{doc.codigo}</td>
                    <td className="py-2.5 px-3 text-[#6E7174]">{doc.tipodoc}</td>
                    <td className="py-2.5 px-3 text-[#232323]">{doc.nombre_sujeto}</td>
                    <td className="py-2.5 px-3">
                      {doc.tipodoc === 'Factura' ? (
                        <span className={doc.pagada ? 'text-[#111111] font-semibold' : 'text-[#6E7174] font-semibold'}>
                          {doc.pagada ? 'Pagada' : 'Pendiente'}
                        </span>
                      ) : (
                        <span className="text-[#6E7174]">{doc.editable ? 'Editable' : 'Emitido'}</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-[#232323]">
                      {doc.total.toFixed(2)} €
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="lg:col-span-5 space-y-6">
          <div className="bg-[#F9F9F9] border border-[#D5D3D3] rounded-lg overflow-hidden">
            <div className="px-5 py-3 bg-[#E7E5E5]/75 border-b border-[#D5D3D3]">
              <h2 className="text-sm font-semibold text-[#232323]">Comparativa de volumen (€)</h2>
            </div>
            <div className="p-5 space-y-3.5 text-xs">
              {[
                { label: 'Ventas', val: data.kpis.salesTotal, color: 'bg-[#111111]' },
                { label: 'Compras', val: data.kpis.purchaseTotal, color: 'bg-[#555555]' },
                { label: 'Cobro pendiente', val: data.kpis.pendingReceivables, color: 'bg-[#9E9E9E]' },
              ].map((bar) => (
                <div key={bar.label} className="space-y-1">
                  <div className="flex justify-between">
                    <span className="text-[#6E7174] font-medium">{bar.label}</span>
                    <span className="font-mono tabular-nums font-semibold text-[#232323]">{bar.val.toFixed(2)} €</span>
                  </div>
                  <div className="h-2.5 bg-[#E7E5E5] rounded-sm overflow-hidden">
                    <div
                      className={`h-full ${bar.color}`}
                      style={{ width: `${Math.min(100, Math.round((bar.val / maxBar) * 100))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-[#F9F9F9] border border-[#D5D3D3] rounded-lg overflow-hidden">
            <div className="px-5 py-3 bg-[#E7E5E5]/75 border-b border-[#D5D3D3] flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#232323]">Stock bajo (&le; 5 uds.)</h2>
              <button
                type="button"
                onClick={() => onNavigate('warehouse')}
                className="text-xs font-semibold text-[#111111] hover:underline whitespace-nowrap shrink-0"
              >
                Almacén
              </button>
            </div>
            <div className="p-5">
              {data.lowStock.length === 0 ? (
                <p className="text-xs text-[#6E7174]">Todos los artículos con stock disponible suficiente.</p>
              ) : (
                <ul className="divide-y divide-[#E7E5E5] text-xs">
                  {data.lowStock.map((item) => (
                    <li key={item.referencia} className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-mono font-semibold text-[#232323]">{item.referencia}</div>
                        <div className="text-[#6E7174] truncate">{item.descripcion}</div>
                      </div>
                      <span className="font-mono tabular-nums font-bold text-[#111111] shrink-0">
                        {item.disponible} disp.
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="bg-[#F9F9F9] border border-[#D5D3D3] rounded-lg overflow-hidden">
            <div className="px-5 py-3 bg-[#E7E5E5]/75 border-b border-[#D5D3D3] flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#232323]">
                Avisos de caducidad Dominios / Hosting (30d)
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('domains')}
                className="text-xs font-semibold text-[#111111] hover:underline whitespace-nowrap shrink-0"
              >
                Dominios y Hosting
              </button>
            </div>
            <div className="p-5">
              {!data.expiringDomains || data.expiringDomains.length === 0 ? (
                <p className="text-xs text-[#6E7174]">
                  Sin dominios ni hostings próximos a caducar en los próximos 30 días.
                </p>
              ) : (
                <ul className="divide-y divide-[#E7E5E5] text-xs">
                  {data.expiringDomains.slice(0, 5).map((alert) => (
                    <li
                      key={alert.id}
                      className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="font-mono font-semibold text-[#232323] truncate">
                          {alert.dominio} · {alert.tipo}
                        </div>
                        <div className="text-[#6E7174] truncate">
                          {alert.nombre_cliente} · {alert.proveedor}
                        </div>
                      </div>
                      <span
                        className={`font-mono tabular-nums shrink-0 ${
                          alert.severity === 'vencido'
                            ? 'font-bold text-[#111111]'
                            : alert.severity === 'critico'
                              ? 'font-bold text-[#232323]'
                              : 'font-semibold text-[#525252]'
                        }`}
                      >
                        {alert.daysUntilRenewal < 0
                          ? `Vencido (${Math.abs(alert.daysUntilRenewal)}d)`
                          : alert.daysUntilRenewal === 0
                            ? 'Caduca hoy'
                            : `En ${alert.daysUntilRenewal}d`}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="bg-[#F9F9F9] border border-[#D5D3D3] rounded-lg overflow-hidden">
            <div className="px-5 py-3 bg-[#E7E5E5]/75 border-b border-[#D5D3D3] flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#232323]">
                Horas de mantenimiento ({data.maintenanceSummary?.month || 'Mes actual'})
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('maintenance')}
                className="text-xs font-semibold text-[#111111] hover:underline whitespace-nowrap shrink-0"
              >
                Incidencias y Horas
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              {data.maintenanceSummary ? (
                <>
                  <div className="flex items-center justify-between font-mono tabular-nums text-[#232323]">
                    <span>
                      {data.maintenanceSummary.totalIncidents} incidencias ·{' '}
                      <strong>{data.maintenanceSummary.totalBillableHours.toFixed(2)} h</strong> computables
                    </span>
                    <span className="font-bold text-[#111111]">
                      +{data.maintenanceSummary.totalExcessAmount.toFixed(2)} € exceso
                    </span>
                  </div>
                  {data.maintenanceSummary.exceededClients.length === 0 ? (
                    <p className="text-[#6E7174]">
                      Todos los clientes están dentro de su bolsa mensual de horas contratada.
                    </p>
                  ) : (
                    <ul className="divide-y divide-[#E7E5E5]">
                      {data.maintenanceSummary.exceededClients.map((ex) => (
                        <li key={ex.codcliente} className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="font-semibold text-[#232323] truncate">{ex.nombre}</div>
                            <div className="text-[#6E7174] font-mono tabular-nums">
                              {ex.horasComputables.toFixed(2)} h / {ex.horasIncluidas.toFixed(2)} h incl.
                            </div>
                          </div>
                          <span className="font-mono tabular-nums font-bold text-[#111111] shrink-0">
                            +{ex.horasExcedidas.toFixed(2)} h ({ex.importeExceso.toFixed(2)} €)
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              ) : (
                <p className="text-[#6E7174]">Sin datos de mantenimiento registrados.</p>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
