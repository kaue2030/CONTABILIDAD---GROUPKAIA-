import { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  BookText,
  Clock,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  Receipt,
  Settings,
  ShoppingCart,
  Users,
  X,
} from 'lucide-react';
import { apiRequest, clearAuthToken, getAuthToken } from './api/client';
import AuditDossierShell from './components/AuditDossierShell';
import AdminHostingView from './components/erp/AdminHostingView';
import ClientsWorkspaceView from './components/erp/ClientsWorkspaceView';
import DashboardView from './components/erp/DashboardView';
import DocumentsModuleView from './components/erp/DocumentsModuleView';
import DomainsHostingView from './components/erp/DomainsHostingView';
import {
  InstallerScreen,
  LoginScreen,
  WizardScreen,
  type BootstrapState,
} from './components/erp/InstallerWizardAuth';
import WarehouseAccountingView from './components/erp/WarehouseAccountingView';
import MaintenanceHoursView from './components/erp/MaintenanceHoursView';
import SystemManualView from './components/erp/SystemManualView';
import type { ErpCompanyContext, ErpInvoiceProfileContext } from './components/erp/InvoiceTemplateModal';
import type { RegimenIVA, TaxMethod } from './utils/facturascriptsMath';

type ErpSection =
  | 'dashboard'
  | 'clients'
  | 'sales'
  | 'purchases'
  | 'domains'
  | 'maintenance'
  | 'warehouse'
  | 'accounting'
  | 'admin'
  | 'manual'
  | 'dossier';

interface MeResponse {
  user: { nick: string; admin: boolean; idempresa: number };
  company: ErpCompanyContext & {
    regimeniva: RegimenIVA;
    direccion: string;
    ciudad: string;
  };
  invoiceProfile?: ErpInvoiceProfileContext;
  wizardDone: boolean;
  taxMethod: TaxMethod;
  dinamicDeployed: boolean;
}

const ERP_NAV: { id: Exclude<ErpSection, 'dossier'>; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Panel de control', icon: LayoutDashboard },
  { id: 'clients', label: 'Clientes', icon: Users },
  { id: 'sales', label: 'Ventas', icon: Receipt },
  { id: 'purchases', label: 'Compras', icon: ShoppingCart },
  { id: 'domains', label: 'Dominios y Hosting', icon: Globe },
  { id: 'maintenance', label: 'Incidencias y Horas', icon: Clock },
  { id: 'accounting', label: 'Contabilidad', icon: BookOpen },
  { id: 'admin', label: 'Administración', icon: Settings },
  { id: 'manual', label: 'Manual del Sistema', icon: BookText },
];

