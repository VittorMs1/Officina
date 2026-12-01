import { FinancialEntry, OSStatus, Part, ServiceOrder } from '../types';
import {
  calculateOSBreakdown,
  countDaysInclusive,
  formatBRL,
  shiftISODate,
} from './format';

export type ForecastHorizon = 30 | 60 | 90;

export interface ForecastSettings {
  horizonDays: ForecastHorizon;
  /** % of open quotes (Orçamento) expected to be approved. */
  approvalRate: number;
  /** Restock low items up to this multiple of the minimum stock. */
  restockMultiplier: number;
}

export type ForecastKind = 'confirmado' | 'estimado';

export interface ForecastLine {
  key: string;
  label: string;
  detail: string;
  amount: number;
  kind: ForecastKind;
  /** Shown instead of the kind tag (e.g. "60%"). */
  tagOverride?: string;
}

export interface ForecastPartNeed {
  part: Part;
  quantity: number;
  cost: number;
}

export interface ForecastWeek {
  key: string;
  start: string;
  end: string;
  inConfirmed: number;
  inEstimated: number;
  outConfirmed: number;
  outEstimated: number;
  balanceAtEnd: number;
  /** Largest confirmed bills due in the week, for alerts. */
  mainBills: string[];
}

export interface ForecastResult {
  start: string;
  end: string;
  incomeLines: ForecastLine[];
  expenseLines: ForecastLine[];
  income: { total: number; confirmed: number; estimated: number };
  expense: { total: number; confirmed: number; estimated: number };
  profit: number;
  last30Profit: number;
  currentBalance: number;
  projectedBalance: number;
  lowestBalance: number;
  lowestBalanceDate: string;
  weeks: ForecastWeek[];
  restockParts: ForecastPartNeed[];
  osPartsShortfall: ForecastPartNeed[];
}

/** OS already approved and being worked on: revenue counts as confirmed. */
const ACTIVE_OS_STATUSES: OSStatus[] = ['Aberta', 'Em Andamento', 'Aguardando Peça'];

/** Expense category used by stock restocks (see App.handleRestock). */
export const PARTS_PURCHASE_CATEGORY = 'Compra de Peças';

const HISTORY_WINDOW_DAYS = 90;
/** Shorter histories are still divided by this, so a few early sales don't explode the average. */
const MIN_HISTORY_DAYS = 30;

const sum = <T,>(items: T[], pick: (item: T) => number) =>
  items.reduce((total, item) => total + pick(item), 0);

const plural = (n: number, singular: string, pluralForm: string) =>
  `${n} ${n === 1 ? singular : pluralForm}`;

interface ForecastInput {
  entries: FinancialEntry[];
  serviceOrders: ServiceOrder[];
  parts: Part[];
  settings: ForecastSettings;
  todayISO: string;
  openingBalance: number;
}

