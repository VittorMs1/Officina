import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Clock,
  Edit3,
  FileCheck2,
  FileText,
  Kanban,
  List,
  MessageCircle,
  Plus,
  RotateCcw,
  Search,
  ThumbsUp,
  Trash2,
  User,
  Wrench,
} from 'lucide-react';
import {
  Client,
  Mechanic,
  OSStatus,
  Part,
  ServiceOrder,
  WorkshopProfile,
} from '../types';
import { OSPhotoGallery } from './OSPhotos';
import {
  buildWhatsAppOSMessage,
  calculateOSBreakdown,
  calculateOSMargin,
  copyTextToClipboard,
  formatBRL,
  formatDateBR,
  formatNumberBR,
  formatPercentBR,
  getOSMechanics,
  getServiceMechanic,
  getTodayISO,
} from '../utils/format';
import { OSStatusBadge } from './StatusBadge';
import { ConfirmDialog } from './ConfirmDialog';

interface ServiceOrdersViewProps {
  serviceOrders: ServiceOrder[];
  clients: Client[];
  mechanics: Mechanic[];
  /** Used to compute each OS's profit (cost of parts). */
  parts: Part[];
  /** Workshop details added to WhatsApp messages. */
  workshop: WorkshopProfile;
  onOpenNewOS: () => void;
  onEditOS: (os: ServiceOrder) => void;
  onDeleteOS: (osId: string) => void;
  onChangeStatus: (
    osId: string,
    newStatus: Exclude<OSStatus, 'Fechada'>
  ) => void;
  onRequestCloseOS: (os: ServiceOrder) => void;
  onOpenReceipt: (os: ServiceOrder) => void;
  onCopiedWhatsApp: (osNumber: string, isBudget: boolean) => void;
  /** Reabrir OS fechada (só aparece para administradores). */
  onRequestReopenOS?: (os: ServiceOrder) => void;
}

const STATUS_FILTERS: Array<'Todas' | OSStatus> = [
  'Todas',
  'Orçamento',
  'Aberta',
  'Em Andamento',
  'Aguardando Peça',
  'Fechada',
];

const OPEN_STATUS_OPTIONS: Array<Exclude<OSStatus, 'Fechada'>> = [
  'Orçamento',
  'Aberta',
  'Em Andamento',
  'Aguardando Peça',
];

const KANBAN_COLUMNS: Array<{
  status: OSStatus;
  title: string;
  headerBg: string;
}> = [
  { status: 'Orçamento', title: 'Orçamentos', headerBg: 'bg-violet-50/80' },
  { status: 'Aberta', title: 'Abertas', headerBg: 'bg-blue-50/70' },
  {
    status: 'Em Andamento',
    title: 'Em Andamento',
    headerBg: 'bg-amber-50/70',
  },
  {
    status: 'Aguardando Peça',
    title: 'Aguardando Peça',
    headerBg: 'bg-indigo-50/70',
  },
  { status: 'Fechada', title: 'Fechadas', headerBg: 'bg-emerald-50/70' },
];

