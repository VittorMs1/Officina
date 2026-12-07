import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Boxes,
  DollarSign,
  Edit3,
  Minus,
  Package,
  PackagePlus,
  Plus,
  Search,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import { FinancialEntry, Part, RestockPayload } from '../types';
import { PART_CATEGORIES } from '../data/mockData';
import { DATA_KEYS, readData, writeData } from '../data/dataStore';

const NEW_CATEGORY = '__nova_categoria__';

/** Default categories + the ones the workshop created + any already in use. */
function getPartCategories(parts: Part[]): string[] {
  const saved = readData<string[]>(DATA_KEYS.partCategories, []);
  const all = [...PART_CATEGORIES, ...saved, ...parts.map((p) => p.categoria)];
  const seen = new Set<string>();
  return all.filter((cat) => {
    const key = cat.trim().toLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Remembers a category created by the workshop for the next items. */
function rememberPartCategory(categoria: string) {
  const isDefault = PART_CATEGORIES.some(
    (c) => c.toLowerCase() === categoria.toLowerCase()
  );
  const saved = readData<string[]>(DATA_KEYS.partCategories, []);
  if (isDefault || saved.some((c) => c.toLowerCase() === categoria.toLowerCase())) return;
  writeData(DATA_KEYS.partCategories, [...saved, categoria]);
}
import { formatBRL, formatNumberBR } from '../utils/format';
import { StockLevelBadge } from './StatusBadge';
import { ConfirmDialog } from './ConfirmDialog';

interface InventoryViewProps {
  parts: Part[];
  onAdjustQuantity: (partId: string, delta: number) => void;
  onAddPart: (part: Omit<Part, 'id'>) => void;
  onUpdatePart: (partId: string, updated: Omit<Part, 'id'>) => void;
  onRestockPart: (payload: RestockPayload) => void;
  onDeletePart: (partId: string) => void;
  externalNewModalOpen: boolean;
  onCloseExternalNewModal: () => void;
}

export function InventoryView({
  parts,
  onAdjustQuantity,
  onAddPart,
  onUpdatePart,
  onRestockPart,
  onDeletePart,
  externalNewModalOpen,
  onCloseExternalNewModal,
}: InventoryViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [stockFilter, setStockFilter] = useState<'todos' | 'baixo'>('todos');
  const [editingPart, setEditingPart] = useState<Part | null>(null);
  const [restockingPart, setRestockingPart] = useState<Part | null>(null);
  const [deletingPart, setDeletingPart] = useState<Part | null>(null);

  const summary = useMemo(() => {
    const totalUnidades = parts.reduce((sum, p) => sum + p.quantidade, 0);
    const totalCusto = parts.reduce(
      (sum, p) => sum + p.quantidade * p.precoCusto,
      0
    );
    const totalVenda = parts.reduce(
      (sum, p) => sum + p.quantidade * p.precoVenda,
      0
    );
    const lowStockCount = parts.filter(
      (p) => p.quantidade <= p.estoqueMinimo
    ).length;
    return { totalUnidades, totalCusto, totalVenda, lowStockCount };
  }, [parts]);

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
      {/* Live Inventory Value Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-surface border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-slate-600">
              Total em Estoque
            </span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <Boxes className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900 font-display tabular-nums">
            {formatNumberBR(summary.totalUnidades)} un.
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {parts.length} itens cadastrados · {summary.lowStockCount} em alerta
          </p>
        </div>

        <div className="bg-surface border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-slate-600">
              Valor Total em Estoque (Custo)
            </span>
            <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900 font-display tabular-nums">
            {formatBRL(summary.totalCusto)}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Soma de (Qtd. Atual × Custo Unitário)
          </p>
        </div>

        <div className="bg-surface border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-slate-600">
              Valor Potencial de Venda
            </span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-emerald-700 font-display tabular-nums">
            {formatBRL(summary.totalVenda)}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Soma de (Qtd. Atual × Venda Unitária)
          </p>
        </div>
      </div>

      {/* Search + Filter Toolbar */}
      <div className="bg-surface border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar item por código, nome ou categoria..."
            className="w-full pl-10 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-surface focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setStockFilter('todos')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              stockFilter === 'todos'
                ? 'bg-surface text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Todos{' '}
            <span className="ml-1 font-mono tabular-nums text-[11px] text-slate-400">
              {parts.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setStockFilter('baixo')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              stockFilter === 'baixo'
                ? 'bg-surface text-red-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Estoque Baixo{' '}
            <span className="ml-1 font-mono tabular-nums text-[11px] text-red-500">
              {summary.lowStockCount}
            </span>
          </button>
        </div>
      </div>

      {/* Items Table */}
      <div className="bg-surface border border-slate-200 rounded-xl overflow-hidden">
        {filteredParts.length === 0 ? (
          <div className="p-12 text-center">
            <Package className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h3 className="text-sm font-semibold text-slate-900">
              Nenhum item encontrado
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
                  <th className="py-3.5 px-5">Item / Código</th>
                  <th className="py-3.5 px-3 text-center">Qtd. em Estoque</th>
                  <th className="py-3.5 px-3 text-right">Preço Unitário</th>
                  <th className="py-3.5 px-3 text-right">Total em Estoque</th>
                  <th className="py-3.5 px-3">Situação</th>
                  <th className="py-3.5 px-5 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredParts.map((part) => {
                  const isLow = part.quantidade <= part.estoqueMinimo;
                  const isCritical =
                    part.quantidade === 0 ||
                    part.quantidade <=
                      Math.max(1, Math.floor(part.estoqueMinimo / 2));

                  const totalVendaItem = part.quantidade * part.precoVenda;
                  const totalCustoItem = part.quantidade * part.precoCusto;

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
                      <td className="py-3.5 px-5 min-w-[190px]">
                        <div className="font-medium text-slate-900">
                          {part.nome}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
                          <span className="font-mono font-medium text-slate-600">
                            {part.codigo}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{part.categoria}</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="flex flex-col items-center">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onAdjustQuantity(part.id, -1)}
                              disabled={part.quantidade === 0}
                              className="w-7 h-7 rounded-md border border-slate-200 bg-surface text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition-colors"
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
                              className="w-7 h-7 rounded-md border border-slate-200 bg-surface text-slate-600 hover:bg-slate-100 flex items-center justify-center transition-colors"
                              aria-label={`Aumentar quantidade de ${part.nome}`}
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <span className="text-[11px] text-slate-400 font-mono tabular-nums mt-1">
                            Mín: {part.estoqueMinimo} un.
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 text-right whitespace-nowrap">
                        <div className="text-xs font-mono tabular-nums text-slate-900">
                          <span className="font-sans text-slate-500 mr-1.5">
                            Venda:
                          </span>
                          <span className="font-semibold">
                            {formatBRL(part.precoVenda)}
                          </span>
                          <span className="font-sans text-[11px] text-slate-400 ml-0.5">
                            /un.
                          </span>
                        </div>
                        <div className="text-xs font-mono tabular-nums text-slate-600 mt-1">
                          <span className="font-sans text-slate-500 mr-1.5">
                            Custo:
                          </span>
                          <span>{formatBRL(part.precoCusto)}</span>
                          <span className="font-sans text-[11px] text-slate-400 ml-0.5">
                            /un.
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 text-right whitespace-nowrap">
                        <div className="text-xs font-mono tabular-nums text-blue-700">
                          <span className="font-sans text-slate-500 mr-1.5">
                            Venda:
                          </span>
                          <span className="font-semibold">
                            {formatBRL(totalVendaItem)}
                          </span>
                        </div>
                        <div className="text-xs font-mono tabular-nums text-slate-600 mt-1">
                          <span className="font-sans text-slate-500 mr-1.5">
                            Custo:
                          </span>
                          <span>{formatBRL(totalCustoItem)}</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <StockLevelBadge
                          quantidade={part.quantidade}
                          estoqueMinimo={part.estoqueMinimo}
                        />
                      </td>

                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setRestockingPart(part)}
                            className="px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                            title="Repor estoque e lançar compra no financeiro"
                          >
                            <PackagePlus className="w-3.5 h-3.5" />
                            Repor
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingPart(part)}
                            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Editar item"
                            aria-label={`Editar ${part.nome}`}
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingPart(part)}
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Excluir item"
                            aria-label={`Excluir ${part.nome}`}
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
          </div>
        )}
      </div>

      {/* New Item Modal */}
      {externalNewModalOpen && (
        <PartFormModal
          title="Cadastrar Novo Item"
          submitLabel="Salvar Item"
          categories={getPartCategories(parts)}
          onClose={onCloseExternalNewModal}
          onSave={(partData) => {
            onAddPart(partData);
            onCloseExternalNewModal();
          }}
        />
      )}

      {/* Edit Item Modal */}
      {editingPart && (
        <PartFormModal
          title="Editar Item do Estoque"
          submitLabel="Salvar Alterações"
          initialPart={editingPart}
          categories={getPartCategories(parts)}
          onClose={() => setEditingPart(null)}
          onSave={(partData) => {
            onUpdatePart(editingPart.id, partData);
            setEditingPart(null);
          }}
        />
      )}

      {/* Restock Modal (Integrated with Finance) */}
      {restockingPart && (
        <RestockModal
          part={restockingPart}
          onClose={() => setRestockingPart(null)}
          onConfirm={(payload) => {
            onRestockPart(payload);
            setRestockingPart(null);
          }}
        />
      )}

      {/* Safe Delete Confirm Dialog */}
      {deletingPart && (
        <ConfirmDialog
          title={`Excluir ${deletingPart.codigo}?`}
          description={`Tem certeza que deseja remover "${deletingPart.nome}" do Controle de Estoque? Esta ação remove o item da lista em memória.`}
          confirmLabel="Excluir Item"
          onCancel={() => setDeletingPart(null)}
          onConfirm={() => {
            onDeletePart(deletingPart.id);
            setDeletingPart(null);
          }}
        />
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                              RESTOCK MODAL                                 */
/* -------------------------------------------------------------------------- */

function RestockModal({
  part,
  onClose,
  onConfirm,
}: {
  part: Part;
  onClose: () => void;
  onConfirm: (payload: RestockPayload) => void;
}) {
  const [quantidadeAdicional, setQuantidadeAdicional] = useState('5');
  const [custoUnitario, setCustoUnitario] = useState(String(part.precoCusto));
  const [fornecedor, setFornecedor] = useState('Distribuidora AutoPeças');
  const [formaPagamento, setFormaPagamento] =
    useState<FinancialEntry['formaPagamento']>('PIX');
  const [lancarNoFinanceiro, setLancarNoFinanceiro] = useState(true);
  const [error, setError] = useState('');

  const parsedQtd = Math.max(0, parseInt(quantidadeAdicional || '0', 10) || 0);
  const parsedCusto = Math.max(
    0,
    parseFloat((custoUnitario || '0').replace(',', '.')) || 0
  );
  const totalCompra = parsedQtd * parsedCusto;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedQtd <= 0) {
      setError('Informe uma quantidade válida maior que zero.');
      return;
    }
    if (parsedCusto < 0 || isNaN(parsedCusto)) {
      setError('Informe um custo unitário válido.');
      return;
    }
    onConfirm({
      partId: part.id,
      quantidadeAdicional: parsedQtd,
      custoUnitario: parsedCusto,
      fornecedor: fornecedor.trim() || 'Fornecedor de Peças',
      formaPagamento,
      lancarNoFinanceiro,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-4">
      <div className="bg-surface border border-slate-200 rounded-xl shadow-xl w-full max-w-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <PackagePlus className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Repor Estoque
              </h2>
              <p className="text-xs text-slate-500">
                {part.codigo} — {part.nome} (Atual: {part.quantidade} un.)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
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

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Qtd. Comprada *
              </label>
              <input
                type="number"
                min="1"
                value={quantidadeAdicional}
                onChange={(e) => setQuantidadeAdicional(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Custo Unitário (R$) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={custoUnitario}
                onChange={(e) => setCustoUnitario(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Fornecedor / Referência
              </label>
              <input
                type="text"
                value={fornecedor}
                onChange={(e) => setFornecedor(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Forma de Pagamento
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
                <option value="Boleto">Boleto</option>
                <option value="Cartão de Crédito">Cartão de Crédito</option>
                <option value="Cartão de Débito">Cartão de Débito</option>
                <option value="Transferência">Transferência</option>
                <option value="Dinheiro">Dinheiro</option>
              </select>
            </div>
          </div>

          <label className="flex items-start gap-2.5 p-3 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={lancarNoFinanceiro}
              onChange={(e) => setLancarNoFinanceiro(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
            />
            <span className="text-xs text-slate-700">
              <strong className="text-slate-900">
                Lançar despesa no Controle Financeiro
              </strong>
              <span className="block text-slate-500 mt-0.5">
                Cria automaticamente uma saída em "Compra de Peças" no valor total da reposição.
              </span>
            </span>
          </label>

          <div className="bg-blue-50/70 border border-blue-200/80 rounded-lg p-3.5 text-xs space-y-1 text-blue-950">
            <div className="flex justify-between">
              <span>Novo saldo em estoque:</span>
              <strong className="font-mono tabular-nums">
                {part.quantidade + parsedQtd} un.
              </strong>
            </div>
            <div className="flex justify-between">
              <span>Total da compra ({parsedQtd} × {formatBRL(parsedCusto)}):</span>
              <strong className="font-mono text-blue-700 tabular-nums">
                {formatBRL(totalCompra)}
              </strong>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-1">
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
              Confirmar Reposição
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                           ITEM CREATE / EDIT MODAL                         */
/* -------------------------------------------------------------------------- */

function PartFormModal({
  title,
  submitLabel,
  initialPart,
  categories,
  onClose,
  onSave,
}: {
  title: string;
  submitLabel: string;
  initialPart?: Part;
  categories: string[];
  onClose: () => void;
  onSave: (part: Omit<Part, 'id'>) => void;
}) {
  const [codigo, setCodigo] = useState(initialPart?.codigo ?? '');
  const [nome, setNome] = useState(initialPart?.nome ?? '');
  const [categoria, setCategoria] = useState(
    initialPart?.categoria ?? categories[0] ?? ''
  );
  const [categoryOptions, setCategoryOptions] = useState(categories);
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [newCategory, setNewCategory] = useState('');

  const handleAddCategory = () => {
    const name = newCategory.trim().replace(/\s+/g, ' ');
    if (name.length < 2) {
      setError('Informe o nome da nova categoria (pelo menos 2 letras).');
      return;
    }
    const existing = categoryOptions.find((c) => c.toLowerCase() === name.toLowerCase());
    if (!existing) setCategoryOptions((prev) => [...prev, name]);
    setCategoria(existing ?? name);
    setCreatingCategory(false);
    setNewCategory('');
    setError('');
  };
  const [quantidade, setQuantidade] = useState(
    initialPart ? String(initialPart.quantidade) : '1'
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

  const parsedQtd = Math.max(0, parseInt(quantidade || '0', 10) || 0);
  const parsedCusto = Math.max(
    0,
    parseFloat((precoCusto || '0').replace(',', '.')) || 0
  );
  const parsedVenda = Math.max(
    0,
    parseFloat((precoVenda || '0').replace(',', '.')) || 0
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const qtd = parseInt(quantidade, 10);
    const min = parseInt(estoqueMinimo, 10);
    const custo = parseFloat(precoCusto.replace(',', '.'));
    const venda = parseFloat(precoVenda.replace(',', '.'));

    if (!codigo.trim() || !nome.trim()) {
      setError('Informe o código e o nome do item.');
      return;
    }
    if (creatingCategory) {
      setError('Clique em "Adicionar" para confirmar a nova categoria, ou cancele.');
      return;
    }
    if (!categoria.trim()) {
      setError('Escolha ou crie uma categoria para o item.');
      return;
    }
    if (isNaN(qtd) || qtd < 0 || isNaN(min) || min < 0) {
      setError('Informe quantidades válidas (0 ou maior).');
      return;
    }
    if (isNaN(custo) || custo < 0 || isNaN(venda) || venda <= 0) {
      setError('Informe valores válidos para preço de custo e venda unitários.');
      return;
    }

    rememberPartCategory(categoria);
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-4">
      <div className="bg-surface border border-slate-200 rounded-xl shadow-xl w-full max-w-lg overflow-hidden">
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
              {creatingCategory ? (
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    autoFocus
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCategory();
                      } else if (e.key === 'Escape') {
                        e.preventDefault();
                        setCreatingCategory(false);
                        setNewCategory('');
                      }
                    }}
                    maxLength={40}
                    placeholder="Ex.: Arrefecimento"
                    className="flex-1 min-w-0 px-3 py-2 text-sm border border-blue-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                  <button
                    type="button"
                    onClick={handleAddCategory}
                    className="px-3 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 whitespace-nowrap"
                  >
                    Adicionar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCreatingCategory(false);
                      setNewCategory('');
                    }}
                    className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
                    aria-label="Cancelar nova categoria"
                    title="Cancelar"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <select
                  value={categoria}
                  onChange={(e) => {
                    if (e.target.value === NEW_CATEGORY) {
                      setCreatingCategory(true);
                    } else {
                      setCategoria(e.target.value);
                    }
                  }}
                  className="w-full px-3 py-2 text-sm bg-surface border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                >
                  {categoryOptions.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                  <option value={NEW_CATEGORY}>+ Nova categoria…</option>
                </select>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Nome do Item / Insumo *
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
                Quantidade em Estoque *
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
                Custo Unitário (R$) *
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
                Venda Unitária (R$) *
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

          {/* Live Calculated Total Preview */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs space-y-1.5">
            <div className="flex items-center justify-between text-slate-600">
              <span>
                Total em estoque (Custo · {parsedQtd} × {formatBRL(parsedCusto)}):
              </span>
              <strong className="font-mono text-slate-900 tabular-nums">
                {formatBRL(parsedQtd * parsedCusto)}
              </strong>
            </div>
            <div className="flex items-center justify-between text-slate-600">
              <span>
                Total em estoque (Venda · {parsedQtd} × {formatBRL(parsedVenda)}):
              </span>
              <strong className="font-mono text-blue-700 tabular-nums">
                {formatBRL(parsedQtd * parsedVenda)}
              </strong>
            </div>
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
              {submitLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