export function computeForecast({
  entries,
  serviceOrders,
  parts,
  settings,
  todayISO,
  openingBalance,
}: ForecastInput): ForecastResult {
  const days = settings.horizonDays;
  const start = todayISO;
  const end = shiftISODate(todayISO, days - 1);

  // Daily buckets for the horizon
  const inC = new Array<number>(days).fill(0);
  const inE = new Array<number>(days).fill(0);
  const outC = new Array<number>(days).fill(0);
  const outE = new Array<number>(days).fill(0);
  const bills: Array<Array<{ descricao: string; valor: number }>> = Array.from(
    { length: days },
    () => []
  );

  /** Day index in the horizon; past or missing dates land on today, beyond the end is -1. */
  const dayIndex = (iso?: string) => {
    if (!iso || iso <= start) return 0;
    const i = countDaysInclusive(start, iso) - 1;
    return i < days ? i : -1;
  };
  const spread = (arr: number[], total: number) => {
    for (let i = 0; i < days; i++) arr[i] += total / days;
  };

  /* ----------------------------- Pending bills ---------------------------- */
  const pendingInHorizon = entries.filter(
    (e) => e.status === 'Pendente' && dayIndex(e.dataVencimento ?? e.data) >= 0
  );
  const receivables = pendingInHorizon.filter((e) => e.tipo === 'Entrada');
  const payables = pendingInHorizon.filter((e) => e.tipo === 'Saida');

  receivables.forEach((e) => {
    inC[dayIndex(e.dataVencimento ?? e.data)] += e.valor;
  });
  payables.forEach((e) => {
    const i = dayIndex(e.dataVencimento ?? e.data);
    outC[i] += e.valor;
    bills[i].push({ descricao: e.descricao, valor: e.valor });
  });

  const receivablesTotal = sum(receivables, (e) => e.valor);
  const payablesTotal = sum(payables, (e) => e.valor);
  const payablesNonParts = sum(
    payables.filter((e) => e.categoria !== PARTS_PURCHASE_CATEGORY),
    (e) => e.valor
  );

  /* ---------------------------- Service orders ---------------------------- */
  const activeOS = serviceOrders.filter((os) =>
    ACTIVE_OS_STATUSES.includes(os.status)
  );
  const activeOSInHorizon = activeOS.filter(
    (os) => dayIndex(os.dataPrevisaoEntrega) >= 0
  );
  activeOSInHorizon.forEach((os) => {
    inC[dayIndex(os.dataPrevisaoEntrega)] += calculateOSBreakdown(os).totalGeral;
  });
  const activeOSTotal = sum(
    activeOSInHorizon,
    (os) => calculateOSBreakdown(os).totalGeral
  );

  const quotes = serviceOrders.filter((os) => os.status === 'Orçamento');
  const quotesTotal = sum(quotes, (os) => calculateOSBreakdown(os).totalGeral);
  const quotesWeighted = (quotesTotal * settings.approvalRate) / 100;
  spread(inE, quotesWeighted);

  /* --------------------------- Historical average ------------------------- */
  const settled = entries.filter((e) => e.status === 'Pago');
  const windowStart = shiftISODate(todayISO, -(HISTORY_WINDOW_DAYS - 1));
  const earliest = settled.reduce<string | null>(
    (min, e) => (min === null || e.data < min ? e.data : min),
    null
  );
  const historyDays = earliest
    ? Math.min(
        HISTORY_WINDOW_DAYS,
        Math.max(
          MIN_HISTORY_DAYS,
          countDaysInclusive(earliest > windowStart ? earliest : windowStart, todayISO)
        )
      )
    : HISTORY_WINDOW_DAYS;
  const inWindow = settled.filter(
    (e) => e.data >= windowStart && e.data <= todayISO
  );
  const avgIncomeDaily =
    sum(inWindow.filter((e) => e.tipo === 'Entrada'), (e) => e.valor) /
    historyDays;
  const avgOtherExpenseDaily =
    sum(
      inWindow.filter(
        (e) => e.tipo === 'Saida' && e.categoria !== PARTS_PURCHASE_CATEGORY
      ),
      (e) => e.valor
    ) / historyDays;

  // The average already represents typical revenue/expenses, so known items
  // are subtracted from it instead of added on top (avoids counting twice).
  const newServices = Math.max(
    0,
    avgIncomeDaily * days - activeOSTotal - quotesWeighted
  );
  spread(inE, newServices);

  const otherExpenses = Math.max(0, avgOtherExpenseDaily * days - payablesNonParts);
  spread(outE, otherExpenses);

  /* -------------------------------- Parts --------------------------------- */
  const demand = new Map<string, number>();
  activeOS.forEach((os) =>
    os.pecas.forEach((p) =>
      demand.set(p.pecaId, (demand.get(p.pecaId) ?? 0) + p.quantidade)
    )
  );

  const restockParts: ForecastPartNeed[] = [];
  const osPartsShortfall: ForecastPartNeed[] = [];
  parts.forEach((part) => {
    const afterOS = part.quantidade - (demand.get(part.id) ?? 0);
    if (afterOS < 0) {
      const quantity = -afterOS;
      osPartsShortfall.push({ part, quantity, cost: quantity * part.precoCusto });
    }
    const remaining = Math.max(0, afterOS);
    if (remaining <= part.estoqueMinimo) {
      const target = Math.ceil(part.estoqueMinimo * settings.restockMultiplier);
      const quantity = target - remaining;
      if (quantity > 0) {
        restockParts.push({ part, quantity, cost: quantity * part.precoCusto });
      }
    }
  });
  restockParts.sort((a, b) => b.cost - a.cost);
  const restockTotal = sum(restockParts, (p) => p.cost);
  const osPartsTotal = sum(osPartsShortfall, (p) => p.cost);
  outC[0] += restockTotal + osPartsTotal; // needed right away

  /* -------------------------------- Lines --------------------------------- */
  const incomeLines: ForecastLine[] = [
    {
      key: 'receber',
      label: 'Contas a receber',
      detail: `${plural(receivables.length, 'lançamento pendente', 'lançamentos pendentes')} com vencimento no período`,
      amount: receivablesTotal,
      kind: 'confirmado',
    },
    {
      key: 'os',
      label: 'OS em andamento',
      detail: `${plural(activeOSInHorizon.length, 'OS', 'OS')} · entram na data prevista de entrega`,
      amount: activeOSTotal,
      kind: 'confirmado',
    },
    {
      key: 'orcamentos',
      label: 'Orçamentos em aberto',
      detail: `${plural(quotes.length, 'orçamento', 'orçamentos')} somando ${formatBRL(quotesTotal)} × taxa de aprovação`,
      amount: quotesWeighted,
      kind: 'estimado',
      tagOverride: `${settings.approvalRate}%`,
    },
    {
      key: 'novos',
      label: 'Novos serviços (média)',
      detail: `Média dos últimos ${historyDays} dias × ${days} dias, descontando as OS já contadas`,
      amount: newServices,
      kind: 'estimado',
    },
  ];

  const expenseLines: ForecastLine[] = [
    {
      key: 'pagar',
      label: 'Contas a pagar',
      detail: `${plural(payables.length, 'conta pendente', 'contas pendentes')} com vencimento no período`,
      amount: payablesTotal,
      kind: 'confirmado',
    },
    {
      key: 'reposicao',
      label: 'Reposição de estoque',
      detail: `${plural(restockParts.length, 'peça', 'peças')} no mínimo ou abaixo · repor até ${formatMultiplier(settings.restockMultiplier)} o mínimo`,
      amount: restockTotal,
      kind: 'confirmado',
    },
    {
      key: 'pecas-os',
      label: 'Peças para OS abertas',
      detail:
        osPartsShortfall.length > 0
          ? `${plural(osPartsShortfall.length, 'peça', 'peças')} que as OS vão usar e não há em estoque`
          : 'O estoque atual atende todas as OS abertas',
      amount: osPartsTotal,
      kind: 'confirmado',
    },
    {
      key: 'outras',
      label: 'Outras despesas (média)',
      detail: `Média dos últimos ${historyDays} dias, sem compras de peças (já contadas acima)`,
      amount: otherExpenses,
      kind: 'estimado',
    },
  ];

  const lineTotals = (lines: ForecastLine[]) => {
    const confirmed = sum(
      lines.filter((l) => l.kind === 'confirmado'),
      (l) => l.amount
    );
    const total = sum(lines, (l) => l.amount);
    return { total, confirmed, estimated: total - confirmed };
  };
  const income = lineTotals(incomeLines);
  const expense = lineTotals(expenseLines);

  /* ------------------------ Balances & week buckets ----------------------- */
  const currentBalance =
    openingBalance +
    sum(settled, (e) => (e.tipo === 'Entrada' ? e.valor : -e.valor));

  let balance = currentBalance;
  let lowestBalance = currentBalance;
  let lowestBalanceDate = start;
  const dailyBalance: number[] = [];
  for (let i = 0; i < days; i++) {
    balance += inC[i] + inE[i] - outC[i] - outE[i];
    dailyBalance.push(balance);
    if (balance < lowestBalance) {
      lowestBalance = balance;
      lowestBalanceDate = shiftISODate(start, i);
    }
  }

  // 7-day buckets; a remainder of up to 3 days joins the last week
  let weekCount = Math.ceil(days / 7);
  const remainder = days % 7;
  if (weekCount > 1 && remainder > 0 && remainder <= 3) weekCount -= 1;

  const weeks: ForecastWeek[] = [];
  for (let w = 0; w < weekCount; w++) {
    const from = w * 7;
    const to = w === weekCount - 1 ? days - 1 : from + 6;
    const slice = (arr: number[]) =>
      arr.slice(from, to + 1).reduce((a, b) => a + b, 0);
    weeks.push({
      key: `w${w}`,
      start: shiftISODate(start, from),
      end: shiftISODate(start, to),
      inConfirmed: slice(inC),
      inEstimated: slice(inE),
      outConfirmed: slice(outC),
      outEstimated: slice(outE),
      balanceAtEnd: dailyBalance[to],
      mainBills: bills
        .slice(from, to + 1)
        .flat()
        .sort((a, b) => b.valor - a.valor)
        .slice(0, 2)
        .map((b) => b.descricao),
    });
  }

  const last30Start = shiftISODate(todayISO, -29);
  const last30Profit = sum(
    settled.filter((e) => e.data >= last30Start && e.data <= todayISO),
    (e) => (e.tipo === 'Entrada' ? e.valor : -e.valor)
  );

  return {
    start,
    end,
    incomeLines,
    expenseLines,
    income,
    expense,
    profit: income.total - expense.total,
    last30Profit,
    currentBalance,
    projectedBalance: dailyBalance[days - 1] ?? currentBalance,
    lowestBalance,
    lowestBalanceDate,
    weeks,
    restockParts,
    osPartsShortfall,
  };
}

function formatMultiplier(value: number) {
  return `${String(value).replace('.', ',')}×`;
}
