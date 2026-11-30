import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  DollarSign,
  Info,
  LayoutDashboard,
  Menu,
  Package,
  Plus,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import {
  Client,
  FinancialEntry,
  ModuleId,
  OSStatus,
  Part,
  PaymentMethod,
  ServiceOrder,
  ToastMessage,
  Vehicle,
} from './types';
import {
  HISTORICAL_CASHFLOW,
  INITIAL_CLIENTS,
  INITIAL_FINANCIAL_ENTRIES,
  INITIAL_PARTS,
  INITIAL_SERVICE_ORDERS,
} from './data/mockData';
import {
  calculateOSBreakdown,
  formatBRL,
  getTodayISO,
} from './utils/format';
import { DashboardView } from './components/DashboardView';
import { ServiceOrdersView } from './components/ServiceOrdersView';
import { ClientsView } from './components/ClientsView';
import { InventoryView } from './components/InventoryView';
import { FinanceView } from './components/FinanceView';
import {
  CloseOSModal,
  NewOSModal,
  ReceiptModal,
} from './components/OSModals';

interface NavItem {
  id: ModuleId;
  label: string;
  title: string;
  ctaLabel: string;
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  {
    id: 'ordens',
    label: 'Ordens de Serviço',
    title: 'Ordens de Serviço',
    ctaLabel: 'Nova OS',
    icon: ClipboardList,
  },
  {
    id: 'estoque',
    label: 'Controle de Estoque',
    title: 'Controle de Estoque',
    ctaLabel: 'Novo Item',
    icon: Package,
  },
  {
    id: 'financeiro',
    label: 'Controle Financeiro',
    title: 'Controle Financeiro',
    ctaLabel: 'Novo Lançamento',
    icon: DollarSign,
  },
  {
    id: 'dashboard',
    label: 'Dashboard',
    title: 'Visão Geral',
    ctaLabel: 'Nova OS',
    icon: LayoutDashboard,
  },
  {
    id: 'clientes',
    label: 'Clientes e Veículos',
    title: 'Clientes e Veículos',
    ctaLabel: 'Novo Cliente',
    icon: Users,
  },
];

