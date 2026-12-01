import { CashClosing, FinancialEntry } from '../types';
import { formatDateBR, getTodayISO } from './format';
import {
  Cell,
  SheetSpec,
  XS,
  buildXlsx,
  cellRef,
  excelDate,
} from './xlsx';
import { downloadBlob } from './download';

export interface FinanceExportInput {
  /** Entries currently shown in the ledger (period + tab + filters). */
  entries: FinancialEntry[];
  /** Every entry — used for cash balance and open accounts. */
  allEntries: FinancialEntry[];
  cashClosings: CashClosing[];
  openingBalance: number;
  workshopName: string;
  /** e.g. "02/11/2026 a 01/12/2026" */
  periodLabel: string;
  periodStart: string;
  periodEnd: string;
  /** Extra filters applied on screen (tab, payment method, search). */
  filtersLabel: string[];
}

const money = (v: number, s: number = XS.money): Cell => ({
  v: Math.round(v * 100) / 100,
  s,
});
const date = (iso?: string): Cell =>
  iso ? { v: excelDate(iso), s: XS.date } : { v: '', s: XS.text };
const text = (v: string, s: number = XS.text): Cell => ({ v, s });
const header = (labels: string[]): Cell[] =>
  labels.map((l) => ({ v: l, s: XS.header }));

function statusOf(e: FinancialEntry, todayISO: string) {
  if (e.status === 'Pago') {
    return e.tipo === 'Entrada'
      ? { label: 'Recebido', s: XS.textGreen }
      : { label: 'Pago', s: XS.text };
  }
  if (e.dataVencimento && e.dataVencimento < todayISO) {
    return { label: 'Vencida', s: XS.textRed };
  }
  return {
    label: e.tipo === 'Entrada' ? 'A receber' : 'A pagar',
    s: XS.textAmber,
  };
}