export default function App() {
  const [bootstrap, setBootstrap] = useState<BootstrapState | null>(null);
  const [me, setMe] = useState<MeResponse | null>(null);
  const [forceWizard, setForceWizard] = useState(false);
  const [activeSection, setActiveSection] = useState<ErpSection>('dashboard');
  const [selectedClientCode, setSelectedClientCode] = useState<string>('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [bootError, setBootError] = useState('');

  const loadBootstrap = useCallback(async () => {
    try {
      const bs = await apiRequest<BootstrapState>('/api/bootstrap');
      setBootstrap(bs);
      if (bs.installed && getAuthToken()) {
        const meData = await apiRequest<MeResponse>('/api/me');
        setMe(meData);
      }
    } catch (err) {
      setBootError(err instanceof Error ? err.message : 'Error conectando con el servidor.');
    }
  }, []);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  const handleAuthSuccess = async () => {
    await loadBootstrap();
  };

  const handleLogout = () => {
    clearAuthToken();
    setMe(null);
    setForceWizard(false);
    setActiveSection('dashboard');
  };

  if (bootError) {
    return (
      <div className="min-h-screen bg-[#E7E5E5] flex items-center justify-center p-6">
        <div role="alert" className="max-w-md w-full bg-[#F9F9F9] border border-[#232323] rounded-lg p-6 space-y-3 shadow-sm">
          <h1 className="text-lg font-bold text-[#111111]">Error de conexión con servidor FacturaScripts</h1>
          <p className="text-sm text-[#232323]">{bootError}</p>
          <button
            type="button"
            onClick={() => {
              setBootError('');
              loadBootstrap();
            }}
            className="px-4 py-2 text-xs font-medium text-[#F9F9F9] bg-[#111111] hover:bg-[#000000] rounded-md transition-colors"
          >
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  if (!bootstrap) {
    return (
      <div className="min-h-screen bg-[#E7E5E5] flex items-center justify-center">
        <div className="text-sm text-[#6E7174] font-mono">Iniciando núcleo FacturaScripts 2026.72...</div>
      </div>
    );
  }

  if (!bootstrap.installed) {
    return <InstallerScreen bootstrap={bootstrap} onInstalled={handleAuthSuccess} />;
  }

  if (!me) {
    return <LoginScreen onLoggedIn={handleAuthSuccess} />;
  }

  if (!me.wizardDone || forceWizard) {
    return (
      <WizardScreen
        initialCompany={me.company}
        initialTaxMethod={me.taxMethod}
        onCompleted={async () => {
          setForceWizard(false);
          await loadBootstrap();
        }}
      />
    );
  }

  const currentTitle =
    activeSection === 'dossier'
      ? 'Dossier de ingeniería inversa'
      : activeSection === 'warehouse'
        ? 'Almacén'
        : ERP_NAV.find((n) => n.id === activeSection)?.label || 'Panel de control';

  const selectNav = (id: ErpSection) => {
    setActiveSection(id);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#E7E5E5] text-[#232323] flex">
      {/* Sidebar escritorio corporativo 260px (#232323) */}
      <aside className="hidden lg:flex lg:w-[260px] lg:shrink-0 lg:flex-col lg:sticky lg:top-0 lg:h-screen bg-[#232323] text-[#F9F9F9] border-r border-[#171717]">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-[#6E7174]/30">
          <img
            src="/assets/aistudio/01-avatar-negro-1080_6c070581.png"
            alt="Logo FacturaScripts ERP"
            className="w-7 h-7 rounded-md object-cover shrink-0 border border-white/15"
          />
          <span className="font-display font-bold text-base tracking-tight text-[#F9F9F9] whitespace-nowrap shrink-0">
            FacturaScripts ERP
          </span>
        </div>

        <div className="mx-3 mt-4 mb-2 px-3 py-2.5 rounded-md bg-[#2E2E2E] border border-[#6E7174]/30">
          <div className="text-[11px] font-medium text-[#E7E5E5]/80 tracking-wide">Ejercicio fiscal 2026</div>
          <div className="text-xs font-semibold text-[#F9F9F9] truncate mt-0.5">{me.company.nombre}</div>
        </div>

        <nav aria-label="Menú principal ERP" className="flex-1 px-3 py-2 space-y-1">
          {ERP_NAV.map((item) => {
            const Icon = item.icon;
            const active = item.id === activeSection;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectNav(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm rounded-md transition-colors text-left whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#F9F9F9] text-[#111111] font-semibold shadow-sm'
                    : 'font-medium text-[#E7E5E5] hover:bg-white/10 hover:text-[#F9F9F9]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#6E7174]/30 text-xs text-[#E7E5E5] space-y-1 bg-[#1B1B1B]">
          <div className="font-semibold text-[#F9F9F9] truncate">{me.company.cifnif}</div>
          <div className="font-mono text-[#E7E5E5]/80">
            {me.user.nick} · {me.taxMethod}
          </div>
        </div>
      </aside>

      {/* Cajón móvil */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <button
            type="button"
            aria-label="Cerrar menú lateral"
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-[#232323]/65"
          />
          <aside className="relative z-50 w-72 max-w-[85vw] bg-[#232323] text-[#F9F9F9] h-full border-r border-[#171717] flex flex-col">
            <div className="h-14 px-4 flex items-center justify-between border-b border-[#6E7174]/30">
              <span className="font-display font-bold text-sm text-[#F9F9F9]">FacturaScripts ERP</span>
              <button
                type="button"
                aria-label="Cerrar menú"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-[#E7E5E5] hover:text-[#F9F9F9]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav aria-label="Menú móvil ERP" className="p-3 space-y-1">
              {ERP_NAV.map((item) => {
                const Icon = item.icon;
                const active = item.id === activeSection;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectNav(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm rounded-md transition-colors text-left whitespace-nowrap shrink-0 ${
                      active ? 'bg-[#F9F9F9] text-[#111111] font-semibold' : 'font-medium text-[#E7E5E5] hover:bg-white/10'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 lg:h-16 bg-[#F9F9F9] border-b border-[#D5D3D3] px-4 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Abrir menú lateral"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-[#6E7174] hover:text-[#232323] shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <nav aria-label="Migas de pan" className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
              <span className="hidden sm:inline text-[#6E7174] whitespace-nowrap shrink-0">
                {me.company.nombre}
              </span>
              <span className="hidden sm:inline text-[#6E7174]/60" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-[#232323] truncate">{currentTitle}</span>
            </nav>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#232323] bg-[#F9F9F9] border border-[#D5D3D3] hover:bg-[#E7E5E5] rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5 text-[#6E7174]" />
            <span>Cerrar sesión</span>
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {activeSection === 'dashboard' && (
            <DashboardView onNavigate={(tab) => selectNav(tab)} />
          )}

          {activeSection === 'clients' && (
            <ClientsWorkspaceView
              company={me.company}
              invoiceProfile={me.invoiceProfile}
              companyRegimen={me.company.regimeniva}
              companyCountry={me.company.codpais}
              taxMethod={me.taxMethod}
              initialClientCode={selectedClientCode}
            />
          )}

          {(activeSection === 'sales' || activeSection === 'purchases') && (
            <DocumentsModuleView
              key={activeSection}
              modulo={activeSection === 'sales' ? 'sales' : 'purchase'}
              company={me.company}
              invoiceProfile={me.invoiceProfile}
              companyName={me.company.nombre}
              companyCif={me.company.cifnif}
              companyRegimen={me.company.regimeniva}
              companyCountry={me.company.codpais}
              taxMethod={me.taxMethod}
              onOpenClientWorkspace={(codcliente) => {
                setSelectedClientCode(codcliente);
                selectNav('clients');
              }}
            />
          )}

          {(activeSection === 'warehouse' || activeSection === 'accounting') && (
            <WarehouseAccountingView key={activeSection} mode={activeSection} />
          )}

          {activeSection === 'domains' && (
            <DomainsHostingView company={me.company} invoiceProfile={me.invoiceProfile} />
          )}

          {activeSection === 'maintenance' && (
            <MaintenanceHoursView
              company={me.company}
              invoiceProfile={me.invoiceProfile}
              currentUserNick={me.user.nick}
              initialClientCode={selectedClientCode}
              onOpenClientWorkspace={(codcliente) => {
                setSelectedClientCode(codcliente);
                selectNav('clients');
              }}
            />
          )}

          {activeSection === 'admin' && (
            <AdminHostingView
              onOpenWizard={() => setForceWizard(true)}
              onOpenAuditDossier={() => selectNav('dossier')}
              onOpenManual={() => selectNav('manual')}
              onProfileSaved={loadBootstrap}
              onDataReset={async (mode) => {
                setSelectedClientCode('');
                if (mode === 'factory') {
                  clearAuthToken();
                  setMe(null);
                  setForceWizard(false);
                  setActiveSection('dashboard');
                }
                await loadBootstrap();
              }}
            />
          )}

          {activeSection === 'manual' && (
            <SystemManualView
              companyName={me.company.nombre}
              onNavigate={(section) => selectNav(section)}
            />
          )}

          {activeSection === 'dossier' && (
            <AuditDossierShell onBackToErp={() => selectNav('admin')} />
          )}
        </main>

        <footer className="px-4 lg:px-8 py-3.5 border-t border-[#D5D3D3] bg-[#F9F9F9] text-xs text-[#6E7174] flex flex-wrap items-center justify-between gap-2">
          <span>FacturaScripts ERP · Gestión Contable y Facturación · Persistencia SQLite en MyFiles/</span>
          <span className="font-mono text-[#232323]">{me.company.cifnif}</span>
        </footer>
      </div>
    </div>
  );
}
