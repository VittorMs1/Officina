import { useState } from 'react';
import { AlertCircle, Package, Pencil, Plus, Trash2, X, Zap } from 'lucide-react';
import type { Part, ServicePreset } from '../types';
import { formatBRL } from '../utils/format';
import { ConfirmDialog } from './ConfirmDialog';
import { PartSearch } from './OSQuickTools';

interface ServicePresetsSectionProps {
  presets: ServicePreset[];
  parts: Part[];
  onChange: (presets: ServicePreset[]) => void;
}

const inputClass =
  'w-full px-3 py-2 text-sm bg-surface border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600';

/** Configurações → Serviços rápidos: botões que preenchem serviço + peças na OS. */
export function ServicePresetsSection({ presets, parts, onChange }: ServicePresetsSectionProps) {
  // null = fechado; 'new' = criando; id = editando
  const [editing, setEditing] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<ServicePreset | null>(null);

  const partById = (id: string) => parts.find((p) => p.id === id);

  const handleSave = (preset: ServicePreset) => {
    onChange(
      editing === 'new'
        ? [...presets, preset]
        : presets.map((p) => (p.id === preset.id ? preset : p))
    );
    setEditing(null);
  };

  return (
    <div className="space-y-5">
      <section className="bg-surface border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Serviços rápidos</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Aparecem como botões na OS. Um clique adiciona o serviço com o valor e as peças do
              estoque já definidos (ex.: troca de óleo com óleo e filtro).
            </p>
          </div>
          {editing === null && (
            <button
              type="button"
              onClick={() => setEditing('new')}
              className="px-3.5 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Novo serviço rápido
            </button>
          )}
        </div>

        {editing === 'new' && (
          <div className="p-6 border-b border-slate-200">
            <PresetForm parts={parts} onCancel={() => setEditing(null)} onSave={handleSave} />
          </div>
        )}

        {presets.length === 0 && editing !== 'new' ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Nenhum serviço rápido cadastrado.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {presets.map((preset) =>
              editing === preset.id ? (
                <li key={preset.id} className="p-6">
                  <PresetForm
                    initial={preset}
                    parts={parts}
                    onCancel={() => setEditing(null)}
                    onSave={handleSave}
                  />
                </li>
              ) : (
                <li key={preset.id} className="px-6 py-3.5 flex items-start justify-between gap-4">
                  <div className="min-w-0 flex gap-3">
                    <Zap className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900">{preset.descricao}</div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        Mão de obra {formatBRL(preset.valor)}
                        {preset.pecas.length > 0 && (
                          <>
                            {' · '}
                            {preset.pecas
                              .map((item) => {
                                const part = partById(item.pecaId);
                                return part
                                  ? `${item.quantidade}x ${part.nome}`
                                  : `${item.quantidade}x (item excluído do estoque)`;
                              })
                              .join(', ')}
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  {editing === null && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setEditing(preset.id)}
                        className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-slate-100 rounded-lg"
                        aria-label={`Editar ${preset.descricao}`}
                        title="Editar"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(preset)}
                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-slate-100 rounded-lg"
                        aria-label={`Excluir ${preset.descricao}`}
                        title="Excluir"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </li>
              )
            )}
          </ul>
        )}
      </section>

      {deleting && (
        <ConfirmDialog
          title="Excluir serviço rápido?"
          description={`O botão “${deleting.descricao}” deixa de aparecer na OS. As OS já feitas não mudam.`}
          confirmLabel="Excluir"
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            onChange(presets.filter((p) => p.id !== deleting.id));
            setDeleting(null);
          }}
        />
      )}
    </div>
  );
}

