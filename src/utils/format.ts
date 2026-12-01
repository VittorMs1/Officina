import {
  Client,
  FinanceMethod,
  FinancialEntry,
  OSInstallment,
  Part,
  ServiceOrder,
  Vehicle,
  WorkshopProfile,
} from '../types';

const brlFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

const numberFormatter = new Intl.NumberFormat('pt-BR');

export function formatBRL(value: number): string {
  return brlFormatter.format(value);
}

export function formatNumberBR(value: number): string {
  return numberFormatter.format(value);
}

export function formatDateBR(isoDate: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Converts a "YYYY-MM-DD" string into a local Date (no timezone shift). */
export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shiftISODate(iso: string, days: number): string {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

/** Inclusive number of days between two ISO dates (start..end). */
export function countDaysInclusive(startISO: string, endISO: string): number {
  const ms = parseISODate(endISO).getTime() - parseISODate(startISO).getTime();
  return Math.round(ms / 86_400_000) + 1;
}

/** Empty start/end means "no limit" on that side. */
export function isWithinRange(
  iso: string | undefined,
  startISO: string,
  endISO: string
): boolean {
  if (!iso) return false;
  if (startISO && iso < startISO) return false;
  if (endISO && iso > endISO) return false;
  return true;
}

export function calculateOSBreakdown(
  os: Pick<ServiceOrder, 'servicos' | 'pecas' | 'desconto'>
) {
  const totalServicos = os.servicos.reduce((sum, s) => sum + s.valor, 0);
  const totalPecas = os.pecas.reduce(
    (sum, p) => sum + p.quantidade * p.valorUnitario,
    0
  );
  const subtotal = totalServicos + totalPecas;
  const desconto = Math.min(Math.max(0, os.desconto ?? 0), subtotal);
  return {
    totalServicos,
    totalPecas,
    subtotal,
    desconto,
    totalGeral: subtotal - desconto,
  };
}

export function normalizePlate(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7);
}

export function getVehicleMaintenanceAlert(
  vehicle: Vehicle
): 'vencida' | 'proxima' | 'ok' | null {
  if (!vehicle.proximaRevisaoKm && !vehicle.proximaRevisaoData) return null;
  const today = getTodayISO();
  const soonDate = addDaysISO(15);

  const kmOverdue =
    vehicle.proximaRevisaoKm !== undefined &&
    vehicle.kmAtual >= vehicle.proximaRevisaoKm;
  const dateOverdue =
    Boolean(vehicle.proximaRevisaoData) &&
    (vehicle.proximaRevisaoData as string) < today;

  if (kmOverdue || dateOverdue) return 'vencida';

  const kmSoon =
    vehicle.proximaRevisaoKm !== undefined &&
    vehicle.proximaRevisaoKm - vehicle.kmAtual <= 1000;
  const dateSoon =
    Boolean(vehicle.proximaRevisaoData) &&
    (vehicle.proximaRevisaoData as string) <= soonDate;

  if (kmSoon || dateSoon) return 'proxima';
  return 'ok';
}

export function copyTextToClipboard(text: string): Promise<void> {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(text).catch(() => {
      fallbackCopy(text);
    });
  }
  fallbackCopy(text);
  return Promise.resolve();
}

function fallbackCopy(text: string) {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand('copy');
  document.body.removeChild(textarea);
}

