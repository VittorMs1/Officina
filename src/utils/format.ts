import { ServiceOrder } from '../types';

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

export function calculateOSBreakdown(os: Pick<ServiceOrder, 'servicos' | 'pecas'>) {
  const totalServicos = os.servicos.reduce((sum, s) => sum + s.valor, 0);
  const totalPecas = os.pecas.reduce(
    (sum, p) => sum + p.quantidade * p.valorUnitario,
    0
  );
  return {
    totalServicos,
    totalPecas,
    totalGeral: totalServicos + totalPecas,
  };
}

export function normalizePlate(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7);
}
