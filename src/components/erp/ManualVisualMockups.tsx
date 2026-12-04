import {
  ArrowRight,
  Check,
  Clock,
  Copy,
  Download,
  Edit3,
  FileText,
  Key,
  Play,
  Plus,
  RefreshCw,
  Settings,
} from 'lucide-react';
import type { ManualUiButton } from '../../data/systemManualData';

function renderButtonIcon(iconName?: ManualUiButton['iconName']) {
  const cls = 'w-3 h-3 shrink-0';
  switch (iconName) {
    case 'plus':
      return <Plus className={cls} />;
    case 'pdf':
      return <FileText className={cls} />;
    case 'play':
      return <Play className={cls} />;
    case 'key':
      return <Key className={cls} />;
    case 'download':
      return <Download className={cls} />;
    case 'copy':
      return <Copy className={cls} />;
    case 'check':
      return <Check className={cls} />;
    case 'refresh':
      return <RefreshCw className={cls} />;
    case 'clock':
      return <Clock className={cls} />;
    case 'arrow':
      return <ArrowRight className={cls} />;
    case 'edit':
      return <Edit3 className={cls} />;
    case 'settings':
      return <Settings className={cls} />;
    default:
      return null;
  }
}

export function VisualButtonReplica({
  btn,
  stepTag,
}: {
  btn: ManualUiButton;
  stepTag?: number;
}) {
  const variantClasses: Record<ManualUiButton['variant'], string> = {
    primary:
      'bg-[#111111] text-[#F9F9F9] border border-[#111111] font-semibold px-2.5 py-1 rounded shadow-xs',
    secondary:
      'bg-white text-[#232323] border border-[#D5D3D3] font-medium px-2.5 py-1 rounded shadow-2xs',
    tab: 'bg-[#E7E5E5] text-[#111111] border border-[#C9C6C6] font-semibold px-2.5 py-1 rounded',
    link: 'bg-transparent text-[#111111] font-semibold underline decoration-[#111111]/60 px-1 py-0.5',
    sidebar: 'bg-[#232323] text-[#F9F9F9] border border-[#111111] font-medium px-2.5 py-1 rounded',
    chip: 'bg-[#F4F4F4] text-[#232323] border border-[#D5D3D3] font-mono font-semibold px-2 py-0.5 rounded',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-[11px] leading-none whitespace-nowrap select-none ${variantClasses[btn.variant]}`}
    >
      {stepTag !== undefined && (
        <span
          className={`inline-flex items-center justify-center w-3.5 h-3.5 text-[9px] font-mono font-bold rounded-full shrink-0 ${
            btn.variant === 'primary' || btn.variant === 'sidebar'
              ? 'bg-[#F9F9F9] text-[#111111]'
              : 'bg-[#111111] text-[#F9F9F9]'
          }`}
        >
          {stepTag}
        </span>
      )}
      {renderButtonIcon(btn.iconName)}
      <span>{btn.label}</span>
    </span>
  );
}

function CalloutPin({ num }: { num: number }) {
  return (
    <span className="inline-flex items-center justify-center w-4 h-4 text-[10px] font-mono font-bold bg-[#111111] text-[#F9F9F9] rounded-full shrink-0 ring-2 ring-white">
      {num}
    </span>
  );
}

export function ManualChapterVisualPreview({ chapterId }: { chapterId: string }) {
  switch (chapterId) {
    case 'inicio':
      return (
        <div className="bg-white border border-[#D5D3D3] rounded-md overflow-hidden text-[11px]">
          <div className="px-3.5 py-2 bg-[#232323] text-[#F9F9F9] flex items-center justify-between">
            <span className="font-mono font-semibold">Vista real · Instalador y Asistente inicial</span>
            <span className="text-[#E7E5E5]/80 font-mono">Paso 1 → 3</span>
          </div>
          <div className="p-3.5 grid grid-cols-1 md:grid-cols-12 gap-3 bg-[#F9F9F9]">
            <div className="md:col-span-5 bg-white border border-[#D5D3D3] rounded p-2.5 space-y-1.5">
              <div className="font-semibold text-[#111111]">Comprobación de entorno</div>
              <div className="text-[#232323] font-mono">✓ Node.js + SQLite nativo</div>
              <div className="text-[#232323] font-mono">✓ Carpeta MyFiles/ escribible</div>
              <div className="pt-1 flex items-center gap-1.5">
                <CalloutPin num={1} />
                <VisualButtonReplica btn={{ label: 'Cargar catálogo de ejemplo', variant: 'chip', iconName: 'check' }} />
              </div>
            </div>
            <div className="md:col-span-7 bg-white border border-[#D5D3D3] rounded p-2.5 space-y-2">
              <div className="grid grid-cols-2 gap-1.5 text-[10px] text-[#6E7174]">
                <div className="border border-[#D5D3D3] rounded px-2 py-1 bg-[#F9F9F9]">Empresa: Studio KAIA S.L.</div>
                <div className="border border-[#D5D3D3] rounded px-2 py-1 bg-[#F9F9F9]">CIF/NIF · Régimen IVA</div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-1.5">
                  <CalloutPin num={2} />
                  <VisualButtonReplica btn={{ label: 'Instalar FacturaScripts', variant: 'primary', iconName: 'play' }} />
                </div>
                <div className="flex items-center gap-1.5">
                  <CalloutPin num={3} />
                  <VisualButtonReplica btn={{ label: 'Guardar y abrir Panel de Control', variant: 'secondary', iconName: 'check' }} />
                </div>
              </div>
            </div>
          </div>
        </div>
      );

    case 'dashboard':
      return (
        <div className="bg-white border border-[#D5D3D3] rounded-md overflow-hidden text-[11px]">
          <div className="px-3.5 py-2 bg-[#232323] text-[#F9F9F9] flex items-center justify-between">
            <span className="font-mono font-semibold">Vista real · Panel de control ejecutivo</span>
            <span className="text-[#E7E5E5]/80 font-mono">Botones de cabecera y alertas</span>
          </div>
          <div className="p-3.5 space-y-3 bg-[#F9F9F9]">
            <div className="bg-white border border-[#D5D3D3] rounded p-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-[#111111]">Panel de control ejecutivo</span>
              <div className="flex flex-wrap items-center gap-1.5">
                <CalloutPin num={1} />
                <VisualButtonReplica btn={{ label: 'Libro Diario y PGC', variant: 'secondary' }} />
                <VisualButtonReplica btn={{ label: 'Compras', variant: 'secondary' }} />
                <VisualButtonReplica btn={{ label: '+ Nueva factura de venta', variant: 'primary', iconName: 'plus' }} />
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {['Ventas facturadas', 'Compras facturadas', 'Cobros pendientes', 'Margen bruto'].map((kpi) => (
                <div key={kpi} className="bg-white border border-[#D5D3D3] rounded p-2">
                  <div className="text-[10px] text-[#6E7174]">{kpi}</div>
                  <div className="font-mono font-bold text-[#111111] mt-0.5">0.00 €</div>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {[
                { title: 'Stock bajo (≤ 5 uds.)', link: 'Almacén' },
                { title: 'Avisos Dominios (30d)', link: 'Dominios y Hosting' },
                { title: 'Horas de mantenimiento', link: 'Incidencias y Horas' },
              ].map((card) => (
                <div key={card.title} className="bg-white border border-[#D5D3D3] rounded px-2.5 py-2 flex items-center justify-between gap-1">
                  <span className="font-semibold text-[#232323] truncate">{card.title}</span>
                  <span className="inline-flex items-center gap-1 shrink-0">
                    <CalloutPin num={2} />
                    <VisualButtonReplica btn={{ label: card.link, variant: 'link' }} />
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      );

    case 'clientes':
      return (
        <div className="bg-white border border-[#D5D3D3] rounded-md overflow-hidden text-[11px]">
          <div className="px-3.5 py-2 bg-[#232323] text-[#F9F9F9] flex items-center justify-between">
            <span className="font-mono font-semibold">Vista real · Expediente 360° de Cliente</span>
            <span className="text-[#E7E5E5]/80 font-mono">7 pestañas por cliente</span>
          </div>
          <div className="p-3.5 space-y-2.5 bg-[#F9F9F9]">
            <div className="bg-white border border-[#D5D3D3] rounded p-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 bg-[#E7E5E5] rounded font-mono text-[10px]">Buscar cliente...</span>
                <CalloutPin num={1} />
                <VisualButtonReplica btn={{ label: 'Nuevo cliente', variant: 'primary', iconName: 'plus' }} />
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <CalloutPin num={2} />
                <VisualButtonReplica btn={{ label: 'Nueva factura / albarán', variant: 'primary', iconName: 'plus' }} />
                <VisualButtonReplica btn={{ label: 'Guardar factura de proveedor', variant: 'secondary', iconName: 'plus' }} />
              </div>
            </div>
            <div className="bg-[#E7E5E5] border border-[#D5D3D3] rounded p-1 flex flex-wrap items-center gap-1">
              <CalloutPin num={3} />
              <VisualButtonReplica btn={{ label: 'Todo del cliente', variant: 'primary' }} />
              <VisualButtonReplica btn={{ label: 'Facturas', variant: 'tab' }} />
              <VisualButtonReplica btn={{ label: 'Albaranes y Pedidos', variant: 'tab' }} />
              <VisualButtonReplica btn={{ label: 'Proveedores y Compras', variant: 'tab' }} />
              <VisualButtonReplica btn={{ label: 'Dominios y Hosting', variant: 'tab' }} />
              <VisualButtonReplica btn={{ label: 'Incidencias y horas', variant: 'tab' }} />
              <VisualButtonReplica btn={{ label: 'Recibos', variant: 'tab' }} />
            </div>
          </div>
        </div>
      );

    case 'ventas':
      return (
        <div className="bg-white border border-[#D5D3D3] rounded-md overflow-hidden text-[11px]">
          <div className="px-3.5 py-2 bg-[#232323] text-[#F9F9F9] flex items-center justify-between">
            <span className="font-mono font-semibold">Vista real · Ciclo documental de Ventas</span>
            <span className="text-[#E7E5E5]/80 font-mono">PRE → PED → ALB → FAC</span>
          </div>
          <div className="p-3.5 space-y-2.5 bg-[#F9F9F9]">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-[#D5D3D3] rounded p-2.5">
              <div className="flex flex-wrap items-center gap-1">
                <CalloutPin num={1} />
                <VisualButtonReplica btn={{ label: 'Presupuestos', variant: 'tab' }} />
                <VisualButtonReplica btn={{ label: 'Pedidos', variant: 'tab' }} />
                <VisualButtonReplica btn={{ label: 'Albaranes', variant: 'tab' }} />
                <VisualButtonReplica btn={{ label: 'Facturas', variant: 'primary' }} />
                <VisualButtonReplica btn={{ label: 'Recibos', variant: 'tab' }} />
              </div>
              <VisualButtonReplica btn={{ label: '+ Nuevo documento', variant: 'primary', iconName: 'plus' }} />
            </div>
            <div className="bg-white border border-[#D5D3D3] rounded p-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="font-mono text-[#111111]">FAC2026A0001 · Cliente · 1.210,00 €</div>
              <div className="flex flex-wrap items-center gap-1.5">
                <CalloutPin num={2} />
                <VisualButtonReplica btn={{ label: 'Ver / PDF', variant: 'secondary', iconName: 'pdf' }} />
                <VisualButtonReplica btn={{ label: 'Facturar', variant: 'primary', iconName: 'arrow' }} />
                <VisualButtonReplica btn={{ label: 'Rectificar', variant: 'secondary', iconName: 'edit' }} />
                <CalloutPin num={3} />
                <VisualButtonReplica btn={{ label: 'Marcar cobrado', variant: 'secondary', iconName: 'check' }} />
              </div>
            </div>
          </div>
        </div>
      );

    case 'compras':
      return (
        <div className="bg-white border border-[#D5D3D3] rounded-md overflow-hidden text-[11px]">
          <div className="px-3.5 py-2 bg-[#232323] text-[#F9F9F9] flex items-center justify-between">
            <span className="font-mono font-semibold">Vista real · Compras y Proveedores</span>
            <span className="text-[#E7E5E5]/80 font-mono">Imputación a cliente + pago</span>
          </div>
          <div className="p-3.5 space-y-2.5 bg-[#F9F9F9]">
            <div className="bg-white border border-[#D5D3D3] rounded p-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <CalloutPin num={1} />
                <VisualButtonReplica btn={{ label: '+ Registrar gasto / factura', variant: 'primary', iconName: 'plus' }} />
                <span className="text-[10px] text-[#6E7174] font-mono">Vincular cliente opcional</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CalloutPin num={2} />
                <VisualButtonReplica btn={{ label: 'Ver / PDF', variant: 'secondary', iconName: 'pdf' }} />
                <VisualButtonReplica btn={{ label: 'Recibos', variant: 'tab' }} />
              </div>
            </div>
          </div>
        </div>
      );

    case 'dominios':
      return (
        <div className="bg-white border border-[#D5D3D3] rounded-md overflow-hidden text-[11px]">
          <div className="px-3.5 py-2 bg-[#232323] text-[#F9F9F9] flex items-center justify-between">
            <span className="font-mono font-semibold">Vista real · Dominios, Hosting y Presupuestador</span>
            <span className="text-[#E7E5E5]/80 font-mono">Gráficas D3 + renovaciones</span>
          </div>
          <div className="p-3.5 space-y-2.5 bg-[#F9F9F9]">
            <div className="bg-[#E7E5E5] border border-[#D5D3D3] rounded p-1 flex flex-wrap items-center gap-1">
              <CalloutPin num={1} />
              <VisualButtonReplica btn={{ label: 'Resumen D3 y Alertas', variant: 'primary' }} />
              <CalloutPin num={2} />
              <VisualButtonReplica btn={{ label: 'Registro por Cliente', variant: 'tab' }} />
              <VisualButtonReplica btn={{ label: 'Tarifas y Presupuestador KAIA', variant: 'tab' }} />
              <VisualButtonReplica btn={{ label: 'Auditoría groupkaia.com', variant: 'tab' }} />
            </div>
            <div className="bg-white border border-[#D5D3D3] rounded p-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[#111111]">ejemplo.es · Caduca en 12 días</span>
              <div className="flex items-center gap-1.5">
                <VisualButtonReplica btn={{ label: 'Renovar ahora', variant: 'primary', iconName: 'refresh' }} />
                <VisualButtonReplica btn={{ label: 'Renovar', variant: 'secondary', iconName: 'refresh' }} />
              </div>
            </div>
          </div>
        </div>
      );

    case 'mantenimiento':
      return (
        <div className="bg-white border border-[#D5D3D3] rounded-md overflow-hidden text-[11px]">
          <div className="px-3.5 py-2 bg-[#232323] text-[#F9F9F9] flex items-center justify-between">
            <span className="font-mono font-semibold">Vista real · Incidencias, Horas e Informe Mensual</span>
            <span className="text-[#E7E5E5]/80 font-mono">Log + Bolsa + Exceso</span>
          </div>
          <div className="p-3.5 space-y-2.5 bg-[#F9F9F9]">
            <div className="bg-white border border-[#D5D3D3] rounded p-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1">
                <VisualButtonReplica btn={{ label: 'Resumen mensual y bolsas', variant: 'primary' }} />
                <VisualButtonReplica btn={{ label: 'Registro de incidencias (Log)', variant: 'tab' }} />
                <CalloutPin num={2} />
                <VisualButtonReplica btn={{ label: 'Informe mensual para cliente', variant: 'tab' }} />
              </div>
              <div className="flex items-center gap-1.5">
                <CalloutPin num={1} />
                <VisualButtonReplica btn={{ label: 'Registrar incidencia', variant: 'primary', iconName: 'plus' }} />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <div className="bg-white border border-[#D5D3D3] rounded p-2.5 space-y-1.5">
                <div className="text-[10px] font-mono uppercase text-[#6E7174]">Acciones por fila de cliente</div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <VisualButtonReplica btn={{ label: '+ Horas', variant: 'link', iconName: 'clock' }} />
                  <VisualButtonReplica btn={{ label: 'Informe', variant: 'secondary' }} />
                  <VisualButtonReplica btn={{ label: 'Plan', variant: 'secondary', iconName: 'settings' }} />
                  <CalloutPin num={3} />
                  <VisualButtonReplica btn={{ label: 'Facturar exceso', variant: 'primary', iconName: 'arrow' }} />
                </div>
              </div>
              <div className="bg-white border border-[#D5D3D3] rounded p-2.5 space-y-1.5">
                <div className="text-[10px] font-mono uppercase text-[#6E7174]">Acciones en Informe mensual</div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <VisualButtonReplica btn={{ label: 'Descargar PDF informe', variant: 'primary', iconName: 'pdf' }} />
                  <VisualButtonReplica btn={{ label: 'Copiar texto para enviar', variant: 'secondary', iconName: 'copy' }} />
                  <VisualButtonReplica btn={{ label: 'Marcar como enviado', variant: 'secondary', iconName: 'check' }} />
                </div>
              </div>
            </div>
          </div>
        </div>
      );

    case 'contabilidad':
      return (
        <div className="bg-white border border-[#D5D3D3] rounded-md overflow-hidden text-[11px]">
          <div className="px-3.5 py-2 bg-[#232323] text-[#F9F9F9] flex items-center justify-between">
            <span className="font-mono font-semibold">Vista real · Contabilidad PGC y Almacén</span>
            <span className="text-[#E7E5E5]/80 font-mono">Asientos automáticos</span>
          </div>
          <div className="p-3.5 bg-[#F9F9F9] flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              <CalloutPin num={1} />
              <VisualButtonReplica btn={{ label: 'Asientos', variant: 'primary' }} />
              <VisualButtonReplica btn={{ label: 'Subcuentas', variant: 'tab' }} />
              <VisualButtonReplica btn={{ label: 'Impuestos, Series y Pagos', variant: 'tab' }} />
            </div>
            <div className="flex items-center gap-1.5">
              <CalloutPin num={2} />
              <VisualButtonReplica btn={{ label: 'Almacén', variant: 'link' }} />
              <VisualButtonReplica btn={{ label: 'Guardar artículo', variant: 'primary', iconName: 'check' }} />
            </div>
          </div>
        </div>
      );

    case 'administracion':
      return (
        <div className="bg-white border border-[#D5D3D3] rounded-md overflow-hidden text-[11px]">
          <div className="px-3.5 py-2 bg-[#232323] text-[#F9F9F9] flex items-center justify-between">
            <span className="font-mono font-semibold">Vista real · Administración del sistema</span>
            <span className="text-[#E7E5E5]/80 font-mono">4 pestañas de control</span>
          </div>
          <div className="p-3.5 space-y-2.5 bg-[#F9F9F9]">
            <div className="bg-[#E7E5E5] border border-[#D5D3D3] rounded p-1 flex flex-wrap items-center gap-1">
              <CalloutPin num={1} />
              <VisualButtonReplica btn={{ label: 'Cron, Cola y MiniLog', variant: 'primary' }} />
              <CalloutPin num={2} />
              <VisualButtonReplica btn={{ label: 'Usuarios y Empresa', variant: 'tab' }} />
              <CalloutPin num={3} />
              <VisualButtonReplica btn={{ label: 'API Keys y v3', variant: 'tab' }} />
              <VisualButtonReplica btn={{ label: 'Backup y Guía Hosting', variant: 'tab' }} />
            </div>
            <div className="bg-white border border-[#D5D3D3] rounded p-2.5 flex flex-wrap items-center gap-1.5">
              <VisualButtonReplica btn={{ label: 'Ejecutar Cron ahora', variant: 'primary', iconName: 'play' }} />
              <VisualButtonReplica btn={{ label: 'Guardar datos plantilla', variant: 'secondary', iconName: 'check' }} />
              <VisualButtonReplica btn={{ label: 'Generar', variant: 'secondary', iconName: 'key' }} />
              <VisualButtonReplica btn={{ label: 'Descargar backup completo (.json)', variant: 'primary', iconName: 'download' }} />
            </div>
          </div>
        </div>
      );

    default:
      return null;
  }
}