export function buildWhatsAppOSMessage(
  os: ServiceOrder,
  client?: Client,
  workshop?: WorkshopProfile
): string {
  const vehicle = client?.veiculos.find((v) => v.id === os.veiculoId);
  const { totalServicos, totalPecas, subtotal, desconto, totalGeral } =
    calculateOSBreakdown(os);

  const titulo =
    os.status === 'Fechada'
      ? 'RECIBO DE SERVIÇOS'
      : os.status === 'Orçamento'
        ? 'ORÇAMENTO PARA APROVAÇÃO'
        : 'ORDEM DE SERVIÇO';

  const lines: string[] = [
    ...(workshop?.nome ? [`*${workshop.nome}*`] : []),
    `${titulo} — *${os.numero}*`,
    `Data: ${formatDateBR(os.dataAbertura)}`,
  ];

  if (os.dataPrevisaoEntrega && os.status !== 'Fechada') {
    lines.push(`Previsão de entrega: *${formatDateBR(os.dataPrevisaoEntrega)}*`);
  }

  lines.push(
    ``,
    `*Cliente:* ${client?.nome ?? '—'}`,
    `*Veículo:* ${
      vehicle
        ? `${vehicle.marca} ${vehicle.modelo} (${vehicle.ano}) · Placa ${vehicle.placa}`
        : '—'
    }`
  );

  if (os.kmEntrada !== undefined || os.nivelCombustivel) {
    const checkParts: string[] = [];
    if (os.kmEntrada !== undefined) {
      checkParts.push(`KM: ${formatNumberBR(os.kmEntrada)} km`);
    }
    if (os.nivelCombustivel) {
      checkParts.push(`Combustível: ${os.nivelCombustivel}`);
    }
    lines.push(`*Entrada:* ${checkParts.join(' | ')}`);
  }

  lines.push(``, `*Diagnóstico / Serviço:*`, os.descricaoProblema);

  if (os.servicos.length > 0) {
    lines.push(``, `*Serviços (Mão de Obra):*`);
    os.servicos.forEach((s) => {
      lines.push(`• ${s.descricao}: ${formatBRL(s.valor)}`);
    });
  }

  if (os.pecas.length > 0) {
    lines.push(``, `*Peças e Insumos:*`);
    os.pecas.forEach((p) => {
      lines.push(
        `• ${p.quantidade}x ${p.nome}: ${formatBRL(p.quantidade * p.valorUnitario)}`
      );
    });
  }

  lines.push(``, `Subtotal Serviços: ${formatBRL(totalServicos)}`);
  if (totalPecas > 0) {
    lines.push(`Subtotal Peças: ${formatBRL(totalPecas)}`);
  }
  if (desconto > 0) {
    lines.push(`Subtotal: ${formatBRL(subtotal)}`);
    lines.push(`Desconto: - ${formatBRL(desconto)}`);
  }
  lines.push(`*TOTAL: ${formatBRL(totalGeral)}*`);

  if (os.formaPagamento) {
    lines.push(`Forma de pagamento: ${describePayment(os)}`);
  }
  if (os.garantiaDias && os.garantiaDias > 0) {
    lines.push(
      `Garantia: ${os.garantiaDias} dias sobre os serviços executados e peças aplicadas.`
    );
  }

  const contact = [
    workshop?.endereco,
    workshop?.telefone ? `WhatsApp: ${workshop.telefone}` : '',
  ].filter(Boolean);
  if (contact.length > 0) {
    lines.push(``, contact.join(' | '));
  }

  if (os.status === 'Orçamento') {
    lines.push(`Podemos aprovar este orçamento para iniciar o serviço?`);
  } else if (os.status !== 'Fechada') {
    lines.push(`Qualquer dúvida estamos à disposição!`);
  }

  return lines.join('\n');
}

