import { useState } from 'react';
import { AlertCircle, AlertTriangle, Package, RotateCcw, Wallet, X } from 'lucide-react';
import type { CashClosing, FinancialEntry, Part, ServiceOrder } from '../types';
import { formatBRL, formatDateBR } from '../utils/format';

/** Lançamentos gerados pelo fechamento da OS (entrada à vista e parcelas). */
export function isOSClosingEntry(entry: FinancialEntry, os: ServiceOrder): boolean {
  return (
    entry.osNumero === os.numero &&
    entry.tipo === 'Entrada' &&
    entry.categoria === 'Ordem de Serviço'
  );
}

interface ReopenOSModalProps {
  os: ServiceOrder;
  entries: FinancialEntry[];
  parts: Part[];
  cashClosings: CashClosing[];
  onCancel: () => void;
  onConfirm: (motivo: string) => void;
}

export function ReopenOSModal({
  os,
  entries,
  parts,
  cashClosings,
  onCancel,
  onConfirm,
}: ReopenOSModalProps) {
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState('');

  const related = entries
    .filter((e) => isOSClosingEntry(e, os))
    .sort((a, b) => (a.dataVencimento ?? a.data).localeCompare(b.dataVencimento ?? b.data));
  const received = related.filter((e) => e.status === 'Pago');
  const receivedTotal = received.reduce((sum, e) => sum + e.valor, 0);
  const pendingTotal = related
    .filter((e) => e.status === 'Pendente')
    .reduce((sum, e) => sum + e.valor, 0);

  const closedDays = Array.from(
    new Set(
      received
        .map((e) => e.data)
        .filter((day) => cashClosings.some((c) => c.data === day))
    )
  ).sort();

  const returning = os.pecas.map((item) => ({
    item,
    exists: parts.some((p) => p.id === item.pecaId),
  }));
  const missingParts = returning.filter((r) => !r.exists);

  const handleConfirm = () => {
    const text = motivo.trim();
    if (text.length < 3) {
      setError('Informe o motivo da reabertura (fica registrado na OS).');
      return;
    }
    onConfirm(text);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-4">
      <div className="bg-surface border border-slate-200 rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Reabrir <span className="font-mono text-blue-600">{os.numero}</span>?
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              A OS volta para “Em Andamento” e o fechamento é desfeito.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-6 space-y-5 text-sm">
          {/* Estoque */}
          <section>
            <h3 className="text-xs font-semibold text-slate-800 flex items-center gap-1.5 mb-2">
              <Package className="w-4 h-4 text-blue-600" />
              Voltam para o estoque
            </h3>
            {returning.length === 0 ? (
              <p className="text-xs text-slate-500">Nenhuma peça nesta OS.</p>
            ) : (
              <ul className="text-xs text-slate-700 space-y-1">
                {returning.map(({ item, exists }) => (
                  <li key={item.pecaId} className="flex justify-between gap-3">
                    <span className={exists ? '' : 'text-slate-400 line-through'}>
                      {item.nome}
                    </span>
                    <span className="font-mono tabular-nums">+{item.quantidade} un.</span>
                  </li>
                ))}
              </ul>
            )}
            {missingParts.length > 0 && (
              <p className="text-[11px] text-slate-500 mt-1.5">
                Itens riscados foram excluídos do estoque e não serão devolvidos.
              </p>
            )}
          </section>

          {/* Financeiro */}
          <section>
            <h3 className="text-xs font-semibold text-slate-800 flex items-center gap-1.5 mb-2">
              <Wallet className="w-4 h-4 text-blue-600" />
              Saem do financeiro
            </h3>
            {related.length === 0 ? (
              <p className="text-xs text-slate-500">Nenhum lançamento desta OS.</p>
            ) : (
              <ul className="text-xs text-slate-700 space-y-1">
                {related.map((e) => (
                  <li key={e.id} className="flex justify-between gap-3">
                    <span className="min-w-0 truncate">{e.descricao}</span>
                    <span className="shrink-0 text-right">
                      <span className="font-mono tabular-nums">{formatBRL(e.valor)}</span>{' '}
                      <span
                        className={`text-[11px] ${
                          e.status === 'Pago' ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        {e.status === 'Pago'
                          ? `recebido ${formatDateBR(e.data)}`
                          : `a receber ${formatDateBR(e.dataVencimento ?? e.data)}`}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {related.length > 0 && (
              <div className="mt-2 pt-2 border-t border-slate-100 text-xs text-slate-600 flex flex-wrap gap-x-4 gap-y-1">
                <span>
                  Já recebido:{' '}
                  <strong className="font-mono text-slate-900">{formatBRL(receivedTotal)}</strong>
                </span>
                {pendingTotal > 0 && (
                  <span>
                    A receber (cancelado):{' '}
                    <strong className="font-mono text-slate-900">{formatBRL(pendingTotal)}</strong>
                  </span>
                )}
              </div>
            )}
          </section>

          {receivedTotal > 0 && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-px text-amber-600" />
              <div>
                <p>
                  O valor já recebido ({formatBRL(receivedTotal)}) sai do caixa. Ao fechar a OS de
                  novo, o pagamento é lançado outra vez.
                </p>
                {closedDays.length > 0 && (
                  <p className="mt-1">
                    O caixa de {closedDays.map(formatDateBR).join(', ')} já foi fechado contando
                    esse valor. O registro daquele fechamento não muda.
                  </p>
                )}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Motivo da reabertura *
            </label>
            <textarea
              rows={2}
              value={motivo}
              autoFocus
              onChange={(e) => {
                setMotivo(e.target.value);
                setError('');
              }}
              placeholder="Ex.: Fechada por engano, forma de pagamento errada, cliente voltou com o carro…"
              className="w-full px-3 py-2 text-sm bg-surface border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
            {error && (
              <p className="mt-1.5 text-xs text-red-600 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />
                {error}
              </p>
            )}
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-surface border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="px-4 py-2 text-sm font-medium text-white bg-amber-600 rounded-lg hover:bg-amber-700 inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-4 h-4" />
            Reabrir OS
          </button>
        </div>
      </div>
    </div>
  );
}