export default function App() {
  const [activeModule, setActiveModule] = useState<ModuleId>('ordens');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // In-memory application state
  const [clients, setClients] = useState<Client[]>(INITIAL_CLIENTS);
  const [parts, setParts] = useState<Part[]>(INITIAL_PARTS);
  const [serviceOrders, setServiceOrders] = useState<ServiceOrder[]>(
    INITIAL_SERVICE_ORDERS
  );
  const [financialEntries, setFinancialEntries] = useState<FinancialEntry[]>(
    INITIAL_FINANCIAL_ENTRIES
  );

  // Global OS & module creation modals
  const [isNewOSOpen, setIsNewOSOpen] = useState(false);
  const [editingOS, setEditingOS] = useState<ServiceOrder | null>(null);
  const [closingOS, setClosingOS] = useState<ServiceOrder | null>(null);
  const [receiptOS, setReceiptOS] = useState<ServiceOrder | null>(null);
  const [isNewClientOpen, setIsNewClientOpen] = useState(false);
  const [isNewPartOpen, setIsNewPartOpen] = useState(false);
  const [isNewFinanceOpen, setIsNewFinanceOpen] = useState(false);

  // Toast feedback
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = (
    title: string,
    description?: string,
    variant: ToastMessage['variant'] = 'success'
  ) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, title, description, variant }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Next sequential OS number (e.g. OS-1007)
  const nextOSNumber = useMemo(() => {
    const maxNum = serviceOrders.reduce((max, os) => {
      const parsed = parseInt(os.numero.replace(/\D/g, ''), 10);
      return isNaN(parsed) ? max : Math.max(max, parsed);
    }, 1000);
    return `OS-${maxNum + 1}`;
  }, [serviceOrders]);

  const openOrdersCount = useMemo(
    () => serviceOrders.filter((os) => os.status !== 'Fechada').length,
    [serviceOrders]
  );

  const lowStockCount = useMemo(
    () => parts.filter((p) => p.quantidade <= p.estoqueMinimo).length,
    [parts]
  );

  /* -------------------------- SERVICE ORDER HANDLERS ------------------------- */

  const handleCreateOS = (newOSData: Omit<ServiceOrder, 'id'>) => {
    const created: ServiceOrder = {
      ...newOSData,
      id: `os-${Date.now()}`,
    };
    setServiceOrders((prev) => [created, ...prev]);
    setIsNewOSOpen(false);
    const { totalGeral } = calculateOSBreakdown(created);
    pushToast(
      `${created.numero} aberta com sucesso`,
      `Valor estimado: ${formatBRL(totalGeral)}.`,
      'success'
    );
  };

  const handleUpdateOS = (osId: string, updated: Omit<ServiceOrder, 'id'>) => {
    setServiceOrders((prev) =>
      prev.map((os) => (os.id === osId ? { ...updated, id: osId } : os))
    );
    setEditingOS(null);
    const { totalGeral } = calculateOSBreakdown(updated);
    pushToast(
      `${updated.numero} atualizada`,
      `Novo total estimado: ${formatBRL(totalGeral)}.`,
      'info'
    );
  };

  const handleChangeOSStatus = (
    osId: string,
    newStatus: Exclude<OSStatus, 'Fechada'>
  ) => {
    const target = serviceOrders.find((os) => os.id === osId);
    if (!target) return;
    setServiceOrders((prev) =>
      prev.map((os) => (os.id === osId ? { ...os, status: newStatus } : os))
    );
    pushToast(
      `${target.numero} atualizada`,
      `Status alterado para "${newStatus}".`,
      'info'
    );
  };

  const handleConfirmCloseOS = (osId: string, paymentMethod: PaymentMethod) => {
    const targetOS = serviceOrders.find((os) => os.id === osId);
    if (!targetOS || targetOS.status === 'Fechada') return;

    const client = clients.find((c) => c.id === targetOS.clienteId);
    const vehicle = client?.veiculos.find((v) => v.id === targetOS.veiculoId);
    const { totalGeral } = calculateOSBreakdown(targetOS);
    const today = getTodayISO();

    // 1. Update OS status to Fechada
    setServiceOrders((prev) =>
      prev.map((os) =>
        os.id === osId
          ? {
              ...os,
              status: 'Fechada',
              dataFechamento: today,
              formaPagamento: paymentMethod,
            }
          : os
      )
    );

    // 2. Deduct used parts from Inventory
    if (targetOS.pecas.length > 0) {
      setParts((prevParts) =>
        prevParts.map((part) => {
          const used = targetOS.pecas.find((p) => p.pecaId === part.id);
          if (!used) return part;
          return {
            ...part,
            quantidade: Math.max(0, part.quantidade - used.quantidade),
          };
        })
      );
    }

    // 3. Automatically record Income entry in Finance
    const newFinancialEntry: FinancialEntry = {
      id: `fin-${Date.now()}`,
      data: today,
      descricao: `Fechamento ${targetOS.numero} — ${
        client?.nome ?? 'Cliente'
      }${vehicle ? ` (${vehicle.modelo})` : ''}`,
      tipo: 'Entrada',
      categoria: 'Ordem de Serviço',
      formaPagamento: paymentMethod,
      valor: totalGeral,
      osNumero: targetOS.numero,
    };
    setFinancialEntries((prev) => [newFinancialEntry, ...prev]);

    setClosingOS(null);

    const totalPartsQty = targetOS.pecas.reduce(
      (sum, p) => sum + p.quantidade,
      0
    );
    pushToast(
      `${targetOS.numero} fechada (${paymentMethod})`,
      `${formatBRL(totalGeral)} lançado no Financeiro${
        totalPartsQty > 0
          ? ` e ${totalPartsQty} peça(s) baixada(s) do Estoque.`
          : '.'
      }`,
      'success'
    );
  };

  /* ----------------------------- CLIENT HANDLERS ----------------------------- */

  const handleAddClient = (newClientData: Omit<Client, 'id'>) => {
    const created: Client = {
      ...newClientData,
      id: `cli-${Date.now()}`,
    };
    setClients((prev) => [created, ...prev]);
    pushToast(
      'Cliente cadastrado',
      `${created.nome} e veículo ${created.veiculos[0]?.placa ?? ''} salvos.`,
      'success'
    );
  };

  const handleUpdateClient = (
    clientId: string,
    updated: Pick<Client, 'nome' | 'telefone' | 'documento' | 'email'>
  ) => {
    setClients((prev) =>
      prev.map((c) => (c.id === clientId ? { ...c, ...updated } : c))
    );
    pushToast(
      'Cadastro atualizado',
      `Dados de ${updated.nome} salvos com sucesso.`,
      'info'
    );
  };

  const handleAddVehicle = (
    clientId: string,
    vehicleData: Omit<Vehicle, 'id'>
  ) => {
    const newVehicle: Vehicle = {
      ...vehicleData,
      id: `vei-${Date.now()}`,
    };
    setClients((prev) =>
      prev.map((c) =>
        c.id === clientId
          ? { ...c, veiculos: [...c.veiculos, newVehicle] }
          : c
      )
    );
    pushToast(
      'Veículo vinculado',
      `${newVehicle.marca} ${newVehicle.modelo} (${newVehicle.placa}) adicionado.`,
      'success'
    );
  };

  /* --------------------------- INVENTORY HANDLERS ---------------------------- */

  const handleAdjustStock = (partId: string, delta: number) => {
    setParts((prev) =>
      prev.map((p) =>
        p.id === partId
          ? { ...p, quantidade: Math.max(0, p.quantidade + delta) }
          : p
      )
    );
  };

  const handleAddPart = (partData: Omit<Part, 'id'>) => {
    const created: Part = {
      ...partData,
      id: `pec-${Date.now()}`,
    };
    setParts((prev) => [created, ...prev]);
    pushToast(
      'Item cadastrado no estoque',
      `${created.codigo} — ${created.nome} (${created.quantidade} un.).`,
      'success'
    );
  };

  const handleUpdatePart = (partId: string, updated: Omit<Part, 'id'>) => {
    setParts((prev) =>
      prev.map((p) => (p.id === partId ? { ...updated, id: partId } : p))
    );
    pushToast(
      'Item atualizado',
      `${updated.codigo} — ${updated.nome} salvo com sucesso.`,
      'info'
    );
  };

  /* ---------------------------- FINANCE HANDLERS ----------------------------- */

  const handleAddFinanceEntry = (entryData: Omit<FinancialEntry, 'id'>) => {
    const created: FinancialEntry = {
      ...entryData,
      id: `fin-${Date.now()}`,
    };
    setFinancialEntries((prev) => [created, ...prev]);
    pushToast(
      `${created.tipo === 'Entrada' ? 'Entrada' : 'Saída'} registrada`,
      `${created.descricao} — ${formatBRL(created.valor)}.`,
      'success'
    );
  };

  /* --------------------------- TOPBAR PRIMARY CTA ---------------------------- */

  const currentNav =
    NAV_ITEMS.find((item) => item.id === activeModule) ?? NAV_ITEMS[0];

  const handlePrimaryAction = () => {
    if (activeModule === 'dashboard' || activeModule === 'ordens') {
      setIsNewOSOpen(true);
    } else if (activeModule === 'clientes') {
      setIsNewClientOpen(true);
    } else if (activeModule === 'estoque') {
      setIsNewPartOpen(true);
    } else if (activeModule === 'financeiro') {
      setIsNewFinanceOpen(true);
    }
  };

  const handleSelectNav = (id: ModuleId) => {
    setActiveModule(id);
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-slate-900 text-slate-100">
      {/* Brand Header */}
      <div className="h-16 px-6 flex items-center justify-between border-b border-slate-800 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
            <Wrench className="w-4 h-4" />
          </div>
          <span className="text-sm font-bold font-display tracking-tight text-white leading-tight">
            MVS Soluções Automotivas
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded-lg"
          aria-label="Fechar menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeModule === item.id;
          const badgeCount =
            item.id === 'ordens'
              ? openOrdersCount
              : item.id === 'estoque'
                ? lowStockCount
                : 0;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectNav(item.id)}
              className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? 'text-white' : 'text-slate-400'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>

              {badgeCount > 0 && (
                <span
                  className={`text-[11px] font-mono font-semibold tabular-nums px-1.5 py-0.5 rounded ${
                    active
                      ? 'bg-blue-700 text-white'
                      : item.id === 'estoque'
                        ? 'bg-red-500/20 text-red-300'
                        : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {badgeCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Quiet Workshop Info Footer */}
      <div className="px-5 py-4 border-t border-slate-800 text-xs text-slate-400">
        <div className="font-medium text-slate-200 truncate">
          MVS Soluções Automotivas
        </div>
        <div className="mt-0.5 text-slate-400">Gestão Operacional</div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Fixed Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 z-30">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] h-full z-50">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="no-print sticky top-0 z-20 h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
              aria-label="Abrir menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 whitespace-nowrap">
                MVS Soluções Automotivas
              </span>
              <span
                aria-hidden="true"
                className="hidden sm:inline text-slate-300"
              >
                /
              </span>
              <h1 className="text-base sm:text-lg font-semibold text-slate-900 truncate">
                {currentNav.title}
              </h1>
            </div>
          </div>

          <div className="shrink-0">
            <button
              type="button"
              onClick={handlePrimaryAction}
              className="px-4 py-2 text-xs sm:text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4 shrink-0" />
              {currentNav.ctaLabel}
            </button>
          </div>
        </header>

        {/* Active Module Viewport */}
        <main className="no-print flex-1 p-4 sm:p-8 max-w-[1440px] w-full mx-auto">
          {activeModule === 'dashboard' && (
            <DashboardView
              serviceOrders={serviceOrders}
              clients={clients}
              parts={parts}
              financialEntries={financialEntries}
              historicalCashflow={HISTORICAL_CASHFLOW}
              onNavigate={setActiveModule}
              onOpenReceipt={(os) => setReceiptOS(os)}
              onRequestCloseOS={(os) => setClosingOS(os)}
            />
          )}

          {activeModule === 'ordens' && (
            <ServiceOrdersView
              serviceOrders={serviceOrders}
              clients={clients}
              onOpenNewOS={() => setIsNewOSOpen(true)}
              onEditOS={(os) => setEditingOS(os)}
              onChangeStatus={handleChangeOSStatus}
              onRequestCloseOS={(os) => setClosingOS(os)}
              onOpenReceipt={(os) => setReceiptOS(os)}
            />
          )}

          {activeModule === 'clientes' && (
            <ClientsView
              clients={clients}
              serviceOrders={serviceOrders}
              onAddClient={handleAddClient}
              onUpdateClient={handleUpdateClient}
              onAddVehicle={handleAddVehicle}
              onOpenReceipt={(os) => setReceiptOS(os)}
              externalNewModalOpen={isNewClientOpen}
              onCloseExternalNewModal={() => setIsNewClientOpen(false)}
            />
          )}

          {activeModule === 'estoque' && (
            <InventoryView
              parts={parts}
              onAdjustQuantity={handleAdjustStock}
              onAddPart={handleAddPart}
              onUpdatePart={handleUpdatePart}
              externalNewModalOpen={isNewPartOpen}
              onCloseExternalNewModal={() => setIsNewPartOpen(false)}
            />
          )}

          {activeModule === 'financeiro' && (
            <FinanceView
              entries={financialEntries}
              onAddEntry={handleAddFinanceEntry}
              externalNewModalOpen={isNewFinanceOpen}
              onCloseExternalNewModal={() => setIsNewFinanceOpen(false)}
            />
          )}
        </main>
      </div>

      {/* Global OS Modals (accessible from Dashboard, OS, and Client History) */}
      {(isNewOSOpen || editingOS) && (
        <NewOSModal
          clients={clients}
          parts={parts}
          nextNumber={nextOSNumber}
          initialOS={editingOS ?? undefined}
          onClose={() => {
            setIsNewOSOpen(false);
            setEditingOS(null);
          }}
          onCreate={handleCreateOS}
          onUpdate={handleUpdateOS}
        />
      )}

      {closingOS && (
        <CloseOSModal
          os={closingOS}
          client={clients.find((c) => c.id === closingOS.clienteId)}
          onClose={() => setClosingOS(null)}
          onConfirm={handleConfirmCloseOS}
        />
      )}

      {receiptOS && (
        <ReceiptModal
          os={receiptOS}
          client={clients.find((c) => c.id === receiptOS.clienteId)}
          onClose={() => setReceiptOS(null)}
        />
      )}

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="no-print fixed bottom-5 right-5 z-[70] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2.5rem)]"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className="bg-slate-900 text-white border border-slate-700 rounded-xl p-4 shadow-lg flex items-start gap-3"
            >
              {toast.variant === 'success' ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <Info className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
              )}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-white">
                  {toast.title}
                </p>
                {toast.description && (
                  <p className="text-xs text-slate-300 mt-0.5">
                    {toast.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="text-slate-400 hover:text-white shrink-0"
                aria-label="Fechar aviso"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
