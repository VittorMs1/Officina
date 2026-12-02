import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  Calendar,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  Lock,
  Search,
  Trash2,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import {
  CashClosing,
  FinancialEntry,
  FinancialStatus,
  FinancialType,
} from '../types';
import {
  FINANCE_CATEGORIES_ENTRADA,
  FINANCE_CATEGORIES_SAIDA,
} from '../data/mockData';
import {
  addDaysISO,
  formatBRL,
  formatDateBR,
  getTodayISO,
  isWithinRange,
} from '../utils/format';
import { exportFinanceToExcel } from '../utils/financeExport';
import { ConfirmDialog } from './ConfirmDialog';
import { CashClosingModal } from './CashClosingModal';
import { DateRange, DateRangeFilter, describeRange } from './DateRangeFilter';

type FinanceTab = 'Todas' | 'Entrada' | 'Saida' | 'Pendente';

interface FinanceViewProps {
  entries: FinancialEntry[];
  onAddEntry: (entry: Omit<FinancialEntry, 'id'>) => void;
  onSettleEntry: (entryId: string) => void;
  onDeleteEntry: (entryId: string) => void;
  externalNewModalOpen: boolean;
  onCloseExternalNewModal: () => void;
  cashClosings: CashClosing[];
  onSaveCashClosing: (closing: Omit<CashClosing, 'id'>) => void;
  /** Name recorded as responsible for cash closings. */
  currentUserName: string;
  /** Cash on hand before the first entry (Configurações > Financeiro). */
  openingBalance: number;
  /** Shown in the Excel report header. */
  workshopName: string;
}

const PAYMENT_FILTER_OPTIONS: Array<'Todas' | FinancialEntry['formaPagamento']> =
  [
    'Todas',
    'PIX',
    'Cartão de Crédito',
    'Cartão de Débito',
    'Dinheiro',
    'Boleto',
    'Transferência',
  ];

