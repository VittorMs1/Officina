import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Calendar,
  CheckCircle2,
  ClipboardList,
  DollarSign,
  FileText,
  Package,
  Wrench,
} from 'lucide-react';
import {
  Client,
  FinancialEntry,
  ModuleId,
  MonthlyCashflow,
  Part,
  ServiceOrder,
} from '../types';
import { MECHANICS } from '../data/mockData';
import {
  calculateOSBreakdown,
  formatBRL,
  formatDateBR,
  getTodayISO,
} from '../utils/format';
import { OSStatusBadge, StockLevelBadge } from './StatusBadge';

type DashboardPeriod = 'dia' | 'semana' | 'mes';

interface DashboardViewProps {
  serviceOrders: ServiceOrder[];
  clients: Client[];
  parts: Part[];
  financialEntries: FinancialEntry[];
  historicalCashflow: MonthlyCashflow[];
  commissionRate: number;
  onChangeCommissionRate: (rate: number) => void;
  onNavigate: (module: ModuleId) => void;
  onOpenReceipt: (os: ServiceOrder) => void;
  onRequestCloseOS: (os: ServiceOrder) => void;
}

interface ChartPoint {
  key: string;
  label: string;
  tooltipTitle: string;
  entradas: number;
  saidas: number;
  isCurrent?: boolean;
}

const MONTH_SHORT_PT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

