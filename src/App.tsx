import { useEffect, useMemo, useState } from 'react';
import {
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  DollarSign,
  Info,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Plus,
  Settings,
  Users,
  X,
} from 'lucide-react';
import {
  AuthUser,
  CashClosing,
  Client,
  FinancialEntry,
  Mechanic,
  ModuleId,
  OSStatus,
  Part,
  RestockPayload,
  ServiceOrder,
  ServicePreset,
  SystemPreferences,
  ToastMessage,
  Vehicle,
  WorkshopProfile,
} from './types';
import {
  HISTORICAL_CASHFLOW,
  INITIAL_CLIENTS,
  INITIAL_FINANCIAL_ENTRIES,
  INITIAL_MECHANICS,
  INITIAL_PARTS,
  INITIAL_SERVICE_ORDERS,
  SALDO_INICIAL_CAIXA,
} from './data/mockData';
import {
  calculateOSBreakdown,
  formatBRL,
  formatDateBR,
  getTodayISO,
} from './utils/format';
import { LoginView } from './components/LoginView';
import { DashboardView } from './components/DashboardView';
import { ServiceOrdersView } from './components/ServiceOrdersView';
import { ClientsView } from './components/ClientsView';
import { InventoryView } from './components/InventoryView';
import { FinanceView } from './components/FinanceView';
import {
  CloseOSModal,
  CloseOSPayload,
  NewOSModal,
  ReceiptModal,
} from './components/OSModals';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ThemeToggle } from './components/ThemeToggle';
import { SettingsSectionId, SettingsView } from './components/SettingsView';
import { UpdateNotice } from './components/UpdateNotice';
import { ChangePasswordModal } from './components/ChangePasswordModal';
import { findAccount, isActive, toAuthUser } from './data/accounts';
import {
  DATA_KEYS,
  isDesktopApp,
  onDataError,
  readData,
  removeData,
  writeData,
} from './data/dataStore';
import { deletePhotoFiles } from './data/photos';
import { DEFAULT_SERVICE_PRESETS } from './components/OSQuickTools';
import { buildTodayLists, countTodayAttention, TodayView } from './components/TodayView';
import { isOSClosingEntry, ReopenOSModal } from './components/ReopenOSModal';

interface NavItem {
  id: ModuleId;
  label: string;
  title: string;
  ctaLabel: string;
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  {
    id: 'hoje',
    label: 'Hoje',
    title: 'Hoje',
    ctaLabel: 'Nova OS',
    icon: CalendarCheck,
  },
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
    id: 'clientes',
    label: 'Clientes e Veículos',
    title: 'Clientes e Veículos',
    ctaLabel: 'Novo Cliente',
    icon: Users,
  },
  {
    id: 'dashboard',
    label: 'Dashboard',
    title: 'Visão Geral',
    ctaLabel: 'Nova OS',
    icon: LayoutDashboard,
  },
  {
    id: 'configuracoes',
    label: 'Configurações',
    title: 'Configurações',
    ctaLabel: '', // no "new item" action on this screen
    icon: Settings,
  },
];

/**
 * The installed program starts empty for a real workshop; the web version keeps
 * the sample records so it works as a demo.
 */
const USE_SAMPLE_DATA = !isDesktopApp();

const STARTING_DATA = USE_SAMPLE_DATA
  ? {
      clients: INITIAL_CLIENTS,
      mechanics: INITIAL_MECHANICS,
      parts: INITIAL_PARTS,
      orders: INITIAL_SERVICE_ORDERS,
      finance: INITIAL_FINANCIAL_ENTRIES,
    }
  : {
      clients: [] as Client[],
      mechanics: [] as Mechanic[],
      parts: [] as Part[],
      orders: [] as ServiceOrder[],
      finance: [] as FinancialEntry[],
    };

const DEFAULT_PREFERENCES: SystemPreferences = {
  saldoInicialCaixa: USE_SAMPLE_DATA ? SALDO_INICIAL_CAIXA : 0,
  garantiaPadraoDias: 90,
};

// The workshop fills these in Configurações > Oficina; empty until then.
const EMPTY_WORKSHOP: WorkshopProfile = {
  nome: '',
  endereco: '',
  cnpj: '',
  telefone: '',
  email: '',
};

