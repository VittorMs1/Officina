import { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Lock, X } from 'lucide-react';
import {
  CashClosing,
  CashClosingItem,
  FinanceMethod,
  FinancialEntry,
} from '../types';
import { formatBRL, formatDateBR, getTodayISO } from '../utils/format';

interface CashClosingModalProps {
  entries: FinancialEntry[];
  closings: CashClosing[];
  responsavel: string;
  onSave: (closing: Omit<CashClosing, 'id'>) => void;
  onClose: () => void;
}

/** Always listed (what a shop takes every day); others appear when they moved. */
const BASE_METHODS: FinanceMethod[] = [
  'Dinheiro',
  'PIX',
  'Cartão de Débito',
  'Cartão de Crédito',
];
const EXTRA_METHODS: FinanceMethod[] = ['Transferência', 'Boleto'];

const HINT: Partial<Record<FinanceMethod, string>> = {
  Dinheiro: 'Conte as notas e moedas da gaveta',
  PIX: 'Confira no extrato do banco',
  'Cartão de Débito': 'Confira no relatório da maquininha',
  'Cartão de Crédito': 'Confira no relatório da maquininha',
  Transferência: 'Confira no extrato do banco',
  Boleto: 'Confira no extrato do banco',
};

const parseMoney = (raw: string) =>
  Math.max(0, parseFloat((raw || '0').replace(',', '.')) || 0);

const round2 = (n: number) => Math.round(n * 100) / 100;

function DiffChip({ diff }: { diff: number }) {
  if (Math.abs(diff) < 0.01) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-semibold rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
        Confere
      </span>
    );
  }
  return diff > 0 ? (
    <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-semibold rounded-md bg-blue-50 text-blue-700 border border-blue-200 whitespace-nowrap">
      Sobra {formatBRL(diff)}
    </span>
  ) : (
    <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-semibold rounded-md bg-red-50 text-red-700 border border-red-200 whitespace-nowrap">
      Falta {formatBRL(-diff)}
    </span>
  );
}