export function FinanceView({
  entries,
  onAddEntry,
  onSettleEntry,
  onDeleteEntry,
  externalNewModalOpen,
  onCloseExternalNewModal,
  cashClosings,
  onSaveCashClosing,
  currentUserName,
  openingBalance,
  workshopName,
}: FinanceViewProps) {
  const [cashClosingOpen, setCashClosingOpen] = useState(false);
  const todayClosed = cashClosings.some((c) => c.data === getTodayISO());
  const [range, setRange] = useState<DateRange>(() => ({
    start: addDaysISO(-29),
    end: getTodayISO(),
  }));
  const [activeTab, setActiveTab] = useState<FinanceTab>('Todas');
  const [paymentFilter, setPaymentFilter] = useState<
    'Todas' | FinancialEntry['formaPagamento']
  >('Todas');
  const [searchTerm, setSearchTerm] = useState('');
  const [deletingEntry, setDeletingEntry] = useState<FinancialEntry | null>(
    null
  );

  const todayISO = getTodayISO();

  const isInPeriod = (entry: FinancialEntry) => {
    const refDate =
      entry.status === 'Pendente' && entry.dataVencimento
        ? entry.dataVencimento
        : entry.data;
    return isWithinRange(refDate, range.start, range.end);
  };

  // Global settled cash balance (all time)
  const globalCashBalance = useMemo(() => {
    const settled = entries.filter((e) => e.status === 'Pago');
    const ent = settled
      .filter((e) => e.tipo === 'Entrada')
      .reduce((sum, e) => sum + e.valor, 0);
    const sai = settled
      .filter((e) => e.tipo === 'Saida')
      .reduce((sum, e) => sum + e.valor, 0);
    return openingBalance + ent - sai;
  }, [entries, openingBalance]);

  // Pending summary (all open accounts payable / receivable)
  const pendingSummary = useMemo(() => {
    const pending = entries.filter((e) => e.status === 'Pendente');
    const aReceber = pending
      .filter((e) => e.tipo === 'Entrada')
      .reduce((sum, e) => sum + e.valor, 0);
    const aPagar = pending
      .filter((e) => e.tipo === 'Saida')
      .reduce((sum, e) => sum + e.valor, 0);
    const vencidas = pending.filter(
      (e) => e.dataVencimento && e.dataVencimento < todayISO
    ).length;
    return {
      count: pending.length,
      aReceber,
      aPagar,
      vencidas,
    };
  }, [entries, todayISO]);

  const periodEntries = useMemo(
    () => entries.filter((e) => (activeTab === 'Pendente' ? true : isInPeriod(e))),
    [entries, range, activeTab]
  );

  // Period realized totals (Receita, Custos Diretos, Lucro Bruto, Despesas Operacionais e Lucro Líquido)
  const periodTotals = useMemo(() => {
    const settled = periodEntries.filter((e) => e.status === 'Pago');
    const entradasList = settled.filter((e) => e.tipo === 'Entrada');
    const saidasList = settled.filter((e) => e.tipo === 'Saida');

    const entradas = entradasList.reduce((sum, e) => sum + e.valor, 0);
    const custosDiretos = saidasList
      .filter((e) => e.categoria === 'Compra de Peças')
      .reduce((sum, e) => sum + e.valor, 0);
    const despesasOperacionaisList = saidasList.filter(
      (e) => e.categoria !== 'Compra de Peças'
    );
    const despesasOperacionais = despesasOperacionaisList.reduce(
      (sum, e) => sum + e.valor,
      0
    );
    const saidas = custosDiretos + despesasOperacionais;
    const lucroBruto = entradas - custosDiretos;
    const lucroLiquido = lucroBruto - despesasOperacionais;
    const margemBruta = entradas > 0 ? (lucroBruto / entradas) * 100 : 0;
    const margemLiquida = entradas > 0 ? (lucroLiquido / entradas) * 100 : 0;

    const opByCategoryMap = new Map<string, number>();
    despesasOperacionaisList.forEach((e) => {
      opByCategoryMap.set(
        e.categoria,
        (opByCategoryMap.get(e.categoria) ?? 0) + e.valor
      );
    });
    const despesasPorCategoria = Array.from(opByCategoryMap.entries()).sort(
      (a, b) => b[1] - a[1]
    );

    return {
      entradas,
      saidas,
      custosDiretos,
      despesasOperacionais,
      lucroBruto,
      lucroLiquido,
      margemBruta,
      margemLiquida,
      despesasPorCategoria,
      lucro: lucroLiquido,
      entradasCount: entradasList.length,
      saidasCount: saidasList.length,
    };
  }, [periodEntries]);

  // Payment method breakdown for settled entries in period
  const paymentBreakdown = useMemo(() => {
    const settled = periodEntries.filter(
      (e) => e.status === 'Pago' && e.tipo === 'Entrada'
    );
    const map = new Map<string, number>();
    settled.forEach((e) => {
      map.set(e.formaPagamento, (map.get(e.formaPagamento) ?? 0) + e.valor);
    });
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [periodEntries]);

  const filteredEntries = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return entries.filter((e) => {
      if (activeTab === 'Pendente') {
        if (e.status !== 'Pendente') return false;
      } else {
        if (!isInPeriod(e)) return false;
        if (activeTab === 'Entrada' && e.tipo !== 'Entrada') return false;
        if (activeTab === 'Saida' && e.tipo !== 'Saida') return false;
      }
      if (paymentFilter !== 'Todas' && e.formaPagamento !== paymentFilter) {
        return false;
      }
      if (!q) return true;
      return (
        e.descricao.toLowerCase().includes(q) ||
        e.categoria.toLowerCase().includes(q) ||
        e.formaPagamento.toLowerCase().includes(q) ||
        (e.osNumero?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [
    entries,
    range,
    activeTab,
    paymentFilter,
    searchTerm,
  ]);

  const handleExportExcel = () => {
    const filtersLabel: string[] = [];
    if (activeTab === 'Entrada') filtersLabel.push('Somente entradas');
    if (activeTab === 'Saida') filtersLabel.push('Somente saídas');
    if (activeTab === 'Pendente') filtersLabel.push('Somente pendentes (todas as datas)');
    if (paymentFilter !== 'Todas') filtersLabel.push(`Pagamento: ${paymentFilter}`);
    if (searchTerm.trim()) filtersLabel.push(`Busca: "${searchTerm.trim()}"`);

    exportFinanceToExcel({
      entries: filteredEntries,
      allEntries: entries,
      cashClosings,
      openingBalance,
      workshopName,
      periodLabel:
        activeTab === 'Pendente' ? 'Todas as datas' : describeRange(range),
      periodStart: activeTab === 'Pendente' ? '' : range.start,
      periodEnd: activeTab === 'Pendente' ? '' : range.end,
      filtersLabel,
    });
  };

  return (
    <div className="space-y-5">
      {/* Period Selector + Export Bar */}
      <div className="bg-surface border border-slate-200 rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-sm">
          <Calendar className="w-4 h-4 text-blue-600 shrink-0" />
          <span className="font-semibold text-slate-900">
            Período do Extrato
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <DateRangeFilter value={range} onChange={setRange} allowClear />

          <button
            type="button"
            onClick={handleExportExcel}
            disabled={filteredEntries.length === 0}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-surface border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            Exportar Excel
          </button>

          <button
            type="button"
            onClick={() => setCashClosingOpen(true)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              todayClosed
                ? 'text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100'
                : 'text-white bg-blue-600 hover:bg-blue-700'
            }`}
            title={
              todayClosed
                ? 'O caixa de hoje já foi fechado. Clique para ver ou refazer.'
                : 'Conferir o caixa do dia'
            }
          >
            {todayClosed ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : (
              <Lock className="w-3.5 h-3.5" />
            )}
            {todayClosed ? 'Caixa de hoje fechado' : 'Fechar Caixa'}
          </button>
        </div>
      </div>

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-surface border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-slate-600">
              Saldo Atual em Caixa
            </span>
            <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900 font-display tabular-nums">
            {formatBRL(globalCashBalance)}
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            Considera apenas lançamentos pagos/recebidos
          </p>
        </div>

        <div className="bg-surface border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-slate-600">
              Entradas Realizadas
            </span>
            <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <ArrowDownLeft className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-emerald-700 font-display tabular-nums">
            {formatBRL(periodTotals.entradas)}
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            {periodTotals.entradasCount} recebimento(s) no período
          </p>
        </div>

        <div className="bg-surface border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-slate-600">
              Saídas Pagas
            </span>
            <div className="w-9 h-9 rounded-lg bg-red-50 text-red-600 flex items-center justify-center">
              <ArrowUpRight className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-red-700 font-display tabular-nums">
            {formatBRL(periodTotals.saidas)}
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            {periodTotals.saidasCount} despesa(s) paga(s) · Lucro:{' '}
            <span className="font-mono font-semibold text-slate-700">
              {formatBRL(periodTotals.lucro)}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            setActiveTab((prev) => (prev === 'Pendente' ? 'Todas' : 'Pendente'))
          }
          className={`text-left bg-surface border rounded-xl p-5 transition-colors ${
            activeTab === 'Pendente'
              ? 'border-amber-400 ring-1 ring-amber-100'
              : 'border-slate-200 hover:border-amber-300'
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-slate-600">
              Contas Pendentes
            </span>
            <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900 font-display tabular-nums">
            {pendingSummary.count}
          </div>
          <p className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            <span className="text-emerald-700">
              +{formatBRL(pendingSummary.aReceber)}
            </span>{' '}
            ·{' '}
            <span className="text-red-600">
              -{formatBRL(pendingSummary.aPagar)}
            </span>
          </p>
        </button>
      </div>

      {/* Lucro Bruto x Lucro Líquido (DRE Simplificada do Período) */}
      <div className="bg-surface border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <BarChart3 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Lucro Bruto e Lucro Líquido
              </h2>
              <p className="text-xs text-slate-500">
                Resultado gerencial do período selecionado (apenas movimentações realizadas)
              </p>
            </div>
          </div>
          <span className="text-[11px] font-mono text-slate-500 tabular-nums">
            {range.start && range.end
              ? `${formatDateBR(range.start)} a ${formatDateBR(range.end)}`
              : 'Todo o histórico'}
          </span>
        </div>

        <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Left: Side-by-side Gross vs Net Profit cards */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Lucro Bruto */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-semibold text-slate-700">
                    Lucro Bruto
                  </span>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 text-[11px] font-mono font-semibold rounded-md border tabular-nums ${
                      periodTotals.lucroBruto >= 0
                        ? 'bg-blue-50 text-blue-700 border-blue-200'
                        : 'bg-red-50 text-red-700 border-red-200'
                    }`}
                  >
                    Margem {periodTotals.margemBruta.toFixed(1).replace('.', ',')}%
                  </span>
                </div>

                <div
                  className={`text-2xl font-bold font-display tabular-nums ${
                    periodTotals.lucroBruto >= 0
                      ? 'text-blue-700'
                      : 'text-red-700'
                  }`}
                >
                  {formatBRL(periodTotals.lucroBruto)}
                </div>

                <p className="mt-1.5 text-[11px] text-slate-500 leading-relaxed">
                  Receita realizada menos custos diretos com compra de peças e insumos.
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-200/80 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-slate-600 font-mono tabular-nums">
                  <span>Retenção sobre receita</span>
                  <span>
                    {Math.max(
                      0,
                      Math.min(100, Math.round(periodTotals.margemBruta))
                    )}
                    %
                  </span>
                </div>
                <div className="h-2 w-full bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      periodTotals.lucroBruto >= 0
                        ? 'bg-blue-600'
                        : 'bg-red-600'
                    }`}
                    style={{
                      width: `${Math.max(
                        0,
                        Math.min(100, periodTotals.margemBruta)
                      )}%`,
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Lucro Líquido */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-semibold text-slate-700">
                    Lucro Líquido
                  </span>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 text-[11px] font-mono font-semibold rounded-md border tabular-nums ${
                      periodTotals.lucroLiquido >= 0
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-red-50 text-red-700 border-red-200'
                    }`}
                  >
                    Margem{' '}
                    {periodTotals.margemLiquida.toFixed(1).replace('.', ',')}%
                  </span>
                </div>

                <div
                  className={`text-2xl font-bold font-display tabular-nums ${
                    periodTotals.lucroLiquido >= 0
                      ? 'text-emerald-700'
                      : 'text-red-700'
                  }`}
                >
                  {formatBRL(periodTotals.lucroLiquido)}
                </div>

                <p className="mt-1.5 text-[11px] text-slate-500 leading-relaxed">
                  Lucro Bruto menos despesas fixas e operacionais (aluguel, energia, salários, etc.).
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-200/80 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-slate-600 font-mono tabular-nums">
                  <span>Retenção líquida final</span>
                  <span>
                    {Math.max(
                      0,
                      Math.min(100, Math.round(periodTotals.margemLiquida))
                    )}
                    %
                  </span>
                </div>
                <div className="h-2 w-full bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      periodTotals.lucroLiquido >= 0
                        ? 'bg-emerald-600'
                        : 'bg-red-600'
                    }`}
                    style={{
                      width: `${Math.max(
                        0,
                        Math.min(100, periodTotals.margemLiquida)
                      )}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Right: Compact DRE Waterfall Summary */}
          <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col justify-between">
            <div className="space-y-2 text-xs">
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-2.5">
                Demonstrativo Resumido (DRE)
              </div>

              <div className="flex items-center justify-between gap-3 text-slate-700">
                <span>(+) Receita Realizada</span>
                <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                  {formatBRL(periodTotals.entradas)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-3 text-slate-600">
                <span>(−) Custos Diretos (Compra de Peças)</span>
                <span className="font-mono text-red-600 tabular-nums">
                  − {formatBRL(periodTotals.custosDiretos)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-200 font-semibold text-slate-900">
                <span>(=) Lucro Bruto</span>
                <span
                  className={`font-mono tabular-nums ${
                    periodTotals.lucroBruto >= 0
                      ? 'text-blue-700'
                      : 'text-red-700'
                  }`}
                >
                  {formatBRL(periodTotals.lucroBruto)}
                </span>
              </div>

              <div className="pt-1 space-y-1">
                <div className="flex items-center justify-between gap-3 text-slate-600">
                  <span>(−) Despesas Operacionais</span>
                  <span className="font-mono text-red-600 tabular-nums">
                    − {formatBRL(periodTotals.despesasOperacionais)}
                  </span>
                </div>

                {periodTotals.despesasPorCategoria.length > 0 && (
                  <div className="pl-3 space-y-0.5 text-[11px] text-slate-500">
                    {periodTotals.despesasPorCategoria.map(([cat, val]) => (
                      <div
                        key={cat}
                        className="flex items-center justify-between gap-2"
                      >
                        <span className="truncate">• {cat}</span>
                        <span className="font-mono tabular-nums shrink-0">
                          {formatBRL(val)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="mt-3 pt-2.5 border-t border-slate-300 flex items-center justify-between gap-3 text-sm font-bold text-slate-900">
              <span>(=) Lucro Líquido</span>
              <span
                className={`font-mono tabular-nums ${
                  periodTotals.lucroLiquido >= 0
                    ? 'text-emerald-700'
                    : 'text-red-700'
                }`}
              >
                {formatBRL(periodTotals.lucroLiquido)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Payment Method Breakdown Strip */}
      {paymentBreakdown.length > 0 && (
        <div className="bg-surface border border-slate-200 rounded-xl px-5 py-3.5 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
          <div className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
            <TrendingUp className="w-3.5 h-3.5 text-blue-600" />
            Recebimentos por Forma de Pagamento:
          </div>
          {paymentBreakdown.map(([method, amount]) => (
            <div
              key={method}
              className="flex items-center gap-1.5 text-slate-600"
            >
              <span>{method}:</span>
              <strong className="font-mono text-slate-900 tabular-nums">
                {formatBRL(amount)}
              </strong>
            </div>
          ))}
        </div>
      )}

      {/* Ledger Table */}
      <div className="bg-surface border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-col sm:flex-row gap-3 flex-1">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Buscar por descrição, categoria ou nº OS..."
                  className="w-full pl-10 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-surface focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              <select
                aria-label="Filtrar por forma de pagamento"
                value={paymentFilter}
                onChange={(e) =>
                  setPaymentFilter(
                    e.target.value as 'Todas' | FinancialEntry['formaPagamento']
                  )
                }
                className="sm:w-48 px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-surface focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                {PAYMENT_FILTER_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt === 'Todas' ? 'Todos os pagamentos' : opt}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start lg:self-auto overflow-x-auto">
              {(
                [
                  { id: 'Todas', label: 'Todas' },
                  { id: 'Entrada', label: 'Entradas' },
                  { id: 'Saida', label: 'Saídas' },
                  {
                    id: 'Pendente',
                    label: `Pendentes (${pendingSummary.count})`,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === tab.id
                      ? 'bg-surface text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          {filteredEntries.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">
              Nenhum lançamento encontrado com os filtros selecionados.
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3.5 px-6">Data / Venc.</th>
                  <th className="py-3.5 px-4">Descrição</th>
                  <th className="py-3.5 px-4">Categoria</th>
                  <th className="py-3.5 px-4">Pagamento</th>
                  <th className="py-3.5 px-4">Situação</th>
                  <th className="py-3.5 px-4 text-right">Valor</th>
                  <th className="py-3.5 px-5 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredEntries.map((entry) => {
                  const isEntrada = entry.tipo === 'Entrada';
                  const isPending = entry.status === 'Pendente';
                  const isOverdue =
                    isPending &&
                    Boolean(entry.dataVencimento) &&
                    (entry.dataVencimento as string) < todayISO;

                  return (
                    <tr
                      key={entry.id}
                      className={`transition-colors ${
                        isOverdue
                          ? 'bg-red-50/40 hover:bg-red-50/70'
                          : isPending
                            ? 'bg-amber-50/30 hover:bg-amber-50/60'
                            : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <td className="py-3.5 px-6 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        <div>{formatDateBR(entry.data)}</div>
                        {isPending && entry.dataVencimento && (
                          <div
                            className={`text-[11px] mt-0.5 font-semibold ${
                              isOverdue ? 'text-red-600' : 'text-amber-700'
                            }`}
                          >
                            Venc.: {formatDateBR(entry.dataVencimento)}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-900">
                          {entry.descricao}
                        </div>
                        {entry.osNumero && (
                          <div className="text-[11px] text-blue-600 font-mono mt-0.5">
                            Lançamento automático · {entry.osNumero}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {entry.categoria}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {entry.formaPagamento}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {isPending ? (
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 text-xs font-medium rounded-md border ${
                              isOverdue
                                ? 'bg-red-50 text-red-700 border-red-200'
                                : 'bg-amber-50 text-amber-700 border-amber-200'
                            }`}
                          >
                            {isEntrada ? 'A Receber' : 'A Pagar'}
                          </span>
                        ) : (
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 text-xs font-medium rounded-md border ${
                              isEntrada
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-slate-100 text-slate-700 border-slate-200'
                            }`}
                          >
                            {isEntrada ? 'Recebido' : 'Pago'}
                          </span>
                        )}
                      </td>
                      <td
                        className={`py-3.5 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                          isEntrada ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {isEntrada ? '+ ' : '- '}
                        {formatBRL(entry.valor)}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {isPending && (
                            <button
                              type="button"
                              onClick={() => onSettleEntry(entry.id)}
                              className="px-2.5 py-1 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                              title={
                                isEntrada
                                  ? 'Confirmar recebimento no caixa'
                                  : 'Confirmar pagamento no caixa'
                              }
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Dar Baixa
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setDeletingEntry(entry)}
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Excluir lançamento"
                            aria-label={`Excluir lançamento ${entry.descricao}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {externalNewModalOpen && (
        <NewEntryModal
          onClose={onCloseExternalNewModal}
          onSave={(entry) => {
            onAddEntry(entry);
            onCloseExternalNewModal();
          }}
        />
      )}

      {cashClosingOpen && (
        <CashClosingModal
          entries={entries}
          closings={cashClosings}
          responsavel={currentUserName}
          onClose={() => setCashClosingOpen(false)}
          onSave={(closing) => {
            onSaveCashClosing(closing);
            setCashClosingOpen(false);
          }}
        />
      )}

      {deletingEntry && (
        <ConfirmDialog
          title="Excluir lançamento financeiro?"
          description={
            deletingEntry.osNumero
              ? `Este lançamento (${formatBRL(deletingEntry.valor)}) foi gerado pelo fechamento da ${deletingEntry.osNumero}. Deseja removê-lo do extrato financeiro mesmo assim?`
              : `Tem certeza que deseja excluir "${deletingEntry.descricao}" (${formatBRL(deletingEntry.valor)}) do extrato?`
          }
          confirmLabel="Excluir Lançamento"
          onCancel={() => setDeletingEntry(null)}
          onConfirm={() => {
            onDeleteEntry(deletingEntry.id);
            setDeletingEntry(null);
          }}
        />
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                             NEW ENTRY MODAL                                */
/* -------------------------------------------------------------------------- */

function NewEntryModal({
  onClose,
  onSave,
}: {
  onClose: () => void;
  onSave: (entry: Omit<FinancialEntry, 'id'>) => void;
}) {
  const [tipo, setTipo] = useState<FinancialType>('Saida');
  const [status, setStatus] = useState<FinancialStatus>('Pago');
  const [descricao, setDescricao] = useState('');
  const [categoria, setCategoria] = useState(FINANCE_CATEGORIES_SAIDA[0]);
  const [formaPagamento, setFormaPagamento] =
    useState<FinancialEntry['formaPagamento']>('PIX');
  const [valor, setValor] = useState('');
  const [data, setData] = useState(getTodayISO());
  const [dataVencimento, setDataVencimento] = useState(addDaysISO(7));
  const [error, setError] = useState('');

  const categories =
    tipo === 'Entrada' ? FINANCE_CATEGORIES_ENTRADA : FINANCE_CATEGORIES_SAIDA;

  const handleTypeChange = (newType: FinancialType) => {
    setTipo(newType);
    setCategoria(
      newType === 'Entrada'
        ? FINANCE_CATEGORIES_ENTRADA[0]
        : FINANCE_CATEGORIES_SAIDA[0]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericVal = parseFloat(valor.replace(',', '.'));
    if (!descricao.trim()) {
      setError('Informe a descrição do lançamento.');
      return;
    }
    if (isNaN(numericVal) || numericVal <= 0) {
      setError('Informe um valor válido maior que zero.');
      return;
    }

    onSave({
      data,
      dataVencimento: status === 'Pendente' ? dataVencimento : undefined,
      status,
      descricao: descricao.trim(),
      tipo,
      categoria,
      formaPagamento,
      valor: numericVal,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-4">
      <div className="bg-surface border border-slate-200 rounded-xl shadow-xl w-full max-w-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            Novo Lançamento Financeiro
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
            aria-label="Fechar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Type Toggle */}
          <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => handleTypeChange('Entrada')}
              className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                tipo === 'Entrada'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Entrada (Receita)
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange('Saida')}
              className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                tipo === 'Saida'
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Saída (Despesa)
            </button>
          </div>

          {/* Settlement Status Toggle */}
          <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setStatus('Pago')}
              className={`py-1.5 text-xs font-semibold rounded-md transition-colors ${
                status === 'Pago'
                  ? 'bg-surface text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tipo === 'Entrada' ? 'Já Recebido (Caixa)' : 'Já Pago (Caixa)'}
            </button>
            <button
              type="button"
              onClick={() => setStatus('Pendente')}
              className={`py-1.5 text-xs font-semibold rounded-md transition-colors ${
                status === 'Pendente'
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tipo === 'Entrada' ? 'A Receber (Pendente)' : 'A Pagar (Pendente)'}
            </button>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Descrição *
            </label>
            <input
              type="text"
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder={
                tipo === 'Saida'
                  ? 'Ex.: Boleto fornecedor de pastilhas e filtros'
                  : 'Ex.: Serviço de alinhamento avulso'
              }
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Categoria *
              </label>
              <select
                value={categoria}
                onChange={(e) => setCategoria(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-surface border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Forma de Pagamento *
              </label>
              <select
                value={formaPagamento}
                onChange={(e) =>
                  setFormaPagamento(
                    e.target.value as FinancialEntry['formaPagamento']
                  )
                }
                className="w-full px-3 py-2 text-sm bg-surface border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                <option value="PIX">PIX</option>
                <option value="Cartão de Crédito">Cartão de Crédito</option>
                <option value="Cartão de Débito">Cartão de Débito</option>
                <option value="Dinheiro">Dinheiro</option>
                <option value="Transferência">Transferência</option>
                <option value="Boleto">Boleto</option>
              </select>
            </div>
          </div>

          <div
            className={`grid gap-4 ${
              status === 'Pendente' ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2'
            }`}
          >
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Valor (R$) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={valor}
                onChange={(e) => setValor(e.target.value)}
                placeholder="0,00"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Data *
              </label>
              <input
                type="date"
                value={data}
                onChange={(e) => setData(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
            {status === 'Pendente' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Vencimento *
                </label>
                <input
                  type="date"
                  value={dataVencimento}
                  onChange={(e) => setDataVencimento(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-amber-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600"
                />
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-surface border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
            >
              {status === 'Pendente'
                ? 'Agendar Conta'
                : 'Registrar Lançamento'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
