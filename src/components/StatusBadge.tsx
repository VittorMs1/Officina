import { OSStatus } from '../types';

interface OSStatusBadgeProps {
  status: OSStatus;
}

const OS_STATUS_STYLES: Record<OSStatus, string> = {
  Orçamento: 'bg-violet-50 text-violet-700 border-violet-200',
  Aberta: 'bg-blue-50 text-blue-700 border-blue-200',
  'Em Andamento': 'bg-amber-50 text-amber-700 border-amber-200',
  'Aguardando Peça': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Fechada: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

export function OSStatusBadge({ status }: OSStatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 text-xs font-medium rounded-md border whitespace-nowrap shrink-0 ${OS_STATUS_STYLES[status]}`}
    >
      {status}
    </span>
  );
}

interface StockLevelBadgeProps {
  quantidade: number;
  estoqueMinimo: number;
}

export function StockLevelBadge({
  quantidade,
  estoqueMinimo,
}: StockLevelBadgeProps) {
  if (quantidade === 0) {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 text-xs font-medium rounded-md border bg-red-50 text-red-700 border-red-200 whitespace-nowrap shrink-0">
        Sem estoque
      </span>
    );
  }
  if (quantidade <= estoqueMinimo) {
    const isCritical = quantidade <= Math.max(1, Math.floor(estoqueMinimo / 2));
    return (
      <span
        className={`inline-flex items-center px-2.5 py-0.5 text-xs font-medium rounded-md border whitespace-nowrap shrink-0 ${
          isCritical
            ? 'bg-red-50 text-red-700 border-red-200'
            : 'bg-amber-50 text-amber-700 border-amber-200'
        }`}
      >
        {isCritical ? 'Crítico' : 'Estoque baixo'}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 text-xs font-medium rounded-md border bg-emerald-50 text-emerald-700 border-emerald-200 whitespace-nowrap shrink-0">
      Normal
    </span>
  );
}