function nowLabel(): string {
  const d = new Date();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${formatDateBR(getTodayISO())} às ${hh}:${mm}`;
}

function groupSum(
  entries: FinancialEntry[],
  key: (e: FinancialEntry) => string
): Array<{ name: string; total: number; count: number }> {
  const map = new Map<string, { total: number; count: number }>();
  entries.forEach((e) => {
    const k = key(e) || 'Não informado';
    const cur = map.get(k) ?? { total: 0, count: 0 };
    cur.total += e.valor;
    cur.count += 1;
    map.set(k, cur);
  });
  return Array.from(map.entries())
    .map(([name, v]) => ({ name, ...v }))
    .sort((a, b) => b.total - a.total);
}

/* -------------------------------------------------------------------------- */
/*                                 Resumo                                     */
/* -------------------------------------------------------------------------- */

function buildSummarySheet(input: FinanceExportInput, todayISO: string): SheetSpec {
  const { entries, allEntries, openingBalance } = input;
  const rows: Cell[][] = [];
  const merges: string[] = [];
  const next = () => rows.length + 1;

  rows.push([text('Relatório Financeiro', XS.title)]);
  merges.push('A1:D1');
  rows.push([text(input.workshopName || 'GestorAuto', XS.subtitle)]);
  rows.push([
    text(`Período: ${input.periodLabel}  ·  Gerado em ${nowLabel()}`, XS.subtitle),
  ]);
  if (input.filtersLabel.length > 0) {
    rows.push([
      text(`Filtros aplicados: ${input.filtersLabel.join(' · ')}`, XS.subtitle),
    ]);
  }
  rows.push([]);

  // ---- Period overview (from the exported entries) ----
  const settled = entries.filter((e) => e.status === 'Pago');
  const entradas = settled
    .filter((e) => e.tipo === 'Entrada')
    .reduce((s, e) => s + e.valor, 0);
  const saidas = settled
    .filter((e) => e.tipo === 'Saida')
    .reduce((s, e) => s + e.valor, 0);
  const resultado = entradas - saidas;

  rows.push([text('Visão geral do período', XS.section)]);
  rows.push(header(['Indicador', 'Valor']));
  rows.push([text('Entradas recebidas', XS.label), money(entradas, XS.moneyGreen)]);
  rows.push([text('Saídas pagas', XS.label), money(saidas, XS.moneyRed)]);
  const entradasRow = next() - 2;
  const saidasRow = next() - 1;
  rows.push([
    text('Resultado (entradas − saídas)', XS.totalLabel),
    {
      f: `B${entradasRow}-B${saidasRow}`,
      v: Math.round(resultado * 100) / 100,
      s: XS.totalMoney,
    },
  ]);
  rows.push([
    text('Margem do período', XS.label),
    { v: entradas > 0 ? resultado / entradas : 0, s: XS.percent },
  ]);
  rows.push([
    text('Lançamentos no relatório', XS.label),
    { v: entries.length, s: XS.integer },
  ]);
  rows.push([]);

  // ---- Cash position & open accounts (all dates) ----
  const allSettled = allEntries.filter((e) => e.status === 'Pago');
  const saldoAtual =
    openingBalance +
    allSettled
      .filter((e) => e.tipo === 'Entrada')
      .reduce((s, e) => s + e.valor, 0) -
    allSettled
      .filter((e) => e.tipo === 'Saida')
      .reduce((s, e) => s + e.valor, 0);
  const pending = allEntries.filter((e) => e.status === 'Pendente');
  const aReceber = pending
    .filter((e) => e.tipo === 'Entrada')
    .reduce((s, e) => s + e.valor, 0);
  const aPagar = pending
    .filter((e) => e.tipo === 'Saida')
    .reduce((s, e) => s + e.valor, 0);
  const vencidas = pending.filter(
    (e) => e.dataVencimento && e.dataVencimento < todayISO
  ).length;

  rows.push([text('Posição atual (todas as datas)', XS.section)]);
  rows.push(header(['Indicador', 'Valor']));
  rows.push([text('Saldo atual em caixa', XS.totalLabel), money(saldoAtual, XS.totalMoney)]);
  rows.push([text('Contas a receber em aberto', XS.label), money(aReceber, XS.moneyGreen)]);
  rows.push([text('Contas a pagar em aberto', XS.label), money(aPagar, XS.moneyRed)]);
  rows.push([
    text('Saldo projetado (caixa + receber − pagar)', XS.label),
    money(saldoAtual + aReceber - aPagar),
  ]);
  rows.push([
    text('Contas vencidas', XS.label),
    { v: vencidas, s: vencidas > 0 ? XS.textRed : XS.integer },
  ]);
  rows.push([]);

  // ---- Breakdown tables ----
  const breakdown = (
    title: string,
    firstCol: string,
    data: Array<{ name: string; total: number; count: number }>,
    moneyStyle: number
  ) => {
    rows.push([text(title, XS.section)]);
    rows.push(header([firstCol, 'Valor', '% do total', 'Qtd.']));
    if (data.length === 0) {
      rows.push([text('Sem lançamentos no período', XS.text), text('', XS.text), text('', XS.text), text('', XS.text)]);
      rows.push([]);
      return;
    }
    const first = next();
    const total = data.reduce((s, d) => s + d.total, 0);
    data.forEach((d) => {
      rows.push([
        text(d.name),
        money(d.total, moneyStyle),
        { v: total > 0 ? d.total / total : 0, s: XS.percent },
        { v: d.count, s: XS.integer },
      ]);
    });
    const last = next() - 1;
    rows.push([
      text('Total', XS.totalLabel),
      { f: `SUM(B${first}:B${last})`, v: Math.round(total * 100) / 100, s: XS.totalMoney },
      { v: 1, s: XS.percent },
      {
        f: `SUM(D${first}:D${last})`,
        v: data.reduce((s, d) => s + d.count, 0),
        s: XS.totalInteger,
      },
    ]);
    rows.push([]);
  };

  const settledIn = settled.filter((e) => e.tipo === 'Entrada');
  const settledOut = settled.filter((e) => e.tipo === 'Saida');

  breakdown(
    'Recebimentos por forma de pagamento',
    'Forma de pagamento',
    groupSum(settledIn, (e) => e.formaPagamento),
    XS.moneyGreen
  );
  breakdown(
    'Receitas por categoria',
    'Categoria',
    groupSum(settledIn, (e) => e.categoria),
    XS.moneyGreen
  );
  breakdown(
    'Despesas por categoria',
    'Categoria',
    groupSum(settledOut, (e) => e.categoria),
    XS.moneyRed
  );

  rows.push([
    text(
      'Valores de "Visão geral" e das tabelas consideram apenas lançamentos já pagos/recebidos. ' +
        'Contas pendentes aparecem na aba "Contas em Aberto".',
      XS.note
    ),
  ]);
  merges.push(`A${rows.length}:D${rows.length}`);

  return {
    name: 'Resumo',
    cols: [44, 20, 13, 9],
    rows,
    merges,
    showGridLines: false,
  };
}

/* -------------------------------------------------------------------------- */
/*                               Lançamentos                                  */
/* -------------------------------------------------------------------------- */

function buildLedgerSheet(input: FinanceExportInput, todayISO: string): SheetSpec {
  const rows: Cell[][] = [];
  const merges: string[] = ['A1:J1', 'A2:J2'];

  rows.push([text('Extrato de Lançamentos', XS.title)]);
  rows.push([
    text(
      `${input.workshopName || 'GestorAuto'}  ·  Período: ${input.periodLabel}` +
        (input.filtersLabel.length ? `  ·  ${input.filtersLabel.join(' · ')}` : ''),
      XS.subtitle
    ),
  ]);
  rows.push([]);
  rows.push(
    header([
      'Data',
      'Vencimento',
      'Tipo',
      'Situação',
      'Categoria',
      'Forma de pagamento',
      'OS',
      'Descrição',
      'Entrada (R$)',
      'Saída (R$)',
    ])
  );
  const headerRow = rows.length;

  const sorted = [...input.entries].sort((a, b) =>
    a.data === b.data ? a.id.localeCompare(b.id) : a.data.localeCompare(b.data)
  );

  if (sorted.length === 0) {
    rows.push([text('Nenhum lançamento no período selecionado.')]);
    merges.push(`A${rows.length}:J${rows.length}`);
    return { name: 'Lançamentos', cols: LEDGER_COLS, rows, merges, freezeRows: headerRow };
  }

  const first = headerRow + 1;
  sorted.forEach((e) => {
    const isIn = e.tipo === 'Entrada';
    const st = statusOf(e, todayISO);
    rows.push([
      date(e.data),
      date(e.dataVencimento),
      text(isIn ? 'Entrada' : 'Saída', isIn ? XS.textGreen : XS.textRed),
      text(st.label, st.s),
      text(e.categoria),
      text(e.formaPagamento),
      text(e.osNumero ?? ''),
      text(e.descricao),
      isIn ? money(e.valor, XS.moneyGreen) : text('', XS.money),
      isIn ? text('', XS.money) : money(e.valor, XS.moneyRed),
    ]);
  });
  const last = first + sorted.length - 1;

  const round = (v: number) => Math.round(v * 100) / 100;
  const totalIn = sorted.filter((e) => e.tipo === 'Entrada').reduce((s, e) => s + e.valor, 0);
  const totalOut = sorted.filter((e) => e.tipo === 'Saida').reduce((s, e) => s + e.valor, 0);
  const pad = () => Array.from({ length: 7 }, () => text('', XS.totalLabel));

  rows.push([]);
  const totalRow = rows.length + 1;
  rows.push([
    text('Totais', XS.totalLabel),
    ...pad(),
    { f: `SUBTOTAL(9,I${first}:I${last})`, v: round(totalIn), s: XS.totalMoney },
    { f: `SUBTOTAL(9,J${first}:J${last})`, v: round(totalOut), s: XS.totalMoney },
  ]);
  merges.push(`A${totalRow}:H${totalRow}`);
  const resultRow = rows.length + 1;
  rows.push([
    text('Resultado da lista (entradas − saídas, inclui pendentes)', XS.totalLabel),
    ...pad(),
    {
      f: `I${totalRow}-J${totalRow}`,
      v: round(totalIn - totalOut),
      s: XS.totalMoney,
    },
    text('', XS.totalLabel),
  ]);
  merges.push(`A${resultRow}:H${resultRow}`, `I${resultRow}:J${resultRow}`);

  rows.push([]);
  rows.push([
    text(
      'Os totais respeitam os filtros: use as setas do cabeçalho para ver só entradas, ' +
        'saídas, uma categoria ou uma forma de pagamento. Contas pendentes estão incluídas ' +
        '(coluna Situação) — o detalhe delas fica na aba "Contas em Aberto".',
      XS.note
    ),
  ]);
  merges.push(`A${rows.length}:J${rows.length}`);

  return {
    name: 'Lançamentos',
    cols: LEDGER_COLS,
    rows,
    merges,
    freezeRows: headerRow,
    autoFilter: `A${headerRow}:${cellRef(9, last)}`,
  };
}

const LEDGER_COLS = [12, 12, 10, 12, 22, 20, 12, 46, 15, 15];

/* -------------------------------------------------------------------------- */
/*                             Contas em aberto                               */
/* -------------------------------------------------------------------------- */

function buildOpenAccountsSheet(input: FinanceExportInput, todayISO: string): SheetSpec {
  const rows: Cell[][] = [];
  const merges: string[] = ['A1:I1', 'A2:I2'];
  const cols = [13, 12, 46, 22, 20, 12, 15, 11, 22];

  rows.push([text('Contas em Aberto', XS.title)]);
  rows.push([
    text(
      `${input.workshopName || 'GestorAuto'}  ·  Posição em ${formatDateBR(todayISO)} (todas as datas)`,
      XS.subtitle
    ),
  ]);
  rows.push([]);
  rows.push(
    header([
      'Vencimento',
      'Tipo',
      'Descrição',
      'Categoria',
      'Forma de pagamento',
      'OS',
      'Valor (R$)',
      'Dias em atraso',
      'Situação',
    ])
  );
  const headerRow = rows.length;

  const pending = input.allEntries
    .filter((e) => e.status === 'Pendente')
    .sort((a, b) =>
      (a.dataVencimento ?? a.data).localeCompare(b.dataVencimento ?? b.data)
    );

  if (pending.length === 0) {
    rows.push([text('Nenhuma conta pendente.')]);
    merges.push(`A${rows.length}:I${rows.length}`);
    return { name: 'Contas em Aberto', cols, rows, merges, freezeRows: headerRow };
  }

  const today = excelDate(todayISO);
  const first = headerRow + 1;
  pending.forEach((e) => {
    const isIn = e.tipo === 'Entrada';
    const due = e.dataVencimento ?? e.data;
    const diff = today - excelDate(due); // > 0 = overdue
    let situacao: Cell;
    if (diff > 0) situacao = text(`Vencida há ${diff} dia(s)`, XS.textRed);
    else if (diff === 0) situacao = text('Vence hoje', XS.textAmber);
    else situacao = text(`Vence em ${-diff} dia(s)`, XS.text);

    rows.push([
      date(due),
      text(isIn ? 'A receber' : 'A pagar', isIn ? XS.textGreen : XS.textRed),
      text(e.descricao),
      text(e.categoria),
      text(e.formaPagamento),
      text(e.osNumero ?? ''),
      money(e.valor, isIn ? XS.moneyGreen : XS.moneyRed),
      { v: Math.max(diff, 0), s: diff > 0 ? XS.textRed : XS.integer },
      situacao,
    ]);
  });
  const last = first + pending.length - 1;

  const sumOf = (tipo: FinancialEntry['tipo']) =>
    Math.round(
      pending.filter((e) => e.tipo === tipo).reduce((s, e) => s + e.valor, 0) * 100
    ) / 100;

  rows.push([]);
  const pad = Array.from({ length: 5 }, () => text('', XS.totalLabel));
  const receberRow = rows.length + 1;
  rows.push([
    text('Total a receber', XS.totalLabel),
    ...pad,
    { f: `SUMIF(B${first}:B${last},"A receber",G${first}:G${last})`, v: sumOf('Entrada'), s: XS.totalMoney },
  ]);
  merges.push(`A${receberRow}:F${receberRow}`);
  const pagarRow = rows.length + 1;
  rows.push([
    text('Total a pagar', XS.totalLabel),
    ...pad,
    { f: `SUMIF(B${first}:B${last},"A pagar",G${first}:G${last})`, v: sumOf('Saida'), s: XS.totalMoney },
  ]);
  merges.push(`A${pagarRow}:F${pagarRow}`);
  const saldoRow = rows.length + 1;
  rows.push([
    text('Diferença (receber − pagar)', XS.totalLabel),
    ...pad,
    {
      f: `G${receberRow}-G${pagarRow}`,
      v: Math.round((sumOf('Entrada') - sumOf('Saida')) * 100) / 100,
      s: XS.totalMoney,
    },
  ]);
  merges.push(`A${saldoRow}:F${saldoRow}`);

  return {
    name: 'Contas em Aberto',
    cols,
    rows,
    merges,
    freezeRows: headerRow,
    autoFilter: `A${headerRow}:${cellRef(8, last)}`,
  };
}

/* -------------------------------------------------------------------------- */
/*                           Fechamentos de caixa                             */
/* -------------------------------------------------------------------------- */

function buildClosingsSheet(input: FinanceExportInput): SheetSpec | null {
  const closings = input.cashClosings
    .filter(
      (c) =>
        (!input.periodStart || c.data >= input.periodStart) &&
        (!input.periodEnd || c.data <= input.periodEnd)
    )
    .sort((a, b) => a.data.localeCompare(b.data));
  if (closings.length === 0) return null;

  const rows: Cell[][] = [];
  const merges: string[] = ['A1:H1', 'A2:H2'];

  rows.push([text('Fechamentos de Caixa', XS.title)]);
  rows.push([
    text(`${input.workshopName || 'GestorAuto'}  ·  Período: ${input.periodLabel}`, XS.subtitle),
  ]);
  rows.push([]);
  rows.push(
    header([
      'Data',
      'Responsável',
      'Forma de pagamento',
      'Esperado (R$)',
      'Contado (R$)',
      'Diferença (R$)',
      'Fundo de troco (R$)',
      'Observação',
    ])
  );
  const headerRow = rows.length;
  const first = headerRow + 1;

  closings.forEach((c) => {
    c.itens.forEach((item, idx) => {
      const r = rows.length + 1;
      const diff = Math.round((item.contado - item.esperado) * 100) / 100;
      rows.push([
        date(c.data),
        text(c.responsavel),
        text(item.forma),
        money(item.esperado),
        money(item.contado),
        {
          f: `E${r}-D${r}`,
          v: diff,
          s: diff < 0 ? XS.moneyRed : diff > 0 ? XS.moneyGreen : XS.money,
        },
        idx === 0 ? money(c.fundoTroco) : text('', XS.money),
        text(idx === 0 ? c.observacao ?? '' : ''),
      ]);
    });
  });
  const last = rows.length;

  rows.push([]);
  const totalRow = rows.length + 1;
  rows.push([
    text('Totais', XS.totalLabel),
    text('', XS.totalLabel),
    text('', XS.totalLabel),
    { f: `SUBTOTAL(9,D${first}:D${last})`, s: XS.totalMoney },
    { f: `SUBTOTAL(9,E${first}:E${last})`, s: XS.totalMoney },
    { f: `SUBTOTAL(9,F${first}:F${last})`, s: XS.totalMoney },
  ]);
  merges.push(`A${totalRow}:C${totalRow}`);

  return {
    name: 'Fechamentos de Caixa',
    cols: [12, 20, 20, 15, 15, 15, 17, 40],
    rows,
    merges,
    freezeRows: headerRow,
    autoFilter: `A${headerRow}:H${last}`,
  };
}

/* -------------------------------------------------------------------------- */
/*                                  Export                                    */
/* -------------------------------------------------------------------------- */

export function exportFinanceToExcel(input: FinanceExportInput): void {
  const todayISO = getTodayISO();
  const sheets: SheetSpec[] = [
    buildSummarySheet(input, todayISO),
    buildLedgerSheet(input, todayISO),
    buildOpenAccountsSheet(input, todayISO),
  ];
  const closings = buildClosingsSheet(input);
  if (closings) sheets.push(closings);

  const suffix =
    input.periodStart && input.periodEnd
      ? `${input.periodStart}_a_${input.periodEnd}`
      : todayISO;

  downloadBlob(
    buildXlsx(sheets, 'Relatório Financeiro'),
    `relatorio-financeiro-${suffix}.xlsx`
  );
}