function PresetForm({
  initial,
  parts,
  onCancel,
  onSave,
}: {
  initial?: ServicePreset;
  parts: Part[];
  onCancel: () => void;
  onSave: (preset: ServicePreset) => void;
}) {
  const [descricao, setDescricao] = useState(initial?.descricao ?? '');
  const [valor, setValor] = useState(initial ? String(initial.valor) : '');
  const [pecas, setPecas] = useState(initial?.pecas ?? []);
  const [error, setError] = useState('');

  const addPart = (part: Part) => {
    setPecas((prev) =>
      prev.some((p) => p.pecaId === part.id)
        ? prev.map((p) => (p.pecaId === part.id ? { ...p, quantidade: p.quantidade + 1 } : p))
        : [...prev, { pecaId: part.id, quantidade: 1 }]
    );
  };

  const setQty = (pecaId: string, raw: string) => {
    const qty = Math.max(1, parseInt(raw, 10) || 1);
    setPecas((prev) => prev.map((p) => (p.pecaId === pecaId ? { ...p, quantidade: qty } : p)));
  };

  const partsTotal = pecas.reduce((sum, item) => {
    const part = parts.find((p) => p.id === item.pecaId);
    return sum + (part ? part.precoVenda * item.quantidade : 0);
  }, 0);
  const laborValue = parseFloat(valor.replace(',', '.'));

  const handleSubmit = () => {
    const name = descricao.trim().replace(/\s+/g, ' ');
    if (name.length < 3) {
      setError('Informe a descrição do serviço.');
      return;
    }
    if (isNaN(laborValue) || laborValue < 0) {
      setError('Informe um valor de mão de obra válido (pode ser 0).');
      return;
    }
    onSave({
      id: initial?.id ?? `preset-${Date.now()}`,
      descricao: name,
      valor: Math.round(laborValue * 100) / 100,
      pecas,
    });
  };

  return (
    <div className="space-y-4">
      {error && (
        <div className="flex items-center gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_160px] gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">Descrição *</label>
          <input
            type="text"
            value={descricao}
            autoFocus
            onChange={(e) => setDescricao(e.target.value)}
            placeholder="Ex.: Troca de óleo e filtro"
            className={inputClass}
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">
            Mão de obra (R$) *
          </label>
          <input
            type="number"
            step="0.01"
            min="0"
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            placeholder="0,00"
            className={`${inputClass} font-mono tabular-nums`}
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-700 mb-1.5 flex items-center gap-1.5">
          <Package className="w-3.5 h-3.5 text-slate-500" />
          Peças incluídas (opcional)
        </label>
        <PartSearch
          parts={parts}
          onPick={addPart}
          placeholder="Buscar item do estoque para incluir…"
        />
        {pecas.length > 0 && (
          <ul className="mt-2 border border-slate-200 rounded-lg divide-y divide-slate-100">
            {pecas.map((item) => {
              const part = parts.find((p) => p.id === item.pecaId);
              return (
                <li key={item.pecaId} className="px-3 py-2 flex items-center justify-between gap-3 text-sm">
                  <span className={`min-w-0 truncate ${part ? 'text-slate-800' : 'text-red-600'}`}>
                    {part ? part.nome : 'Item excluído do estoque'}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      type="number"
                      min="1"
                      value={item.quantidade}
                      onChange={(e) => setQty(item.pecaId, e.target.value)}
                      aria-label="Quantidade"
                      className="w-16 px-2 py-1 text-xs font-mono tabular-nums border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
                    />
                    <span className="w-20 text-right text-xs font-mono text-slate-600 tabular-nums">
                      {part ? formatBRL(part.precoVenda * item.quantidade) : '—'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPecas((prev) => prev.filter((p) => p.pecaId !== item.pecaId))}
                      className="text-slate-400 hover:text-red-600"
                      aria-label="Remover peça"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <p className="text-[11px] text-slate-500 mt-1.5">
          As peças entram na OS com o preço de venda do momento e respeitando o estoque disponível.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <span className="text-xs text-slate-600">
          Total sugerido:{' '}
          <strong className="font-mono text-slate-900 tabular-nums">
            {formatBRL((isNaN(laborValue) ? 0 : laborValue) + partsTotal)}
          </strong>
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-surface border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
          >
            {initial ? 'Salvar alterações' : 'Adicionar serviço'}
          </button>
        </div>
      </div>
    </div>
  );
}