export function exportFinanceToCSV(entries: FinancialEntry[]): void {
  const headers = [
    'Data',
    'Vencimento',
    'Situação',
    'Tipo',
    'Categoria',
    'Forma de Pagamento',
    'OS',
    'Descrição',
    'Valor (R$)',
  ];

  const escapeCell = (val: string) => {
    const clean = val.replace(/"/g, '""');
    return `"${clean}"`;
  };

  const rows = entries.map((e) => [
    formatDateBR(e.data),
    e.dataVencimento ? formatDateBR(e.dataVencimento) : '',
    e.status === 'Pago'
      ? e.tipo === 'Entrada'
        ? 'Recebido'
        : 'Pago'
      : 'Pendente',
    e.tipo === 'Entrada' ? 'Entrada' : 'Saída',
    e.categoria,
    e.formaPagamento,
    e.osNumero ?? '',
    e.descricao,
    (e.tipo === 'Entrada' ? e.valor : -e.valor).toFixed(2).replace('.', ','),
  ]);

  const csvContent =
    '\uFEFF' +
    [headers, ...rows]
      .map((row) => row.map((cell) => escapeCell(cell)).join(';'))
      .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute(
    'download',
    `extrato-financeiro-${getTodayISO()}.csv`
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/* -------------------------------------------------------------------------- */
/*                         OS margin & payment plans                          */
/* -------------------------------------------------------------------------- */

/**
 * Real profit of an OS: total charged minus what the parts cost the shop.
 * Closed OS use the cost frozen at closing; open ones (or older OS closed
 * before costs were frozen) use the part's current cost price.
 */
export function calculateOSMargin(
  os: Pick<ServiceOrder, 'servicos' | 'pecas' | 'desconto'>,
  parts: Part[]
) {
  const { totalGeral } = calculateOSBreakdown(os);
  let custoEstimado = false;
  const custoPecas = os.pecas.reduce((sum, p) => {
    if (p.custoUnitario !== undefined) return sum + p.quantidade * p.custoUnitario;
    custoEstimado = true;
    const current = parts.find((part) => part.id === p.pecaId)?.precoCusto ?? 0;
    return sum + p.quantidade * current;
  }, 0);
  const lucro = totalGeral - custoPecas;
  return {
    totalGeral,
    custoPecas,
    lucro,
    margem: totalGeral > 0 ? (lucro / totalGeral) * 100 : 0,
    custoEstimado,
  };
}

export function formatPercentBR(value: number, digits = 1): string {
  return `${value.toFixed(digits).replace('.', ',')}%`;
}

/** Same day N months later; clamps to the month's last day (31/01 → 28/02). */
export function addMonthsISO(iso: string, months: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const target = new Date(y, m - 1 + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(d, lastDay));
  return toISODate(target);
}

/** Splits `total` into `count` monthly installments; the last absorbs rounding cents. */
export function buildInstallments(
  total: number,
  count: number,
  firstDueISO: string,
  forma: FinanceMethod
): OSInstallment[] {
  if (count <= 0 || total <= 0) return [];
  const base = Math.floor((total / count) * 100) / 100;
  return Array.from({ length: count }, (_, i) => ({
    numero: i + 1,
    valor:
      i === count - 1 ? Math.round((total - base * (count - 1)) * 100) / 100 : base,
    vencimento: addMonthsISO(firstDueISO, i),
    forma,
  }));
}

/** Human-readable payment, e.g. "Entrada R$ 500,00 (PIX) + 3x de R$ 300,00 (Boleto)". */
export function describePayment(
  os: Pick<ServiceOrder, 'formaPagamento' | 'pagamento'>
): string {
  const plan = os.pagamento;
  if (!plan || plan.parcelas.length === 0) return os.formaPagamento ?? '—';

  const parts: string[] = [];
  if (plan.entrada > 0) {
    parts.push(`Entrada ${formatBRL(plan.entrada)} (${plan.formaEntrada})`);
  }
  const first = plan.parcelas[0];
  const allEqual = plan.parcelas.every((p) => Math.abs(p.valor - first.valor) < 0.02);
  const n = plan.parcelas.length;
  const amount = allEqual
    ? `${n}x de ${formatBRL(first.valor)}`
    : `${n}x somando ${formatBRL(plan.parcelas.reduce((s, p) => s + p.valor, 0))}`;
  const label = plan.entrada > 0 ? amount : n === 1 ? `${formatBRL(first.valor)} a prazo` : amount;
  parts.push(`${label} (${first.forma})`);
  return parts.join(' + ');
}