export function CashClosingModal({
  entries,
  closings,
  responsavel,
  onSave,
  onClose,
}: CashClosingModalProps) {
  const today = getTodayISO();
  const lastClosing = closings[0];

  const [date, setDate] = useState(today);
  const [fundoInput, setFundoInput] = useState(
    lastClosing ? String(lastClosing.fundoTroco) : ''
  );
  const [counted, setCounted] = useState<Partial<Record<FinanceMethod, string>>>(
    {}
  );
  const [observacao, setObservacao] = useState('');
  const [error, setError] = useState('');

  const fundoTroco = parseMoney(fundoInput);
  const existing = closings.find((c) => c.data === date);

  // What the system says each method should hold for the day (settled only)
  const movement = useMemo(() => {
    const dayEntries = entries.filter(
      (e) => e.status === 'Pago' && e.data === date
    );
    const map = new Map<FinanceMethod, { net: number; ins: number; outs: number }>();
    dayEntries.forEach((e) => {
      const row = map.get(e.formaPagamento) ?? { net: 0, ins: 0, outs: 0 };
      if (e.tipo === 'Entrada') {
        row.net += e.valor;
        row.ins += 1;
      } else {
        row.net -= e.valor;
        row.outs += 1;
      }
      map.set(e.formaPagamento, row);
    });
    return map;
  }, [entries, date]);

  const methods = [
    ...BASE_METHODS,
    ...EXTRA_METHODS.filter((m) => movement.has(m)),
  ];

  const rows = methods.map((forma) => {
    const mov = movement.get(forma) ?? { net: 0, ins: 0, outs: 0 };
    const esperado = round2(mov.net + (forma === 'Dinheiro' ? fundoTroco : 0));
    const raw = counted[forma];
    const filled = raw !== undefined && raw !== '';
    const contado = parseMoney(raw ?? '');
    return {
      forma,
      esperado,
      contado,
      filled,
      diff: round2(contado - esperado),
      ins: mov.ins,
      outs: mov.outs,
    };
  });

  const allFilled = rows.every((r) => r.filled);
  const totalEsperado = round2(rows.reduce((s, r) => s + r.esperado, 0));
  const totalContado = round2(rows.reduce((s, r) => s + r.contado, 0));
  const totalDiff = round2(totalContado - totalEsperado);

  const handleSave = () => {
    if (!allFilled) {
      setError('Informe o valor conferido de todas as formas (use 0 se não houver).');
      return;
    }
    const itens: CashClosingItem[] = rows.map((r) => ({
      forma: r.forma,
      esperado: r.esperado,
      contado: r.contado,
    }));
    onSave({
      data: date,
      fechadoEm: new Date().toISOString(),
      responsavel,
      fundoTroco,
      itens,
      observacao: observacao.trim() || undefined,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-4">
      <div className="bg-surface border border-slate-200 rounded-xl shadow-xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <Lock className="w-4.5 h-4.5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Fechamento de Caixa
              </h2>
              <p className="text-xs text-slate-500">
                Compare o que o sistema registrou com o que foi conferido
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
            aria-label="Fechar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="cash-date"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Dia do caixa
              </label>
              <input
                id="cash-date"
                type="date"
                value={date}
                max={today}
                onChange={(e) => {
                  setDate(e.target.value || today);
                  setCounted({});
                  setError('');
                }}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
            <div>
              <label
                htmlFor="cash-fundo"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Fundo de troco no início do dia (R$)
              </label>
              <input
                id="cash-fundo"
                type="number"
                step="0.01"
                min="0"
                value={fundoInput}
                onChange={(e) => setFundoInput(e.target.value)}
                placeholder="0,00"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
          </div>

          {existing && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-slate-800">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                O caixa de {formatDateBR(date)} já foi fechado por{' '}
                <strong>{existing.responsavel}</strong> às{' '}
                {new Date(existing.fechadoEm).toLocaleTimeString('pt-BR', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
                . Registrar de novo substitui o fechamento anterior.
              </span>
            </div>
          )}

          {/* Per-method check */}
          <div className="border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-4">Forma</th>
                  <th className="py-2.5 px-3 text-right">Sistema</th>
                  <th className="py-2.5 px-3 text-right">Conferido</th>
                  <th className="py-2.5 px-4 text-right">Diferença</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.forma}>
                    <td className="py-2.5 px-4 min-w-[170px]">
                      <div className="font-medium text-slate-900">{r.forma}</div>
                      <div className="text-[11px] text-slate-500">
                        {r.ins + r.outs > 0
                          ? `${r.ins} entrada(s) · ${r.outs} saída(s)`
                          : 'Sem movimento'}
                        {r.forma === 'Dinheiro' && fundoTroco > 0 && ' · inclui troco'}
                      </div>
                      <div className="text-[11px] text-slate-400">{HINT[r.forma]}</div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {formatBRL(r.esperado)}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <input
                        id={`cash-count-${r.forma}`}
                        type="number"
                        step="0.01"
                        min="0"
                        value={counted[r.forma] ?? ''}
                        onChange={(e) => {
                          setCounted((prev) => ({ ...prev, [r.forma]: e.target.value }));
                          setError('');
                        }}
                        placeholder="0,00"
                        aria-label={`Valor conferido em ${r.forma}`}
                        className="w-28 px-2.5 py-1.5 text-sm text-right font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                      />
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      {r.filled ? (
                        <DiffChip diff={r.diff} />
                      ) : (
                        <span className="text-[11px] text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-200 bg-slate-50 font-semibold">
                  <td className="py-3 px-4 text-slate-900">Total</td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                    {formatBRL(totalEsperado)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                    {formatBRL(totalContado)}
                  </td>
                  <td className="py-3 px-4 text-right">
                    {allFilled ? (
                      <DiffChip diff={totalDiff} />
                    ) : (
                      <span className="text-[11px] font-normal text-slate-400">
                        Preencha tudo
                      </span>
                    )}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div>
            <label
              htmlFor="cash-obs"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Observação (opcional)
            </label>
            <textarea
              id="cash-obs"
              rows={2}
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              placeholder="Ex.: R$ 20,00 de troco a mais dado ao cliente da OS-1042"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 resize-none"
            />
          </div>

          {error && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-500">
              Responsável: <strong className="text-slate-700">{responsavel}</strong>
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-surface border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="px-5 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 inline-flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                {existing ? 'Substituir fechamento' : 'Registrar fechamento'}
              </button>
            </div>
          </div>

          {/* History */}
          {closings.length > 0 && (
            <div className="pt-4 border-t border-slate-200">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Últimos fechamentos
              </h3>
              <ul className="divide-y divide-slate-100 text-sm">
                {closings.slice(0, 7).map((c) => {
                  const esperado = c.itens.reduce((s, i) => s + i.esperado, 0);
                  const contado = c.itens.reduce((s, i) => s + i.contado, 0);
                  return (
                    <li
                      key={c.id}
                      className="py-2 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {formatDateBR(c.data)}
                        </span>
                        <span className="text-xs text-slate-500">
                          {' '}
                          · {c.responsavel} · conferido{' '}
                          <span className="font-mono tabular-nums">
                            {formatBRL(contado)}
                          </span>
                        </span>
                        {c.observacao && (
                          <div className="text-xs text-slate-500 truncate">
                            {c.observacao}
                          </div>
                        )}
                      </div>
                      <DiffChip diff={round2(contado - esperado)} />
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