export function ServiceOrdersView({
  serviceOrders,
  clients,
  mechanics,
  parts,
  workshop,
  onOpenNewOS,
  onEditOS,
  onDeleteOS,
  onChangeStatus,
  onRequestCloseOS,
  onOpenReceipt,
  onCopiedWhatsApp,
  onRequestReopenOS,
}: ServiceOrdersViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Todas' | OSStatus>('Todas');
  const [mechanicFilter, setMechanicFilter] = useState<string>('Todos');
  const [viewMode, setViewMode] = useState<'lista' | 'quadro'>('lista');
  const [expandedOSIds, setExpandedOSIds] = useState<Record<string, boolean>>(
    {}
  );
  const [deletingOS, setDeletingOS] = useState<ServiceOrder | null>(null);

  const todayISO = getTodayISO();

  const getClientAndVehicle = (os: ServiceOrder) => {
    const client = clients.find((c) => c.id === os.clienteId);
    const vehicle = client?.veiculos.find((v) => v.id === os.veiculoId);
    return { client, vehicle };
  };

  const getDeliveryState = (
    os: ServiceOrder
  ): 'atrasada' | 'hoje' | 'no-prazo' | null => {
    if (os.status === 'Fechada' || !os.dataPrevisaoEntrega) return null;
    if (os.dataPrevisaoEntrega < todayISO) return 'atrasada';
    if (os.dataPrevisaoEntrega === todayISO) return 'hoje';
    return 'no-prazo';
  };

  const handleQuickWhatsApp = async (os: ServiceOrder) => {
    const { client } = getClientAndVehicle(os);
    const message = buildWhatsAppOSMessage(os, client, workshop);
    await copyTextToClipboard(message);
    onCopiedWhatsApp(os.numero, os.status === 'Orçamento');
  };

  const toggleExpand = (osId: string) => {
    setExpandedOSIds((prev) => ({ ...prev, [osId]: !prev[osId] }));
  };

  // Summary metrics across all OS
  const metrics = useMemo(() => {
    const openList = serviceOrders.filter((os) => os.status !== 'Fechada');
    const budgetList = serviceOrders.filter((os) => os.status === 'Orçamento');
    const inProgressCount = serviceOrders.filter(
      (os) => os.status === 'Em Andamento'
    ).length;
    const waitingPartsCount = serviceOrders.filter(
      (os) => os.status === 'Aguardando Peça'
    ).length;
    const overdueCount = openList.filter(
      (os) => os.dataPrevisaoEntrega && os.dataPrevisaoEntrega < todayISO
    ).length;
    const closedList = serviceOrders.filter((os) => os.status === 'Fechada');

    const totalOpenValue = openList.reduce(
      (sum, os) => sum + calculateOSBreakdown(os).totalGeral,
      0
    );
    const totalBudgetValue = budgetList.reduce(
      (sum, os) => sum + calculateOSBreakdown(os).totalGeral,
      0
    );
    const totalClosedValue = closedList.reduce(
      (sum, os) => sum + calculateOSBreakdown(os).totalGeral,
      0
    );

    return {
      openCount: openList.length,
      budgetCount: budgetList.length,
      inProgressCount,
      waitingPartsCount,
      overdueCount,
      closedCount: closedList.length,
      totalOpenValue,
      totalBudgetValue,
      totalClosedValue,
    };
  }, [serviceOrders, todayISO]);

  const availableMechanics = useMemo(
    () =>
      Array.from(
        new Set([
          ...mechanics.map((m) => m.nome),
          ...serviceOrders.flatMap((os) => getOSMechanics(os)),
        ])
      ),
    [mechanics, serviceOrders]
  );

  const filteredOrders = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return serviceOrders.filter((os) => {
      if (
        viewMode === 'lista' &&
        statusFilter !== 'Todas' &&
        os.status !== statusFilter
      ) {
        return false;
      }
      const osMechanics = getOSMechanics(os);
      if (mechanicFilter !== 'Todos' && !osMechanics.includes(mechanicFilter)) {
        return false;
      }
      if (!query) return true;
      const { client, vehicle } = getClientAndVehicle(os);
      return (
        os.numero.toLowerCase().includes(query) ||
        os.descricaoProblema.toLowerCase().includes(query) ||
        osMechanics.some((m) => m.toLowerCase().includes(query)) ||
        (client?.nome.toLowerCase().includes(query) ?? false) ||
        (vehicle?.placa.toLowerCase().includes(query) ?? false) ||
        (vehicle?.modelo.toLowerCase().includes(query) ?? false)
      );
    });
  }, [serviceOrders, clients, searchTerm, statusFilter, mechanicFilter, viewMode]);

  const countByStatus = (status: 'Todas' | OSStatus) =>
    status === 'Todas'
      ? serviceOrders.length
      : serviceOrders.filter((o) => o.status === status).length;

  return (
    <div className="space-y-5">
      {/* 4 Operational KPI Cards (interactive quick filters) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => {
            setViewMode('lista');
            setStatusFilter('Todas');
          }}
          className={`text-left bg-surface border rounded-xl p-4 transition-colors ${
            statusFilter === 'Todas' && viewMode === 'lista'
              ? 'border-blue-400 ring-1 ring-blue-100'
              : 'border-slate-200 hover:border-blue-300'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-600">
              No Pátio (Em Aberto)
            </span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <Wrench className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-display text-slate-900 tabular-nums">
              {metrics.openCount}
            </span>
            <span className="text-xs font-mono font-semibold text-blue-700 tabular-nums">
              {formatBRL(metrics.totalOpenValue)}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1.5">
            {metrics.overdueCount > 0 ? (
              <span className="text-red-600 font-medium inline-flex items-center gap-1">
                <AlertTriangle className="w-3 h-3" />
                {metrics.overdueCount} com entrega atrasada
              </span>
            ) : (
              'Todas dentro do prazo previsto'
            )}
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setViewMode('lista');
            setStatusFilter('Orçamento');
          }}
          className={`text-left bg-surface border rounded-xl p-4 transition-colors ${
            statusFilter === 'Orçamento' && viewMode === 'lista'
              ? 'border-violet-400 ring-1 ring-violet-100'
              : 'border-slate-200 hover:border-violet-300'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-600">
              Orçamentos
            </span>
            <div className="w-8 h-8 rounded-lg bg-violet-50 text-violet-600 flex items-center justify-center">
              <FileCheck2 className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-display text-slate-900 tabular-nums">
              {metrics.budgetCount}
            </span>
            <span className="text-xs font-mono font-semibold text-violet-700 tabular-nums">
              {formatBRL(metrics.totalBudgetValue)}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            Aguardando aprovação do cliente
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setViewMode('lista');
            setStatusFilter('Em Andamento');
          }}
          className={`text-left bg-surface border rounded-xl p-4 transition-colors ${
            statusFilter === 'Em Andamento' && viewMode === 'lista'
              ? 'border-amber-400 ring-1 ring-amber-100'
              : 'border-slate-200 hover:border-amber-300'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-600">
              Em Andamento
            </span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold font-display text-slate-900 tabular-nums">
            {metrics.inProgressCount}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {metrics.waitingPartsCount > 0
              ? `+ ${metrics.waitingPartsCount} aguardando peça`
              : 'Veículos em execução no elevador'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setViewMode('lista');
            setStatusFilter('Fechada');
          }}
          className={`text-left bg-surface border rounded-xl p-4 transition-colors ${
            statusFilter === 'Fechada' && viewMode === 'lista'
              ? 'border-emerald-400 ring-1 ring-emerald-100'
              : 'border-slate-200 hover:border-emerald-300'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-600">
              Faturado (OS Fechadas)
            </span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-display text-slate-900 tabular-nums">
              {metrics.closedCount}
            </span>
            <span className="text-xs font-mono font-semibold text-emerald-700 tabular-nums">
              {formatBRL(metrics.totalClosedValue)}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            Finalizadas e lançadas no caixa
          </p>
        </button>
      </div>

      {/* Unified Search, Mechanic Filter, Status Filter & View Switcher */}
      <div className="bg-surface border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row gap-3 flex-1">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar por nº da OS, cliente, placa ou serviço..."
                className="w-full pl-10 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-surface focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
              />
            </div>

            <div className="relative sm:w-52">
              <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                aria-label="Filtrar por mecânico"
                value={mechanicFilter}
                onChange={(e) => setMechanicFilter(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-surface focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                <option value="Todos">Todos os mecânicos</option>
                {availableMechanics.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Lista / Quadro View Switch */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start md:self-auto shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('lista')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                viewMode === 'lista'
                  ? 'bg-surface text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              Lista
            </button>
            <button
              type="button"
              onClick={() => setViewMode('quadro')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                viewMode === 'quadro'
                  ? 'bg-surface text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Kanban className="w-3.5 h-3.5" />
              Quadro
            </button>
          </div>
        </div>

        {/* Status Filter Tabs (Lista view) */}
        {viewMode === 'lista' && (
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
            {STATUS_FILTERS.map((status) => {
              const active = statusFilter === status;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-surface text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {status}{' '}
                  <span className="ml-1 font-mono tabular-nums text-[11px] text-slate-400">
                    {countByStatus(status)}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* LISTA VIEW */}
      {viewMode === 'lista' ? (
        <div className="bg-surface border border-slate-200 rounded-xl overflow-hidden">
          {filteredOrders.length === 0 ? (
            <div className="p-12 text-center">
              <ClipboardList className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <h3 className="text-sm font-semibold text-slate-900">
                Nenhuma Ordem de Serviço encontrada
              </h3>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                Ajuste os filtros aplicados ou abra uma nova Ordem de Serviço.
              </p>
              <button
                type="button"
                onClick={onOpenNewOS}
                className="mt-4 px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Nova OS
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-3.5 px-5">OS / Prazo</th>
                    <th className="py-3.5 px-3">Cliente e Veículo</th>
                    <th className="py-3.5 px-3">Serviço / Itens</th>
                    <th className="py-3.5 px-3">Status</th>
                    <th className="py-3.5 px-3 text-right">Total</th>
                    <th className="py-3.5 px-5 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredOrders.map((os) => {
                    const { client, vehicle } = getClientAndVehicle(os);
                    const { totalServicos, totalPecas, desconto, totalGeral } =
                      calculateOSBreakdown(os);
                    const isClosed = os.status === 'Fechada';
                    const isBudget = os.status === 'Orçamento';
                    const margin = calculateOSMargin(os, parts);
                    const isExpanded = Boolean(expandedOSIds[os.id]);
                    const deliveryState = getDeliveryState(os);
                    const osMechanics = getOSMechanics(os);

                    return (
                      <React.Fragment key={os.id}>
                        <tr
                          className={`transition-colors align-middle ${
                            deliveryState === 'atrasada'
                              ? 'bg-red-50/30 hover:bg-red-50/60'
                              : 'hover:bg-slate-50/80'
                          }`}
                        >
                          <td className="py-3.5 px-5 whitespace-nowrap">
                            <div className="font-mono font-semibold text-slate-900 tabular-nums">
                              {os.numero}
                            </div>
                            <div className="text-xs text-slate-500 mt-0.5">
                              <span className="font-mono tabular-nums">
                                {formatDateBR(os.dataAbertura)}
                              </span>{' '}
                              ·{' '}
                              <span
                                title={
                                  osMechanics.length > 1
                                    ? `Mecânicos: ${osMechanics.join(', ')}`
                                    : os.mecanico
                                }
                              >
                                {osMechanics[0]?.split(' ')[0] ??
                                  os.mecanico.split(' ')[0]}
                                {osMechanics.length > 1 && (
                                  <span className="ml-1 text-[11px] font-semibold text-blue-700">
                                    +{osMechanics.length - 1}
                                  </span>
                                )}
                              </span>
                            </div>
                            {deliveryState === 'atrasada' && (
                              <div className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-red-700 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded">
                                <AlertTriangle className="w-3 h-3" />
                                Atrasada ({formatDateBR(os.dataPrevisaoEntrega!).slice(0, 5)})
                              </div>
                            )}
                            {deliveryState === 'hoje' && (
                              <div className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                                <Calendar className="w-3 h-3" />
                                Entrega Hoje
                              </div>
                            )}
                            {deliveryState === 'no-prazo' && (
                              <div className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums inline-flex items-center gap-1">
                                <Calendar className="w-3 h-3 text-slate-400" />
                                Prev.: {formatDateBR(os.dataPrevisaoEntrega!).slice(0, 5)}
                              </div>
                            )}
                          </td>

                          <td className="py-3.5 px-3 min-w-[200px]">
                            <div className="font-medium text-slate-900">
                              {client?.nome ?? '—'}
                            </div>
                            <div className="text-xs text-slate-500 mt-1 flex items-center flex-wrap gap-1.5">
                              <span>
                                {vehicle
                                  ? `${vehicle.marca} ${vehicle.modelo} (${vehicle.ano})`
                                  : '—'}
                              </span>
                              {vehicle && (
                                <span className="font-mono text-[11px] font-semibold text-slate-700 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded">
                                  {vehicle.placa}
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="py-3.5 px-3 max-w-xs">
                            <p className="text-slate-700 text-xs line-clamp-2">
                              {os.descricaoProblema}
                            </p>
                            <button
                              type="button"
                              onClick={() => toggleExpand(os.id)}
                              className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:text-blue-700"
                            >
                              {os.servicos.length} serviço(s) ·{' '}
                              {os.pecas.length} peça(s)
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </td>

                          <td className="py-3.5 px-3 whitespace-nowrap">
                            {isClosed ? (
                              <div>
                                <OSStatusBadge status="Fechada" />
                                <div className="text-[11px] text-slate-500 mt-1">
                                  {os.formaPagamento}
                                  {os.pagamento && os.pagamento.parcelas.length > 0 &&
                                    ` + ${os.pagamento.parcelas.length}x`}{' '}
                                  ·{' '}
                                  <span className="font-mono tabular-nums">
                                    {formatDateBR(os.dataFechamento ?? '')}
                                  </span>
                                </div>
                              </div>
                            ) : (
                              <div className="flex flex-col gap-1.5 items-start">
                                <OSStatusBadge status={os.status} />
                                <select
                                  aria-label={`Alterar status da ${os.numero}`}
                                  value={os.status}
                                  onChange={(e) =>
                                    onChangeStatus(
                                      os.id,
                                      e.target.value as Exclude<
                                        OSStatus,
                                        'Fechada'
                                      >
                                    )
                                  }
                                  className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded px-1.5 py-0.5 focus:outline-none focus:border-blue-600 cursor-pointer"
                                >
                                  {OPEN_STATUS_OPTIONS.map((opt) => (
                                    <option key={opt} value={opt}>
                                      Mover: {opt}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}
                          </td>

                          <td className="py-3.5 px-3 text-right whitespace-nowrap">
                            <div className="font-mono font-semibold text-slate-900 tabular-nums">
                              {formatBRL(totalGeral)}
                            </div>
                            <div className="text-[11px] font-mono text-slate-500 tabular-nums mt-0.5">
                              M.O {formatBRL(totalServicos)} · Peças{' '}
                              {formatBRL(totalPecas)}
                            </div>
                            {desconto > 0 && (
                              <div className="text-[11px] font-mono text-red-600 tabular-nums">
                                Desc.: -{formatBRL(desconto)}
                              </div>
                            )}
                            <div
                              className={`text-[11px] font-mono font-semibold tabular-nums mt-0.5 ${
                                margin.lucro < 0
                                  ? 'text-red-600'
                                  : margin.margem < 15
                                    ? 'text-amber-700'
                                    : 'text-emerald-700'
                              }`}
                              title={
                                isClosed && !margin.custoEstimado
                                  ? `Custo das peças no fechamento: ${formatBRL(margin.custoPecas)}`
                                  : `Estimado com o custo atual das peças: ${formatBRL(margin.custoPecas)}`
                              }
                            >
                              {isClosed ? 'Lucro' : 'Lucro prev.'}{' '}
                              {formatBRL(margin.lucro)} ·{' '}
                              {formatPercentBR(margin.margem, 0)}
                            </div>
                          </td>

                          <td className="py-3.5 px-5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleQuickWhatsApp(os)}
                                className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                                title={
                                  isBudget
                                    ? 'Copiar orçamento para enviar no WhatsApp'
                                    : 'Copiar resumo para WhatsApp'
                                }
                                aria-label={`Copiar ${os.numero} para WhatsApp`}
                              >
                                <MessageCircle className="w-4 h-4" />
                              </button>

                              {!isClosed && (
                                <button
                                  type="button"
                                  onClick={() => onEditOS(os)}
                                  className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                  title="Editar OS"
                                  aria-label={`Editar ${os.numero}`}
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => onOpenReceipt(os)}
                                className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-surface border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                              >
                                <FileText className="w-3.5 h-3.5" />
                                Recibo
                              </button>

                              {isClosed && onRequestReopenOS && (
                                <button
                                  type="button"
                                  onClick={() => onRequestReopenOS(os)}
                                  className="p-1.5 text-slate-400 hover:text-amber-700 hover:bg-amber-50 rounded-lg transition-colors"
                                  title="Reabrir OS (desfaz o fechamento)"
                                  aria-label={`Reabrir ${os.numero}`}
                                >
                                  <RotateCcw className="w-4 h-4" />
                                </button>
                              )}

                              {isBudget && (
                                <button
                                  type="button"
                                  onClick={() => onChangeStatus(os.id, 'Aberta')}
                                  className="px-3 py-1.5 text-xs font-medium text-white bg-violet-600 rounded-lg hover:bg-violet-700 transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                                >
                                  <ThumbsUp className="w-3.5 h-3.5" />
                                  Aprovar
                                </button>
                              )}

                              {!isClosed && !isBudget && (
                                <button
                                  type="button"
                                  onClick={() => onRequestCloseOS(os)}
                                  className="px-3 py-1.5 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Fechar OS
                                </button>
                              )}

                              {!isClosed && (
                                <button
                                  type="button"
                                  onClick={() => setDeletingOS(os)}
                                  className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                  title="Cancelar/Excluir OS"
                                  aria-label={`Excluir ${os.numero}`}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>

                        {/* Expandable inline breakdown row */}
                        {isExpanded && (
                          <tr className="bg-slate-50/70">
                            <td colSpan={6} className="px-6 py-4 space-y-4">
                              {(os.kmEntrada !== undefined ||
                                os.nivelCombustivel ||
                                os.observacoesEntrada) && (
                                <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-600 pb-3 border-b border-slate-200/80">
                                  <span className="font-semibold text-slate-800">
                                    Checklist de Entrada:
                                  </span>
                                  {os.kmEntrada !== undefined && (
                                    <span className="font-mono tabular-nums">
                                      KM: {formatNumberBR(os.kmEntrada)} km
                                    </span>
                                  )}
                                  {os.nivelCombustivel && (
                                    <span>
                                      Combustível:{' '}
                                      <strong className="text-slate-800">
                                        {os.nivelCombustivel}
                                      </strong>
                                    </span>
                                  )}
                                  {os.observacoesEntrada && (
                                    <span>Obs.: {os.observacoesEntrada}</span>
                                  )}
                                </div>
                              )}

                              {os.reaberturas && os.reaberturas.length > 0 && (
                                <div className="pb-3 border-b border-slate-200/80 text-xs text-amber-800 space-y-0.5">
                                  {os.reaberturas.map((r) => (
                                    <p key={r.em} className="flex items-start gap-1.5">
                                      <RotateCcw className="w-3.5 h-3.5 shrink-0 mt-px" />
                                      <span>
                                        Reaberta em{' '}
                                        <span className="font-mono">
                                          {new Date(r.em).toLocaleString('pt-BR', {
                                            dateStyle: 'short',
                                            timeStyle: 'short',
                                          })}
                                        </span>{' '}
                                        por {r.por}: {r.motivo}
                                      </span>
                                    </p>
                                  ))}
                                </div>
                              )}

                              {os.fotos && os.fotos.length > 0 && (
                                <div className="pb-3 border-b border-slate-200/80">
                                  <OSPhotoGallery fotos={os.fotos} />
                                </div>
                              )}

                              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
                                <div>
                                  <h4 className="font-semibold text-slate-700 mb-2">
                                    Serviços (Mão de Obra)
                                  </h4>
                                  <div className="space-y-1.5">
                                    {os.servicos.map((s) => {
                                      const execMechanic = getServiceMechanic(
                                        s,
                                        os.mecanico
                                      );
                                      return (
                                        <div
                                          key={s.id}
                                          className="flex items-start justify-between gap-4 text-slate-600"
                                        >
                                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                                            <span>{s.descricao}</span>
                                            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 bg-surface border border-slate-200 px-1.5 py-0.5 rounded">
                                              <User className="w-3 h-3 text-slate-400" />
                                              {execMechanic}
                                            </span>
                                          </div>
                                          <span className="font-mono tabular-nums text-slate-900 shrink-0">
                                            {formatBRL(s.valor)}
                                          </span>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>

                                <div>
                                  <h4 className="font-semibold text-slate-700 mb-2">
                                    Peças e Insumos
                                  </h4>
                                  {os.pecas.length === 0 ? (
                                    <p className="text-slate-400">
                                      Nenhuma peça vinculada a esta OS.
                                    </p>
                                  ) : (
                                    <div className="space-y-1.5">
                                      {os.pecas.map((p) => (
                                        <div
                                          key={p.pecaId}
                                          className="flex justify-between gap-4 text-slate-600"
                                        >
                                          <span>
                                            <strong className="font-mono text-slate-800">
                                              {p.quantidade}x
                                            </strong>{' '}
                                            {p.nome}
                                          </span>
                                          <span className="font-mono tabular-nums text-slate-900 shrink-0">
                                            {formatBRL(
                                              p.quantidade * p.valorUnitario
                                            )}
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        /* QUADRO (KANBAN) VIEW — 5 Stages */
        <div className="overflow-x-auto pb-2">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4 items-start min-w-[1040px] xl:min-w-0">
            {KANBAN_COLUMNS.map((col) => {
              const colOrders = filteredOrders.filter(
                (os) => os.status === col.status
              );
              const colTotal = colOrders.reduce(
                (sum, os) => sum + calculateOSBreakdown(os).totalGeral,
                0
              );

              return (
                <div
                  key={col.status}
                  className="bg-slate-100/70 border border-slate-200 rounded-xl overflow-hidden flex flex-col"
                >
                  <div
                    className={`px-3.5 py-3 border-b border-slate-200 flex items-center justify-between gap-2 ${col.headerBg}`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-xs font-semibold text-slate-900 truncate">
                        {col.title}
                      </span>
                      <span className="text-[11px] font-mono font-semibold text-slate-600 bg-surface/80 border border-slate-200 px-1.5 py-0.5 rounded tabular-nums shrink-0">
                        {colOrders.length}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono font-semibold text-slate-600 tabular-nums shrink-0">
                      {formatBRL(colTotal)}
                    </span>
                  </div>

                  <div className="p-2.5 space-y-2.5">
                    {colOrders.length === 0 ? (
                      <div className="py-8 text-center text-xs text-slate-400">
                        Nenhuma OS neste estágio
                      </div>
                    ) : (
                      colOrders.map((os) => {
                        const { client, vehicle } = getClientAndVehicle(os);
                        const { totalGeral } = calculateOSBreakdown(os);
                        const isClosed = os.status === 'Fechada';
                        const isBudget = os.status === 'Orçamento';
                        const deliveryState = getDeliveryState(os);
                        const osMechanics = getOSMechanics(os);

                        return (
                          <div
                            key={os.id}
                            className={`bg-surface border rounded-lg p-3 space-y-2.5 ${
                              deliveryState === 'atrasada'
                                ? 'border-red-300'
                                : 'border-slate-200'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <span className="font-mono text-xs font-bold text-slate-900 tabular-nums">
                                  {os.numero}
                                </span>
                                <span className="text-[11px] text-slate-400 font-mono tabular-nums ml-1.5">
                                  {formatDateBR(os.dataAbertura).slice(0, 5)}
                                </span>
                              </div>
                              {vehicle && (
                                <span className="font-mono text-[10px] font-semibold text-slate-700 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded shrink-0">
                                  {vehicle.placa}
                                </span>
                              )}
                            </div>

                            {deliveryState === 'atrasada' && (
                              <div className="inline-flex items-center gap-1 text-[10px] font-semibold text-red-700 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded">
                                <AlertTriangle className="w-3 h-3" />
                                Atrasada ({formatDateBR(os.dataPrevisaoEntrega!).slice(0, 5)})
                              </div>
                            )}
                            {deliveryState === 'hoje' && (
                              <div className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                                <Calendar className="w-3 h-3" />
                                Entrega Hoje
                              </div>
                            )}

                            <div>
                              <div className="text-sm font-semibold text-slate-900 leading-snug">
                                {vehicle
                                  ? `${vehicle.marca} ${vehicle.modelo}`
                                  : 'Veículo'}
                              </div>
                              <div
                                className="text-xs text-slate-500 mt-0.5 truncate"
                                title={
                                  osMechanics.length > 1
                                    ? `${client?.nome ?? ''} · Mecânicos: ${osMechanics.join(', ')}`
                                    : undefined
                                }
                              >
                                {client?.nome} ·{' '}
                                {osMechanics[0]?.split(' ')[0] ??
                                  os.mecanico.split(' ')[0]}
                                {osMechanics.length > 1 && (
                                  <span className="ml-1 font-semibold text-blue-700">
                                    +{osMechanics.length - 1}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-600 mt-1.5 line-clamp-2">
                                {os.descricaoProblema}
                              </p>
                            </div>

                            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                              <span className="text-[11px] text-slate-500">
                                {os.servicos.length} serv. · {os.pecas.length}{' '}
                                pç
                              </span>
                              <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                                {formatBRL(totalGeral)}
                              </span>
                            </div>

                            {!isClosed ? (
                              <div className="space-y-2 pt-1">
                                <select
                                  aria-label={`Mover status da ${os.numero}`}
                                  value={os.status}
                                  onChange={(e) =>
                                    onChangeStatus(
                                      os.id,
                                      e.target.value as Exclude<
                                        OSStatus,
                                        'Fechada'
                                      >
                                    )
                                  }
                                  className="w-full text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-md px-2 py-1.5 focus:outline-none focus:border-blue-600"
                                >
                                  {OPEN_STATUS_OPTIONS.map((opt) => (
                                    <option key={opt} value={opt}>
                                      Status: {opt}
                                    </option>
                                  ))}
                                </select>

                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleQuickWhatsApp(os)}
                                    className="p-1.5 text-emerald-600 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100 transition-colors"
                                    title="Copiar para WhatsApp"
                                  >
                                    <MessageCircle className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onEditOS(os)}
                                    className="px-2 py-1.5 text-xs font-medium text-slate-700 bg-surface border border-slate-200 rounded-md hover:bg-slate-50 transition-colors"
                                  >
                                    Editar
                                  </button>
                                  {isBudget ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onChangeStatus(os.id, 'Aberta')
                                      }
                                      className="flex-1 py-1.5 text-xs font-medium text-white bg-violet-600 rounded-md hover:bg-violet-700 transition-colors"
                                    >
                                      Aprovar
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => onRequestCloseOS(os)}
                                      className="flex-1 py-1.5 text-xs font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors"
                                    >
                                      Fechar
                                    </button>
                                  )}
                                </div>
                              </div>
                            ) : (
                              <div className="flex items-center justify-between pt-1 gap-2">
                                <span className="text-[11px] text-emerald-700 font-medium truncate">
                                  {os.formaPagamento}
                                </span>
                                <div className="flex items-center gap-1 shrink-0">
                                  {onRequestReopenOS && (
                                    <button
                                      type="button"
                                      onClick={() => onRequestReopenOS(os)}
                                      className="p-1 text-slate-400 hover:text-amber-700 hover:bg-amber-50 rounded-md"
                                      title="Reabrir OS (desfaz o fechamento)"
                                      aria-label={`Reabrir ${os.numero}`}
                                    >
                                      <RotateCcw className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => onOpenReceipt(os)}
                                    className="px-2 py-1 text-xs font-medium text-slate-700 bg-surface border border-slate-200 rounded-md hover:bg-slate-50 inline-flex items-center gap-1 shrink-0"
                                  >
                                    <FileText className="w-3.5 h-3.5" />
                                    Recibo
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Safe Delete Confirm Dialog */}
      {deletingOS && (
        <ConfirmDialog
          title={`Excluir ${deletingOS.numero}?`}
          description={`Tem certeza que deseja cancelar e remover a Ordem de Serviço ${deletingOS.numero}? Como ela ainda não foi fechada, nenhum valor financeiro ou estoque será alterado.`}
          confirmLabel="Excluir OS"
          onCancel={() => setDeletingOS(null)}
          onConfirm={() => {
            onDeleteOS(deletingOS.id);
            setDeletingOS(null);
          }}
        />
      )}
    </div>
  );
}
