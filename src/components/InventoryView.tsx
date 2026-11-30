import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Edit3,
  Minus,
  Package,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { Part } from '../types';
import { PART_CATEGORIES } from '../data/mockData';
import { formatBRL } from '../utils/format';
import { StockLevelBadge } from './StatusBadge';

interface InventoryViewProps {
  parts: Part[];
  onAdjustQuantity: (partId: string, delta: number) => void;
  onAddPart: (part: Omit<Part, 'id'>) => void;
  onUpdatePart: (partId: string, updated: Omit<Part, 'id'>) => void;
  externalNewModalOpen: boolean;
  onCloseExternalNewModal: () => void;
}

export function InventoryView({
  parts,
  onAdjustQuantity,
  onAddPart,
  onUpdatePart,
  externalNewModalOpen,
  onCloseExternalNewModal,
}: InventoryViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [stockFilter, setStockFilter] = useState<'todas' | 'baixo'>('todas');
  const [editingPart, setEditingPart] = useState<Part | null>(null);

  const lowStockCount = useMemo(
    () => parts.filter((p) => p.quantidade <= p.estoqueMinimo).length,
    [parts]
  );

  const filteredParts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return parts.filter((p) => {
      if (stockFilter === 'baixo' && p.quantidade > p.estoqueMinimo) {
        return false;
      }
      if (!q) return true;
      return (
        p.nome.toLowerCase().includes(q) ||
        p.codigo.toLowerCase().includes(q) ||
        p.categoria.toLowerCase().includes(q)
      );
    });
  }, [parts, searchTerm, stockFilter]);

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar peça por código, nome ou categoria..."
            className="w-full pl-10 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setStockFilter('todas')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              stockFilter === 'todas'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Todas{' '}
            <span className="ml-1 font-mono tabular-nums text-[11px] text-slate-400">
              {parts.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setStockFilter('baixo')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              stockFilter === 'baixo'
                ? 'bg-white text-red-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Estoque Baixo{' '}
            <span className="ml-1 font-mono tabular-nums text-[11px] text-red-500">
              {lowStockCount}
            </span>
          </button>
        </div>
      </div>

      {/* Parts Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filteredParts.length === 0 ? (
          <div className="p-12 text-center">
            <Package className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h3 className="text-sm font-semibold text-slate-900">
              Nenhuma peça encontrada
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Ajuste o filtro ou cadastre um novo item no estoque.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3.5 px-6">Código</th>
                  <th className="py-3.5 px-4">Peça / Insumo</th>
                  <th className="py-3.5 px-4">Categoria</th>
                  <th className="py-3.5 px-4 text-center">Qtd. Atual</th>
                  <th className="py-3.5 px-4 text-right">Mínimo</th>
                  <th className="py-3.5 px-4 text-right">Custo</th>
                  <th className="py-3.5 px-4 text-right">Venda</th>
                  <th className="py-3.5 px-4">Situação</th>
                  <th className="py-3.5 px-6 text-right">Editar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredParts.map((part) => {
                  const isLow = part.quantidade <= part.estoqueMinimo;
                  const isCritical =
                    part.quantidade === 0 ||
                    part.quantidade <= Math.max(1, Math.floor(part.estoqueMinimo / 2));

                  return (
                    <tr
                      key={part.id}
                      className={`transition-colors ${
                        isLow
                          ? isCritical
                            ? 'bg-red-50/40 hover:bg-red-50/70'
                            : 'bg-amber-50/40 hover:bg-amber-50/70'
                          : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <td className="py-3.5 px-6 font-mono text-xs font-semibold text-slate-700 whitespace-nowrap">
                        {part.codigo}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-slate-900">
                        {part.nome}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {part.categoria}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => onAdjustQuantity(part.id, -1)}
                            disabled={part.quantidade === 0}
                            className="w-7 h-7 rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition-colors"
                            aria-label={`Diminuir quantidade de ${part.nome}`}
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span
                            className={`w-9 text-center font-mono font-semibold tabular-nums ${
                              isLow
                                ? isCritical
                                  ? 'text-red-700'
                                  : 'text-amber-700'
                                : 'text-slate-900'
                            }`}
                          >
                            {part.quantidade}
                          </span>
                          <button
                            type="button"
                            onClick={() => onAdjustQuantity(part.id, 1)}
                            className="w-7 h-7 rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 flex items-center justify-center transition-colors"
                            aria-label={`Aumentar quantidade de ${part.nome}`}
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {part.estoqueMinimo} un.
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                        {formatBRL(part.precoCusto)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatBRL(part.precoVenda)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <StockLevelBadge
                          quantidade={part.quantidade}
                          estoqueMinimo={part.estoqueMinimo}
                        />
                      </td>
                      <td className="py-3.5 px-6 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setEditingPart(part)}
                          className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          title="Editar peça"
                          aria-label={`Editar ${part.nome}`}
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* New Part Modal */}
      {externalNewModalOpen && (
        <PartFormModal
          title="Cadastrar Nova Peça"
          submitLabel="Salvar Peça"
          onClose={onCloseExternalNewModal}
          onSave={(partData) => {
            onAddPart(partData);
            onCloseExternalNewModal();
          }}
        />
      )}

      {/* Edit Part Modal */}
      {editingPart && (
        <PartFormModal
          title="Editar Peça do Estoque"
          submitLabel="Salvar Alterações"
          initialPart={editingPart}
          onClose={() => setEditingPart(null)}
          onSave={(partData) => {
            onUpdatePart(editingPart.id, partData);
            setEditingPart(null);
          }}
        />
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                           PART CREATE / EDIT MODAL                         */
/* -------------------------------------------------------------------------- */

function PartFormModal({
  title,
  submitLabel,
  initialPart,
  onClose,
  onSave,
}: {
  title: string;
  submitLabel: string;
  initialPart?: Part;
  onClose: () => void;
  onSave: (part: Omit<Part, 'id'>) => void;
}) {
  const [codigo, setCodigo] = useState(initialPart?.codigo ?? '');
  const [nome, setNome] = useState(initialPart?.nome ?? '');
  const [categoria, setCategoria] = useState(
    initialPart?.categoria ?? PART_CATEGORIES[0]
  );
  const [quantidade, setQuantidade] = useState(
    initialPart ? String(initialPart.quantidade) : '10'
  );
  const [estoqueMinimo, setEstoqueMinimo] = useState(
    initialPart ? String(initialPart.estoqueMinimo) : '4'
  );
  const [precoCusto, setPrecoCusto] = useState(
    initialPart ? String(initialPart.precoCusto) : ''
  );
  const [precoVenda, setPrecoVenda] = useState(
    initialPart ? String(initialPart.precoVenda) : ''
  );
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const qtd = parseInt(quantidade, 10);
    const min = parseInt(estoqueMinimo, 10);
    const custo = parseFloat(precoCusto.replace(',', '.'));
    const venda = parseFloat(precoVenda.replace(',', '.'));

    if (!codigo.trim() || !nome.trim()) {
      setError('Informe o código e o nome da peça.');
      return;
    }
    if (isNaN(qtd) || qtd < 0 || isNaN(min) || min < 0) {
      setError('Informe quantidades válidas (0 ou maior).');
      return;
    }
    if (isNaN(custo) || custo < 0 || isNaN(venda) || venda <= 0) {
      setError('Informe valores válidos para preço de custo e venda.');
      return;
    }

    onSave({
      codigo: codigo.trim().toUpperCase(),
      nome: nome.trim(),
      categoria,
      quantidade: qtd,
      estoqueMinimo: min,
      precoCusto: custo,
      precoVenda: venda,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-4">
      <div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Código *
              </label>
              <input
                type="text"
                value={codigo}
                onChange={(e) => setCodigo(e.target.value)}
                placeholder="Ex.: SUS-9012"
                className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Categoria *
              </label>
              <select
                value={categoria}
                onChange={(e) => setCategoria(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                {PART_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Nome da Peça / Insumo *
            </label>
            <input
              type="text"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex.: Amortecedor Dianteiro (Par)"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Quantidade Atual *
              </label>
              <input
                type="number"
                min="0"
                value={quantidade}
                onChange={(e) => setQuantidade(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Estoque Mínimo *
              </label>
              <input
                type="number"
                min="0"
                value={estoqueMinimo}
                onChange={(e) => setEstoqueMinimo(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Preço de Custo (R$) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={precoCusto}
                onChange={(e) => setPrecoCusto(e.target.value)}
                placeholder="0,00"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Preço de Venda (R$) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={precoVenda}
                onChange={(e) => setPrecoVenda(e.target.value)}
                placeholder="0,00"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
            >
              {submitLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