export default function App() {
  // Local operator auth session. A saved session only survives if its account
  // still exists and is active (it may have been deactivated or restored away).
  const [authUser, setAuthUser] = useState<AuthUser | null>(() => {
    const session = readData<AuthUser | null>(DATA_KEYS.session, null);
    if (!session) return null;
    const account = findAccount(session.id);
    return account && isActive(account) ? toAuthUser(account) : null;
  });
  // Temporary/factory password in use: a new one must be chosen before working.
  const [mustChangePassword, setMustChangePassword] = useState<boolean>(() =>
    authUser ? Boolean(findAccount(authUser.id)?.trocarSenha) : false
  );

  const handleSignOut = () => {
    setAuthUser(null);
    setMustChangePassword(false);
  };

  const [activeModule, setActiveModule] = useState<ModuleId>('hoje');
  const [settingsSection, setSettingsSection] =
    useState<SettingsSectionId>('oficina');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Persisted application state (auto-saved through the data store)
  const [clients, setClients] = useState<Client[]>(() =>
    readData<Client[]>(DATA_KEYS.clients, STARTING_DATA.clients)
  );
  const [mechanics, setMechanics] = useState<Mechanic[]>(() =>
    readData<Mechanic[]>(DATA_KEYS.mechanics, STARTING_DATA.mechanics)
  );
  const [parts, setParts] = useState<Part[]>(() =>
    readData<Part[]>(DATA_KEYS.parts, STARTING_DATA.parts)
  );
  const [serviceOrders, setServiceOrders] = useState<ServiceOrder[]>(() =>
    readData<ServiceOrder[]>(DATA_KEYS.orders, STARTING_DATA.orders)
  );
  const [financialEntries, setFinancialEntries] = useState<FinancialEntry[]>(
    () =>
      readData<FinancialEntry[]>(
        DATA_KEYS.finance,
        STARTING_DATA.finance
      )
  );
  const [commissionRate, setCommissionRate] = useState<number>(() =>
    readData<number>(DATA_KEYS.commission, 15)
  );
  const [cashClosings, setCashClosings] = useState<CashClosing[]>(() =>
    readData<CashClosing[]>(DATA_KEYS.cashClosings, [])
  );
  const [workshop, setWorkshop] = useState<WorkshopProfile>(() =>
    readData<WorkshopProfile>(DATA_KEYS.workshop, EMPTY_WORKSHOP)
  );
  const [servicePresets, setServicePresets] = useState<ServicePreset[]>(() =>
    readData<ServicePreset[]>(DATA_KEYS.servicePresets, DEFAULT_SERVICE_PRESETS)
  );
  const [preferences, setPreferences] = useState<SystemPreferences>(() => ({
    ...DEFAULT_PREFERENCES,
    ...readData<Partial<SystemPreferences>>(DATA_KEYS.preferences, {}),
  }));

  // Persist changes automatically
  useEffect(() => {
    if (authUser) {
      writeData(DATA_KEYS.session, authUser);
    } else {
      removeData(DATA_KEYS.session);
    }
  }, [authUser]);

  useEffect(() => {
    writeData(DATA_KEYS.clients, clients);
  }, [clients]);

  useEffect(() => {
    writeData(DATA_KEYS.mechanics, mechanics);
  }, [mechanics]);

  useEffect(() => {
    writeData(DATA_KEYS.parts, parts);
  }, [parts]);

  useEffect(() => {
    writeData(DATA_KEYS.orders, serviceOrders);
  }, [serviceOrders]);

  useEffect(() => {
    writeData(DATA_KEYS.finance, financialEntries);
  }, [financialEntries]);

  useEffect(() => {
    writeData(DATA_KEYS.commission, commissionRate);
  }, [commissionRate]);

  useEffect(() => {
    writeData(DATA_KEYS.cashClosings, cashClosings);
  }, [cashClosings]);

  useEffect(() => {
    writeData(DATA_KEYS.workshop, workshop);
  }, [workshop]);

  useEffect(() => {
    writeData(DATA_KEYS.preferences, preferences);
  }, [preferences]);

  useEffect(() => {
    writeData(DATA_KEYS.servicePresets, servicePresets);
  }, [servicePresets]);

  // Global OS & module creation modals
  const [isNewOSOpen, setIsNewOSOpen] = useState(false);
  const [editingOS, setEditingOS] = useState<ServiceOrder | null>(null);
  const [closingOS, setClosingOS] = useState<ServiceOrder | null>(null);
  const [reopeningOS, setReopeningOS] = useState<ServiceOrder | null>(null);
  const [receiptOS, setReceiptOS] = useState<ServiceOrder | null>(null);
  const [isNewClientOpen, setIsNewClientOpen] = useState(false);
  const [isNewPartOpen, setIsNewPartOpen] = useState(false);
  const [isNewFinanceOpen, setIsNewFinanceOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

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

  // Warn (at most once a minute) if saving to disk/storage starts failing
  useEffect(() => {
    let lastWarning = 0;
    return onDataError(() => {
      if (Date.now() - lastWarning < 60_000) return;
      lastWarning = Date.now();
      pushToast(
        'Não foi possível salvar os dados',
        'Verifique o espaço em disco e faça um backup em Configurações > Dados do sistema.',
        'warning'
      );
    });
  }, []);

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Next sequential OS number (e.g. OS-1008)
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

  const todayAttentionCount = useMemo(
    () => countTodayAttention(buildTodayLists(serviceOrders, financialEntries, parts)),
    [serviceOrders, financialEntries, parts]
  );

  const pendingBillsCount = useMemo(
    () => financialEntries.filter((e) => e.status === 'Pendente').length,
    [financialEntries]
  );

  /* ------------------------------- AUTH GATE --------------------------------- */

  if (!authUser) {
    return (
      <LoginView
        workshop={workshop}
        onLoginSuccess={(user, mustChange) => {
          setAuthUser(user);
          setMustChangePassword(mustChange);
          setActiveModule('hoje');
        }}
      />
    );
  }

  /* -------------------------- SERVICE ORDER HANDLERS ------------------------- */

  const syncVehicleKm = (
    clientId: string,
    vehicleId: string,
    kmEntrada?: number
  ) => {
    if (kmEntrada === undefined || kmEntrada < 0) return;
    setClients((prev) =>
      prev.map((c) =>
        c.id !== clientId
          ? c
          : {
              ...c,
              veiculos: c.veiculos.map((v) =>
                v.id === vehicleId ? { ...v, kmAtual: kmEntrada } : v
              ),
            }
      )
    );
  };

  const handleCreateOS = (newOSData: Omit<ServiceOrder, 'id'>) => {
    const created: ServiceOrder = {
      ...newOSData,
      id: `os-${Date.now()}`,
    };
    setServiceOrders((prev) => [created, ...prev]);
    syncVehicleKm(created.clienteId, created.veiculoId, created.kmEntrada);
    setIsNewOSOpen(false);
    const { totalGeral } = calculateOSBreakdown(created);
    pushToast(
      created.status === 'Orçamento'
        ? `Orçamento ${created.numero} salvo`
        : `${created.numero} aberta com sucesso`,
      `Valor estimado: ${formatBRL(totalGeral)}.`,
      'success'
    );
  };

  const handleUpdateOS = (osId: string, updated: Omit<ServiceOrder, 'id'>) => {
    setServiceOrders((prev) =>
      prev.map((os) => (os.id === osId ? { ...updated, id: osId } : os))
    );
    syncVehicleKm(updated.clienteId, updated.veiculoId, updated.kmEntrada);
    setEditingOS(null);
    const { totalGeral } = calculateOSBreakdown(updated);
    pushToast(
      `${updated.numero} atualizada`,
      `Novo total estimado: ${formatBRL(totalGeral)}.`,
      'info'
    );
  };

  const handleDeleteOS = (osId: string) => {
    const target = serviceOrders.find((os) => os.id === osId);
    if (!target || target.status === 'Fechada') return;
    setServiceOrders((prev) => prev.filter((os) => os.id !== osId));
    if (target.fotos?.length && isDesktopApp()) {
      void deletePhotoFiles(target.fotos.map((f) => f.arquivo));
    }
    pushToast(
      `${target.numero} removida`,
      'Ordem de Serviço excluída da lista.',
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
      target.status === 'Orçamento' && newStatus === 'Aberta'
        ? `${target.numero} aprovada`
        : `${target.numero} atualizada`,
      `Status alterado para "${newStatus}".`,
      target.status === 'Orçamento' && newStatus === 'Aberta'
        ? 'success'
        : 'info'
    );
  };

  const handleConfirmCloseOS = (
    osId: string,
    { desconto, garantiaDias, pagamento }: CloseOSPayload
  ) => {
    const targetOS = serviceOrders.find((os) => os.id === osId);
    if (!targetOS || targetOS.status === 'Fechada') return;
    const hasInstallments = pagamento.parcelas.length > 0;
    // Method shown on lists: the down payment's, or the installments' when there is none
    const paymentMethod =
      pagamento.entrada > 0 || !hasInstallments
        ? pagamento.formaEntrada
        : pagamento.parcelas[0].forma;

    const client = clients.find((c) => c.id === targetOS.clienteId);
    const vehicle = client?.veiculos.find((v) => v.id === targetOS.veiculoId);
    const { totalGeral } = calculateOSBreakdown({
      servicos: targetOS.servicos,
      pecas: targetOS.pecas,
      desconto,
    });
    const today = getTodayISO();

    // 1. Update OS status to Fechada with discount & warranty
    setServiceOrders((prev) =>
      prev.map((os) =>
        os.id === osId
          ? {
              ...os,
              status: 'Fechada',
              dataFechamento: today,
              formaPagamento: paymentMethod,
              pagamento: hasInstallments ? pagamento : undefined,
              desconto: desconto > 0 ? desconto : undefined,
              garantiaDias,
              // Freeze today's cost so this OS's margin doesn't change with later restocks
              pecas: os.pecas.map((p) => ({
                ...p,
                custoUnitario:
                  p.custoUnitario ??
                  parts.find((part) => part.id === p.pecaId)?.precoCusto ??
                  0,
              })),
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

    // 3. Record what was received now + schedule installments as receivables
    const who = `${client?.nome ?? 'Cliente'}${vehicle ? ` (${vehicle.modelo})` : ''}`;
    const stamp = Date.now();
    const newEntries: FinancialEntry[] = [];
    if (pagamento.entrada > 0) {
      newEntries.push({
        id: `fin-${stamp}`,
        data: today,
        status: 'Pago',
        descricao: hasInstallments
          ? `Entrada ${targetOS.numero} — ${who}`
          : `Fechamento ${targetOS.numero} — ${who}`,
        tipo: 'Entrada',
        categoria: 'Ordem de Serviço',
        formaPagamento: pagamento.formaEntrada,
        valor: pagamento.entrada,
        osNumero: targetOS.numero,
      });
    }
    pagamento.parcelas.forEach((p) => {
      newEntries.push({
        id: `fin-${stamp}-p${p.numero}`,
        data: today,
        dataVencimento: p.vencimento,
        status: 'Pendente',
        descricao: `Parcela ${p.numero}/${pagamento.parcelas.length} ${targetOS.numero} — ${who}`,
        tipo: 'Entrada',
        categoria: 'Ordem de Serviço',
        formaPagamento: p.forma,
        valor: p.valor,
        osNumero: targetOS.numero,
      });
    });
    setFinancialEntries((prev) => [...newEntries, ...prev]);

    setClosingOS(null);

    const totalPartsQty = targetOS.pecas.reduce(
      (sum, p) => sum + p.quantidade,
      0
    );
    const financeNote = hasInstallments
      ? `${
          pagamento.entrada > 0 ? `Entrada de ${formatBRL(pagamento.entrada)} recebida e ` : ''
        }${pagamento.parcelas.length} parcela(s) em Contas a Receber`
      : `${formatBRL(totalGeral)} lançado no Financeiro`;
    pushToast(
      `${targetOS.numero} fechada (${paymentMethod})`,
      `${financeNote}${
        totalPartsQty > 0
          ? ` e ${totalPartsQty} item(ns) baixado(s) do Estoque.`
          : '.'
      }`,
      'success'
    );
  };

  /**
   * Desfaz o fechamento: a OS volta para "Em Andamento", as peças voltam ao
   * estoque e os lançamentos do fechamento (entrada e parcelas) são removidos.
   */
  const handleReopenOS = (osId: string, motivo: string) => {
    const target = serviceOrders.find((os) => os.id === osId);
    if (!target || target.status !== 'Fechada' || !authUser) return;

    setServiceOrders((prev) =>
      prev.map((os) =>
        os.id !== osId
          ? os
          : {
              ...os,
              status: 'Em Andamento',
              dataFechamento: undefined,
              formaPagamento: undefined,
              pagamento: undefined,
              desconto: undefined,
              garantiaDias: undefined,
              // O custo volta a ser o atual; é congelado de novo no próximo fechamento
              pecas: os.pecas.map((p) => ({ ...p, custoUnitario: undefined })),
              reaberturas: [
                ...(os.reaberturas ?? []),
                { em: new Date().toISOString(), por: authUser.nome, motivo },
              ],
            }
      )
    );

    if (target.pecas.length > 0) {
      setParts((prevParts) =>
        prevParts.map((part) => {
          const used = target.pecas.find((p) => p.pecaId === part.id);
          return used ? { ...part, quantidade: part.quantidade + used.quantidade } : part;
        })
      );
    }

    const removed = financialEntries.filter((e) => isOSClosingEntry(e, target));
    if (removed.length > 0) {
      setFinancialEntries((prev) => prev.filter((e) => !isOSClosingEntry(e, target)));
    }

    setReopeningOS(null);
    const returnedQty = target.pecas.reduce((sum, p) => sum + p.quantidade, 0);
    const reversed = [
      returnedQty > 0 ? `${returnedQty} item(ns) devolvido(s) ao estoque` : '',
      removed.length > 0 ? `${removed.length} lançamento(s) removido(s) do financeiro` : '',
    ].filter(Boolean);
    pushToast(
      `${target.numero} reaberta (Em Andamento)`,
      reversed.length > 0 ? `${reversed.join(' e ')}.` : 'Nada a estornar.',
      'info'
    );
  };

  /* ----------------------------- CLIENT HANDLERS ----------------------------- */

  const handleAddClient = (newClientData: Omit<Client, 'id'>): Client => {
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
    return created;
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
  ): Vehicle => {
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
    return newVehicle;
  };

  const handleUpdateVehicle = (
    clientId: string,
    vehicleId: string,
    updated: Omit<Vehicle, 'id'>
  ) => {
    setClients((prev) =>
      prev.map((c) =>
        c.id !== clientId
          ? c
          : {
              ...c,
              veiculos: c.veiculos.map((v) =>
                v.id === vehicleId ? { ...updated, id: vehicleId } : v
              ),
            }
      )
    );
    pushToast(
      'Veículo atualizado',
      `${updated.marca} ${updated.modelo} (${updated.placa}) salvo.`,
      'info'
    );
  };

  const handleDeleteVehicle = (clientId: string, vehicleId: string) => {
    setClients((prev) =>
      prev.map((c) =>
        c.id !== clientId
          ? c
          : { ...c, veiculos: c.veiculos.filter((v) => v.id !== vehicleId) }
      )
    );
    pushToast(
      'Veículo removido',
      'Veículo desvinculado do cadastro do cliente.',
      'info'
    );
  };

  /* ---------------------------- MECHANIC HANDLERS ---------------------------- */

  const handleAddMechanic = (data: Omit<Mechanic, 'id'>): Mechanic => {
    const created: Mechanic = {
      ...data,
      id: `mec-${Date.now()}`,
    };
    setMechanics((prev) => [...prev, created]);
    pushToast(
      'Mecânico cadastrado',
      `${created.nome}${created.especialidade ? ` (${created.especialidade})` : ''} adicionado à equipe.`,
      'success'
    );
    return created;
  };

  const handleUpdateMechanic = (id: string, data: Omit<Mechanic, 'id'>) => {
    const previous = mechanics.find((m) => m.id === id);
    setMechanics((prev) =>
      prev.map((m) => (m.id === id ? { ...data, id } : m))
    );
    if (previous && previous.nome !== data.nome) {
      setServiceOrders((prev) =>
        prev.map((os) => ({
          ...os,
          mecanico: os.mecanico === previous.nome ? data.nome : os.mecanico,
          servicos: os.servicos.map((s) =>
            s.mecanico === previous.nome ? { ...s, mecanico: data.nome } : s
          ),
        }))
      );
    }
    pushToast(
      'Mecânico atualizado',
      `Cadastro de ${data.nome} salvo com sucesso.`,
      'info'
    );
  };

  const handleToggleMechanicActive = (id: string) => {
    const target = mechanics.find((m) => m.id === id);
    if (!target) return;
    const nextActive = !target.ativo;
    setMechanics((prev) =>
      prev.map((m) => (m.id === id ? { ...m, ativo: nextActive } : m))
    );
    pushToast(
      nextActive ? 'Mecânico reativado' : 'Mecânico desativado',
      nextActive
        ? `${target.nome} voltou a aparecer na abertura de OS.`
        : `${target.nome} foi ocultado para novas OS; o histórico foi preservado.`,
      'info'
    );
  };

  const handleDeleteMechanic = (id: string) => {
    const target = mechanics.find((m) => m.id === id);
    if (!target) return;
    setMechanics((prev) => prev.filter((m) => m.id !== id));
    pushToast(
      'Mecânico removido',
      `${target.nome} foi excluído do cadastro.`,
      'info'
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

  const handleRestockPart = (payload: RestockPayload) => {
    const target = parts.find((p) => p.id === payload.partId);
    if (!target) return;

    setParts((prev) =>
      prev.map((p) =>
        p.id === payload.partId
          ? {
              ...p,
              quantidade: p.quantidade + payload.quantidadeAdicional,
              precoCusto: payload.custoUnitario,
            }
          : p
      )
    );

    const totalCompra = payload.quantidadeAdicional * payload.custoUnitario;

    if (payload.lancarNoFinanceiro && totalCompra > 0) {
      const expenseEntry: FinancialEntry = {
        id: `fin-${Date.now()}`,
        data: getTodayISO(),
        status: 'Pago',
        descricao: `Reposição de estoque: ${payload.quantidadeAdicional}x ${target.nome} (${payload.fornecedor})`,
        tipo: 'Saida',
        categoria: 'Compra de Peças',
        formaPagamento: payload.formaPagamento,
        valor: totalCompra,
      };
      setFinancialEntries((prev) => [expenseEntry, ...prev]);
    }

    pushToast(
      `Estoque reposto (+${payload.quantidadeAdicional} un.)`,
      payload.lancarNoFinanceiro && totalCompra > 0
        ? `${target.nome} atualizado e saída de ${formatBRL(totalCompra)} lançada no Financeiro.`
        : `${target.nome} agora tem ${target.quantidade + payload.quantidadeAdicional} un. em estoque.`,
      'success'
    );
  };

  const handleDeletePart = (partId: string) => {
    const target = parts.find((p) => p.id === partId);
    if (!target) return;
    setParts((prev) => prev.filter((p) => p.id !== partId));
    pushToast(
      'Item removido do estoque',
      `${target.codigo} — ${target.nome} excluído.`,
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
      created.status === 'Pendente'
        ? 'Conta agendada'
        : `${created.tipo === 'Entrada' ? 'Entrada' : 'Saída'} registrada`,
      `${created.descricao} — ${formatBRL(created.valor)}.`,
      'success'
    );
  };

  const handleSettleFinanceEntry = (entryId: string) => {
    const target = financialEntries.find((e) => e.id === entryId);
    if (!target || target.status === 'Pago') return;
    const today = getTodayISO();
    setFinancialEntries((prev) =>
      prev.map((e) =>
        e.id === entryId ? { ...e, status: 'Pago', data: today } : e
      )
    );
    pushToast(
      target.tipo === 'Entrada'
        ? 'Recebimento confirmado'
        : 'Pagamento confirmado',
      `${target.descricao} (${formatBRL(target.valor)}) baixado no caixa de hoje.`,
      'success'
    );
  };

  const handleDeleteFinanceEntry = (entryId: string) => {
    const target = financialEntries.find((e) => e.id === entryId);
    if (!target) return;
    setFinancialEntries((prev) => prev.filter((e) => e.id !== entryId));
    pushToast(
      'Lançamento excluído',
      `${target.descricao} removido do extrato.`,
      'info'
    );
  };

  const handleSaveCashClosing = (closingData: Omit<CashClosing, 'id'>) => {
    const closing: CashClosing = { ...closingData, id: `cx-${Date.now()}` };
    // One closing per day: a new one replaces the previous record for that date
    setCashClosings((prev) =>
      [closing, ...prev.filter((c) => c.data !== closing.data)].sort((a, b) =>
        b.data.localeCompare(a.data)
      )
    );
    const diff = closing.itens.reduce((s, i) => s + i.contado - i.esperado, 0);
    pushToast(
      `Caixa de ${formatDateBR(closing.data)} fechado`,
      Math.abs(diff) < 0.01
        ? 'Tudo confere com o sistema.'
        : diff > 0
          ? `Sobra de ${formatBRL(diff)} registrada.`
          : `Falta de ${formatBRL(-diff)} registrada.`,
      Math.abs(diff) < 0.01 ? 'success' : 'info'
    );
  };

  const handleResetDemoData = () => {
    setClients(STARTING_DATA.clients);
    if (USE_SAMPLE_DATA) {
      setMechanics(STARTING_DATA.mechanics);
    }
    setParts(STARTING_DATA.parts);
    setServiceOrders(STARTING_DATA.orders);
    setFinancialEntries(STARTING_DATA.finance);
    setCommissionRate(15);
    setCashClosings([]);
    setConfirmResetOpen(false);
    pushToast(
      USE_SAMPLE_DATA ? 'Dados iniciais restaurados' : 'Dados apagados',
      USE_SAMPLE_DATA
        ? 'Todos os módulos voltaram aos registros de exemplo.'
        : 'OS, clientes, estoque, lançamentos e fechamentos de caixa foram apagados.',
      'info'
    );
  };

  /* --------------------------- TOPBAR PRIMARY CTA ---------------------------- */

  const currentNav =
    NAV_ITEMS.find((item) => item.id === activeModule) ?? NAV_ITEMS[0];

  const handlePrimaryAction = () => {
    if (activeModule === 'dashboard' || activeModule === 'ordens' || activeModule === 'hoje') {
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

  const handleOpenSettingsSection = (section: SettingsSectionId) => {
    setSettingsSection(section);
    setActiveModule('configuracoes');
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="theme-original flex flex-col h-full bg-slate-900 text-slate-100">
      {/* Brand Header */}
      <div className="h-16 px-6 flex items-center justify-between border-b border-slate-800 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/brand/gestorauto-icone-branco.png"
            alt=""
            className="w-8 h-8 object-contain shrink-0"
          />
          <div className="min-w-0">
            <div className="text-sm font-bold font-display tracking-tight text-white leading-tight">
              GestorAuto
            </div>
            {workshop.nome && (
              <div className="text-[11px] text-slate-400 truncate">
                {workshop.nome}
              </div>
            )}
          </div>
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
            item.id === 'hoje'
              ? todayAttentionCount
              : item.id === 'ordens'
              ? openOrdersCount
              : item.id === 'estoque'
                ? lowStockCount
                : item.id === 'financeiro'
                  ? pendingBillsCount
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
                        : item.id === 'hoje'
                          ? 'bg-blue-500/20 text-blue-200'
                        : item.id === 'financeiro'
                          ? 'bg-amber-500/20 text-amber-300'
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

      {/* Logged-in Operator Footer */}
      <div className="px-4 py-3.5 border-t border-slate-800 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-100 truncate">
              {authUser.nome}
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              {authUser.cargo}
            </div>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors shrink-0"
            title="Sair do sistema"
            aria-label="Sair do sistema"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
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
            className="fixed inset-0 bg-slate-950/60"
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
        <header className="no-print sticky top-0 z-20 h-16 bg-surface border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4">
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
                {workshop.nome || 'GestorAuto'}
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

          <div className="shrink-0 flex items-center gap-2">
            <ThemeToggle />
            {currentNav.ctaLabel && (
              <button
                type="button"
                onClick={handlePrimaryAction}
                className="px-4 py-2 text-xs sm:text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4 shrink-0" />
                {currentNav.ctaLabel}
              </button>
            )}
          </div>
        </header>

        {/* Active Module Viewport */}
        <main className="no-print flex-1 p-4 sm:p-8 max-w-[1440px] w-full mx-auto">
          {activeModule === 'hoje' && (
            <TodayView
              userName={authUser.nome}
              serviceOrders={serviceOrders}
              clients={clients}
              parts={parts}
              financialEntries={financialEntries}
              onEditOS={(os) => (os.status === 'Fechada' ? setReceiptOS(os) : setEditingOS(os))}
              onApproveBudget={(osId) => handleChangeOSStatus(osId, 'Aberta')}
              onRequestCloseOS={(os) => setClosingOS(os)}
              onSettleEntry={handleSettleFinanceEntry}
              onNavigate={setActiveModule}
            />
          )}

          {activeModule === 'dashboard' && (
            <DashboardView
              openingBalance={preferences.saldoInicialCaixa}
              serviceOrders={serviceOrders}
              clients={clients}
              mechanics={mechanics}
              parts={parts}
              financialEntries={financialEntries}
              historicalCashflow={HISTORICAL_CASHFLOW}
              commissionRate={commissionRate}
              onChangeCommissionRate={setCommissionRate}
              onNavigate={setActiveModule}
              onManageMechanics={() => handleOpenSettingsSection('mecanicos')}
              onOpenReceipt={(os) => setReceiptOS(os)}
              onRequestCloseOS={(os) => setClosingOS(os)}
            />
          )}

          {activeModule === 'ordens' && (
            <ServiceOrdersView
              serviceOrders={serviceOrders}
              clients={clients}
              mechanics={mechanics}
              parts={parts}
              workshop={workshop}
              onOpenNewOS={() => setIsNewOSOpen(true)}
              onEditOS={(os) => setEditingOS(os)}
              onDeleteOS={handleDeleteOS}
              onChangeStatus={handleChangeOSStatus}
              onRequestCloseOS={(os) => setClosingOS(os)}
              onOpenReceipt={(os) => setReceiptOS(os)}
              onRequestReopenOS={
                authUser.cargo === 'Administrador' ? (os) => setReopeningOS(os) : undefined
              }
              onCopiedWhatsApp={(osNumber, isBudget) =>
                pushToast(
                  isBudget
                    ? `Orçamento ${osNumber} copiado`
                    : `Resumo da ${osNumber} copiado`,
                  'Pronto para colar e enviar no WhatsApp do cliente.',
                  'success'
                )
              }
            />
          )}

          {activeModule === 'clientes' && (
            <ClientsView
              clients={clients}
              serviceOrders={serviceOrders}
              onAddClient={handleAddClient}
              onUpdateClient={handleUpdateClient}
              onAddVehicle={handleAddVehicle}
              onUpdateVehicle={handleUpdateVehicle}
              onDeleteVehicle={handleDeleteVehicle}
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
              onRestockPart={handleRestockPart}
              onDeletePart={handleDeletePart}
              externalNewModalOpen={isNewPartOpen}
              onCloseExternalNewModal={() => setIsNewPartOpen(false)}
            />
          )}

          {activeModule === 'financeiro' && (
            <FinanceView
              entries={financialEntries}
              onAddEntry={handleAddFinanceEntry}
              onSettleEntry={handleSettleFinanceEntry}
              onDeleteEntry={handleDeleteFinanceEntry}
              externalNewModalOpen={isNewFinanceOpen}
              onCloseExternalNewModal={() => setIsNewFinanceOpen(false)}
              cashClosings={cashClosings}
              onSaveCashClosing={handleSaveCashClosing}
              currentUserName={authUser?.nome ?? 'Usuário'}
              openingBalance={preferences.saldoInicialCaixa}
              workshopName={workshop.nome}
            />
          )}

          {activeModule === 'configuracoes' && (
            <SettingsView
              workshop={workshop}
              onSaveWorkshop={(profile) => {
                setWorkshop(profile);
                pushToast(
                  'Dados da oficina salvos',
                  'Recibos e mensagens já saem com as novas informações.',
                  'success'
                );
              }}
              mechanics={mechanics}
              serviceOrders={serviceOrders}
              onAddMechanic={handleAddMechanic}
              onUpdateMechanic={handleUpdateMechanic}
              onToggleMechanicActive={handleToggleMechanicActive}
              onDeleteMechanic={handleDeleteMechanic}
              servicePresets={servicePresets}
              onChangeServicePresets={(next) => {
                setServicePresets(next);
                pushToast('Serviços rápidos salvos', 'Os botões da OS já foram atualizados.', 'success');
              }}
              parts={parts}
              commissionRate={commissionRate}
              onChangeCommissionRate={setCommissionRate}
              preferences={preferences}
              onChangePreferences={setPreferences}
              onRequestResetDemo={() => setConfirmResetOpen(true)}
              currentUser={authUser}
              onCurrentUserUpdated={setAuthUser}
              initialSection={settingsSection}
            />
          )}
        </main>
      </div>

      {/* Global OS Modals */}
      {(isNewOSOpen || editingOS) && (
        <NewOSModal
          clients={clients}
          mechanics={mechanics}
          parts={parts}
          serviceOrders={serviceOrders}
          servicePresets={servicePresets}
          nextNumber={nextOSNumber}
          initialOS={editingOS ?? undefined}
          onClose={() => {
            setIsNewOSOpen(false);
            setEditingOS(null);
          }}
          onCreate={handleCreateOS}
          onUpdate={handleUpdateOS}
          onQuickCreateClient={handleAddClient}
          onQuickAddVehicle={handleAddVehicle}
          onQuickAddMechanic={handleAddMechanic}
        />
      )}

      {closingOS && (
        <CloseOSModal
          os={closingOS}
          client={clients.find((c) => c.id === closingOS.clienteId)}
          parts={parts}
          defaultWarrantyDays={preferences.garantiaPadraoDias}
          onClose={() => setClosingOS(null)}
          onConfirm={handleConfirmCloseOS}
        />
      )}

      {reopeningOS && (
        <ReopenOSModal
          os={reopeningOS}
          entries={financialEntries}
          parts={parts}
          cashClosings={cashClosings}
          onCancel={() => setReopeningOS(null)}
          onConfirm={(motivo) => handleReopenOS(reopeningOS.id, motivo)}
        />
      )}

      {receiptOS && (
        <ReceiptModal
          os={receiptOS}
          client={clients.find((c) => c.id === receiptOS.clienteId)}
          workshop={workshop}
          onEditWorkshop={() => {
            setReceiptOS(null);
            handleOpenSettingsSection('oficina');
          }}
          onClose={() => setReceiptOS(null)}
          onCopiedWhatsApp={(osNumber) =>
            pushToast(
              `Resumo da ${osNumber} copiado`,
              'Pronto para colar e enviar no WhatsApp do cliente.',
              'success'
            )
          }
        />
      )}

      {confirmResetOpen && (
        <ConfirmDialog
          title={USE_SAMPLE_DATA ? 'Restaurar dados iniciais?' : 'Apagar todos os dados?'}
          description={
            USE_SAMPLE_DATA
              ? 'Isso substituirá as OS, clientes, itens de estoque e lançamentos salvos neste navegador pelos registros de exemplo iniciais.'
              : 'Isso apaga todas as OS, clientes, itens de estoque, lançamentos e fechamentos de caixa. Os dados da oficina, usuários e configurações são mantidos. Não dá para desfazer: faça um backup antes.'
          }
          confirmLabel={USE_SAMPLE_DATA ? 'Restaurar Dados' : 'Apagar Tudo'}
          onCancel={() => setConfirmResetOpen(false)}
          onConfirm={handleResetDemoData}
        />
      )}

      {mustChangePassword && (
        <ChangePasswordModal
          userId={authUser.id}
          forced
          onDone={() => {
            setMustChangePassword(false);
            pushToast('Senha criada', 'Use a nova senha nos próximos acessos.', 'success');
          }}
          onSignOut={handleSignOut}
        />
      )}

      {isDesktopApp() && <UpdateNotice />}

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="theme-original no-print fixed bottom-5 right-5 z-[70] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2.5rem)]"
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