function getDateDaysAgoISO(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getShortDayLabel(daysAgo: number): string {
  if (daysAgo === 0) return 'Hoje';
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const day = String(d.getDate()).padStart(2, '0');
  const mon = String(d.getMonth() + 1).padStart(2, '0');
  return `${day}/${mon}`;
}

export function DashboardView({
  serviceOrders,
  clients,
  parts,
  financialEntries,
  historicalCashflow,
  commissionRate,
  onChangeCommissionRate,
  onNavigate,
  onOpenReceipt,
  onRequestCloseOS,
}: DashboardViewProps) {
  const [period, setPeriod] = useState<DashboardPeriod>('mes');
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const todayISO = getTodayISO();
  const weekStartISO = getDateDaysAgoISO(6);
  const monthStartISO = getDateDaysAgoISO(29);

  // Only realized (settled) entries count in Dashboard cashflow
  const settledEntries = useMemo(
    () => financialEntries.filter((e) => e.status === 'Pago'),
    [financialEntries]
  );

  const openOrders = useMemo(
    () => serviceOrders.filter((os) => os.status !== 'Fechada'),
    [serviceOrders]
  );

  const lowStockParts = useMemo(
    () => parts.filter((p) => p.quantidade <= p.estoqueMinimo),
    [parts]
  );

  const isInSelectedPeriod = (isoDate?: string) => {
    if (!isoDate) return false;
    if (period === 'dia') return isoDate === todayISO;
    if (period === 'semana') return isoDate >= weekStartISO && isoDate <= todayISO;
    return isoDate >= monthStartISO && isoDate <= todayISO;
  };

  const closedOrdersInPeriod = useMemo(
    () =>
      serviceOrders.filter(
        (os) =>
          os.status === 'Fechada' &&
          isInSelectedPeriod(os.dataFechamento ?? os.dataAbertura)
      ),
    [serviceOrders, period, todayISO, weekStartISO, monthStartISO]
  );

  const periodFinancials = useMemo(() => {
    const filtered = settledEntries.filter((e) => isInSelectedPeriod(e.data));
    const entradas = filtered
      .filter((e) => e.tipo === 'Entrada')
      .reduce((sum, e) => sum + e.valor, 0);
    const saidas = filtered
      .filter((e) => e.tipo === 'Saida')
      .reduce((sum, e) => sum + e.valor, 0);
    return { entradas, saidas, saldo: entradas - saidas, count: filtered.length };
  }, [settledEntries, period, todayISO, weekStartISO, monthStartISO]);

  // Mechanic performance & commission report for selected period
  const mechanicPerformance = useMemo(() => {
    const allMechanics = Array.from(
      new Set([...MECHANICS, ...serviceOrders.map((os) => os.mecanico)])
    );

    const rows = allMechanics.map((name) => {
      const closed = closedOrdersInPeriod.filter((os) => os.mecanico === name);
      const open = openOrders.filter((os) => os.mecanico === name);

      const faturamento = closed.reduce(
        (sum, os) => sum + calculateOSBreakdown(os).totalGeral,
        0
      );
      const maoDeObra = closed.reduce(
        (sum, os) => sum + calculateOSBreakdown(os).totalServicos,
        0
      );
      const comissao = (maoDeObra * commissionRate) / 100;

      return {
        name,
        closedCount: closed.length,
        openCount: open.length,
        faturamento,
        maoDeObra,
        comissao,
      };
    });

    rows.sort((a, b) => b.faturamento - a.faturamento || b.openCount - a.openCount);
    const maxRevenue = Math.max(...rows.map((r) => r.faturamento), 1);
    const totalComissoes = rows.reduce((sum, r) => sum + r.comissao, 0);
    return { rows, maxRevenue, totalComissoes };
  }, [closedOrdersInPeriod, openOrders, serviceOrders, commissionRate]);

  // Build chart series dynamically according to Dia | Semana | Mês
  const { chartPoints, chartTitle, chartSubtitle } = useMemo(() => {
    if (period === 'dia') {
      const points: ChartPoint[] = [];
      for (let offset = 6; offset >= 0; offset--) {
        const iso = getDateDaysAgoISO(offset);
        const dayEntries = settledEntries.filter((e) => e.data === iso);
        const entradas = dayEntries
          .filter((e) => e.tipo === 'Entrada')
          .reduce((sum, e) => sum + e.valor, 0);
        const saidas = dayEntries
          .filter((e) => e.tipo === 'Saida')
          .reduce((sum, e) => sum + e.valor, 0);
        points.push({
          key: iso,
          label: getShortDayLabel(offset),
          tooltipTitle:
            offset === 0 ? `Hoje (${formatDateBR(iso)})` : formatDateBR(iso),
          entradas,
          saidas,
          isCurrent: offset === 0,
        });
      }
      return {
        chartPoints: points,
        chartTitle: 'Entradas x Saídas — Visão Diária (Últimos 7 dias)',
        chartSubtitle:
          'Movimentação realizada dia a dia com destaque para o faturamento de Hoje',
      };
    }

    if (period === 'semana') {
      const weekRanges = [
        {
          key: 'sem-3',
          label: 'Sem -3',
          startOffset: 27,
          endOffset: 21,
          baseEnt: 3850,
          baseSai: 2100,
        },
        {
          key: 'sem-2',
          label: 'Sem -2',
          startOffset: 20,
          endOffset: 14,
          baseEnt: 0,
          baseSai: 0,
        },
        {
          key: 'sem-1',
          label: 'Sem -1',
          startOffset: 13,
          endOffset: 7,
          baseEnt: 2940,
          baseSai: 1250,
        },
        {
          key: 'sem-0',
          label: 'Esta Sem.',
          startOffset: 6,
          endOffset: 0,
          baseEnt: 0,
          baseSai: 0,
          isCurrent: true,
        },
      ];

      const points: ChartPoint[] = weekRanges.map((w) => {
        const startISO = getDateDaysAgoISO(w.startOffset);
        const endISO = getDateDaysAgoISO(w.endOffset);
        const bucket = settledEntries.filter(
          (e) => e.data >= startISO && e.data <= endISO
        );
        const liveEnt = bucket
          .filter((e) => e.tipo === 'Entrada')
          .reduce((sum, e) => sum + e.valor, 0);
        const liveSai = bucket
          .filter((e) => e.tipo === 'Saida')
          .reduce((sum, e) => sum + e.valor, 0);

        return {
          key: w.key,
          label: w.label,
          tooltipTitle: `${formatDateBR(startISO).slice(0, 5)} a ${formatDateBR(endISO).slice(0, 5)}`,
          entradas: liveEnt + w.baseEnt,
          saidas: liveSai + w.baseSai,
          isCurrent: w.isCurrent,
        };
      });

      return {
        chartPoints: points,
        chartTitle: 'Entradas x Saídas — Visão Semanal (Últimas 4 semanas)',
        chartSubtitle:
          'Comparativo semanal com a semana atual atualizada em tempo real',
      };
    }

    // Mês (Últimos 6 meses)
    const currentMonthLabel = MONTH_SHORT_PT[new Date().getMonth()];
    const monthEntradas = settledEntries
      .filter(
        (e) =>
          e.tipo === 'Entrada' && e.data >= monthStartISO && e.data <= todayISO
      )
      .reduce((sum, e) => sum + e.valor, 0);
    const monthSaidas = settledEntries
      .filter(
        (e) =>
          e.tipo === 'Saida' && e.data >= monthStartISO && e.data <= todayISO
      )
      .reduce((sum, e) => sum + e.valor, 0);

    const points: ChartPoint[] = [
      ...historicalCashflow.map((h) => ({
        key: h.mes,
        label: h.mes,
        tooltipTitle: `${h.mes}/${new Date().getFullYear()}`,
        entradas: h.entradas,
        saidas: h.saidas,
      })),
      {
        key: 'atual',
        label: currentMonthLabel,
        tooltipTitle: `${currentMonthLabel} (Atual)`,
        entradas: monthEntradas,
        saidas: monthSaidas,
        isCurrent: true,
      },
    ];

    return {
      chartPoints: points,
      chartTitle: 'Entradas x Saídas — Visão Mensal (Últimos 6 meses)',
      chartSubtitle: `Mês atual (${currentMonthLabel}) atualizado automaticamente com fechamentos de OS e baixas financeiras`,
    };
  }, [period, settledEntries, historicalCashflow, monthStartISO, todayISO]);

  const maxChartValue = Math.max(
    ...chartPoints.flatMap((d) => [d.entradas, d.saidas]),
    500
  );
  const stepUnit =
    maxChartValue <= 3000 ? 500 : maxChartValue <= 8000 ? 2000 : 5000;
  const yCeiling = Math.ceil(maxChartValue / stepUnit) * stepUnit;
  const yTicks = [0, yCeiling * 0.25, yCeiling * 0.5, yCeiling * 0.75, yCeiling];

  const formatYTick = (tick: number) => {
    if (tick === 0) return 'R$ 0';
    if (tick >= 1000) {
      const k = tick / 1000;
      return `R$ ${Number.isInteger(k) ? k : k.toFixed(1)}k`;
    }
    return `R$ ${Math.round(tick)}`;
  };

  const periodLabels: Record<
    DashboardPeriod,
    {
      closedTitle: string;
      revenueTitle: string;
      rangeNote: string;
    }
  > = {
    dia: {
      closedTitle: 'OS Fechadas Hoje',
      revenueTitle: 'Faturamento de Hoje',
      rangeNote: `Hoje · ${formatDateBR(todayISO)}`,
    },
    semana: {
      closedTitle: 'OS Fechadas na Semana',
      revenueTitle: 'Faturamento da Semana',
      rangeNote: `${formatDateBR(weekStartISO).slice(0, 5)} a ${formatDateBR(todayISO)}`,
    },
    mes: {
      closedTitle: 'OS Fechadas no Mês',
      revenueTitle: 'Faturamento do Mês',
      rangeNote: 'Últimos 30 dias',
    },
  };

  const activeOrdersPreview = openOrders.slice(0, 5);

  const findClientAndVehicle = (os: ServiceOrder) => {
    const client = clients.find((c) => c.id === os.clienteId);
    const vehicle = client?.veiculos.find((v) => v.id === os.veiculoId);
    return { client, vehicle };
  };

  return (
    <div className="space-y-6">
      {/* Period Selector Header Bar */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-sm">
          <Calendar className="w-4 h-4 text-blue-600 shrink-0" />
          <span className="font-semibold text-slate-900">
            Período de Análise
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {periodLabels[period].rangeNote}
          </span>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto">
          {(
            [
              { id: 'dia', label: 'Dia' },
              { id: 'semana', label: 'Semana' },
              { id: 'mes', label: 'Mês' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setPeriod(opt.id)}
              className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                period === opt.id
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('ordens')}
          className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-blue-300 transition-colors"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-slate-600">
              OS Abertas
            </span>
            <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <ClipboardList className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900 font-display tabular-nums">
            {openOrders.length}
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            {openOrders.filter((os) => os.status === 'Em Andamento').length} em
            andamento ·{' '}
            {openOrders.filter((os) => os.status === 'Orçamento').length}{' '}
            orçamento(s)
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('ordens')}
          className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-blue-300 transition-colors"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-slate-600">
              {periodLabels[period].closedTitle}
            </span>
            <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900 font-display tabular-nums">
            {closedOrdersInPeriod.length}
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            De {serviceOrders.length} ordens registradas
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('financeiro')}
          className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-blue-300 transition-colors"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-slate-600">
              {periodLabels[period].revenueTitle}
            </span>
            <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900 font-display tabular-nums">
            {formatBRL(periodFinancials.entradas)}
          </div>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            Saldo líquido:{' '}
            <span
              className={
                periodFinancials.saldo >= 0
                  ? 'text-emerald-600 font-medium'
                  : 'text-red-600 font-medium'
              }
            >
              {formatBRL(periodFinancials.saldo)}
            </span>
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('estoque')}
          className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-amber-300 transition-colors"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-slate-600">
              Alertas de Estoque Baixo
            </span>
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                lowStockParts.length > 0
                  ? 'bg-red-50 text-red-600'
                  : 'bg-emerald-50 text-emerald-600'
              }`}
            >
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900 font-display tabular-nums">
            {lowStockParts.length}
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            {lowStockParts.length > 0
              ? 'Itens no mínimo ou abaixo'
              : 'Todos os itens abastecidos'}
          </p>
        </button>
      </div>

      {/* Middle Section: Dynamic Cashflow Bar Chart + Low Stock Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Bar Chart */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {chartTitle}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">{chartSubtitle}</p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600 shrink-0">
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-blue-600 inline-block" />
                <span>Entradas</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-slate-300 inline-block" />
                <span>Saídas</span>
              </div>
            </div>
          </div>

          <div className="relative h-64 w-full">
            {/* Horizontal grid lines & Y axis */}
            <div className="absolute inset-0 flex flex-col justify-between pb-8 pointer-events-none">
              {[...yTicks].reverse().map((tick) => (
                <div key={tick} className="flex items-center gap-3 w-full">
                  <span className="w-16 text-right text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                    {formatYTick(tick)}
                  </span>
                  <div className="flex-1 border-t border-slate-100" />
                </div>
              ))}
            </div>

            {/* Bars */}
            <div className="relative h-full pl-20 pr-2 pb-8 flex items-end justify-between gap-2 sm:gap-4">
              {chartPoints.map((item) => {
                const entHeight =
                  item.entradas === 0
                    ? 2
                    : Math.max(4, (item.entradas / yCeiling) * 100);
                const saiHeight =
                  item.saidas === 0
                    ? 2
                    : Math.max(4, (item.saidas / yCeiling) * 100);
                const isHovered = hoveredKey === item.key;

                return (
                  <div
                    key={item.key}
                    className="relative flex-1 h-full flex flex-col justify-end items-center group"
                    onMouseEnter={() => setHoveredKey(item.key)}
                    onMouseLeave={() => setHoveredKey(null)}
                  >
                    {/* Tooltip */}
                    {isHovered && (
                      <div className="absolute -top-2 z-20 -translate-y-full bg-slate-900 text-white text-xs rounded-lg px-3 py-2 shadow-lg whitespace-nowrap pointer-events-none">
                        <div className="font-semibold mb-1 text-slate-200">
                          {item.tooltipTitle}
                        </div>
                        <div className="flex items-center justify-between gap-4 font-mono tabular-nums">
                          <span className="text-blue-300">Entradas:</span>
                          <span>{formatBRL(item.entradas)}</span>
                        </div>
                        <div className="flex items-center justify-between gap-4 font-mono tabular-nums">
                          <span className="text-slate-300">Saídas:</span>
                          <span>{formatBRL(item.saidas)}</span>
                        </div>
                      </div>
                    )}

                    <div className="w-full max-w-[60px] h-full flex items-end justify-center gap-1.5 pt-2">
                      <div
                        className={`w-1/2 rounded-t-md transition-all duration-150 ${
                          item.entradas === 0
                            ? 'bg-blue-100'
                            : 'bg-blue-600 group-hover:bg-blue-700'
                        }`}
                        style={{ height: `${entHeight}%` }}
                      />
                      <div
                        className={`w-1/2 rounded-t-md transition-all duration-150 ${
                          item.saidas === 0
                            ? 'bg-slate-100'
                            : 'bg-slate-300 group-hover:bg-slate-400'
                        }`}
                        style={{ height: `${saiHeight}%` }}
                      />
                    </div>

                    <span
                      className={`absolute -bottom-7 text-xs font-medium whitespace-nowrap ${
                        item.isCurrent
                          ? 'text-blue-700 font-semibold'
                          : 'text-slate-500'
                      }`}
                    >
                      {item.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Low Stock Alert Card */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900">
              Reposição Urgente
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('estoque')}
              className="text-xs font-medium text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              Ver estoque
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {lowStockParts.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8 text-slate-500">
              <Package className="w-8 h-8 text-emerald-500 mb-2" />
              <p className="text-sm font-medium text-slate-700">
                Estoque em dia
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Nenhum item abaixo do estoque mínimo.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 flex-1">
              {lowStockParts.map((part) => (
                <div
                  key={part.id}
                  className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {part.nome}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                      {part.codigo} · Mín: {part.estoqueMinimo} un.
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span className="text-sm font-semibold font-mono tabular-nums text-red-600">
                      {part.quantidade} un.
                    </span>
                    <StockLevelBadge
                      quantidade={part.quantidade}
                      estoqueMinimo={part.estoqueMinimo}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Mechanic Performance & Commissions Section */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 mt-0.5">
              <Award className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Desempenho e Comissões por Mecânico
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Comissão calculada sobre a mão de obra das OS fechadas no período ({periodLabels[period].rangeNote})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 self-start sm:self-auto">
            <label className="flex items-center gap-2 text-xs text-slate-600">
              <span>Comissão M.O:</span>
              <div className="relative flex items-center">
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  value={commissionRate}
                  onChange={(e) => {
                    const val = Math.min(
                      100,
                      Math.max(0, Number(e.target.value) || 0)
                    );
                    onChangeCommissionRate(val);
                  }}
                  className="w-16 px-2 py-1 text-xs font-mono font-semibold text-slate-900 bg-slate-50 border border-slate-300 rounded-md focus:outline-none focus:border-blue-600 text-right tabular-nums"
                  aria-label="Percentual de comissão sobre mão de obra"
                />
                <span className="ml-1 font-mono font-semibold text-slate-600">
                  %
                </span>
              </div>
            </label>
            <div className="text-xs text-slate-500 border-l border-slate-200 pl-3 whitespace-nowrap">
              Total:{' '}
              <strong className="font-mono text-emerald-700 tabular-nums">
                {formatBRL(mechanicPerformance.totalComissoes)}
              </strong>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-3 px-6">Mecânico</th>
                <th className="py-3 px-4 text-center">OS Fechadas</th>
                <th className="py-3 px-4 text-center">No Pátio</th>
                <th className="py-3 px-4 text-right">Faturamento OS</th>
                <th className="py-3 px-4 text-right">Mão de Obra</th>
                <th className="py-3 px-6 text-right">
                  Comissão ({commissionRate}%)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {mechanicPerformance.rows.map((m) => {
                const barWidth =
                  m.faturamento > 0
                    ? Math.max(
                        6,
                        Math.round(
                          (m.faturamento / mechanicPerformance.maxRevenue) * 100
                        )
                      )
                    : 0;
                return (
                  <tr
                    key={m.name}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-3.5 px-6 min-w-[200px]">
                      <div className="font-medium text-slate-900">{m.name}</div>
                      <div className="mt-1.5 h-1.5 w-36 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-blue-600 rounded-full transition-all"
                          style={{ width: `${barWidth}%` }}
                        />
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-center font-mono font-semibold text-slate-900 tabular-nums">
                      {m.closedCount}
                    </td>
                    <td className="py-3.5 px-4 text-center font-mono text-slate-600 tabular-nums">
                      {m.openCount}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-medium text-slate-900 tabular-nums whitespace-nowrap">
                      {formatBRL(m.faturamento)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                      {formatBRL(m.maoDeObra)}
                    </td>
                    <td className="py-3.5 px-6 text-right font-mono font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                      {formatBRL(m.comissao)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Quick Active Service Orders List */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Ordens de Serviço em Andamento
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Acesso rápido para consultar orçamento ou finalizar atendimento
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('ordens')}
            className="text-xs font-medium text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            Gerenciar todas
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {activeOrdersPreview.length === 0 ? (
          <div className="p-10 text-center">
            <Wrench className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-700">
              Nenhuma Ordem de Serviço aberta no momento
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Todas as OS foram finalizadas. Abra uma nova OS quando o próximo veículo chegar.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-6">OS</th>
                  <th className="py-3 px-4">Cliente e Veículo</th>
                  <th className="py-3 px-4">Mecânico</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Total</th>
                  <th className="py-3 px-6 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {activeOrdersPreview.map((os) => {
                  const { client, vehicle } = findClientAndVehicle(os);
                  const { totalGeral } = calculateOSBreakdown(os);
                  return (
                    <tr
                      key={os.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-3.5 px-6 whitespace-nowrap">
                        <div className="font-mono font-semibold text-slate-900 tabular-nums">
                          {os.numero}
                        </div>
                        <div className="text-xs text-slate-500 font-mono tabular-nums">
                          {formatDateBR(os.dataAbertura)}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-900">
                          {client?.nome ?? 'Cliente'}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {vehicle
                            ? `${vehicle.marca} ${vehicle.modelo} (${vehicle.ano})`
                            : '—'}{' '}
                          ·{' '}
                          <span className="font-mono font-medium text-slate-700">
                            {vehicle?.placa ?? '—'}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                        {os.mecanico}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <OSStatusBadge status={os.status} />
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatBRL(totalGeral)}
                      </td>
                      <td className="py-3.5 px-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenReceipt(os)}
                            className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            Recibo
                          </button>
                          {os.status !== 'Orçamento' && (
                            <button
                              type="button"
                              onClick={() => onRequestCloseOS(os)}
                              className="px-3 py-1.5 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
                            >
                              Fechar OS
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
