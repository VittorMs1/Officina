import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { FinancialEntry, FinancialType } from '../types';
import {
  FINANCE_CATEGORIES_ENTRADA,
  FINANCE_CATEGORIES_SAIDA,
} from '../data/mockData';
import { formatBRL, formatDateBR, getTodayISO } from '../utils/format';

interface FinanceViewProps {
  entries: FinancialEntry[];
  onAddEntry: (entry: Omit<FinancialEntry, 'id'>) => void;
  externalNewModalOpen: boolean;
  onCloseExternalNewModal: () => void;
}

const SALDO_INICIAL_CAIXA = 14800.0;

export function FinanceView({
  entries,
  onAddEntry,
  externalNewModalOpen,
  onCloseExternalNewModal,
}: FinanceViewProps) {
  const [typeFilter, setTypeFilter] = useState<'Todas' | FinancialType>('Todas');

  const totals = useMemo(() => {
    const entradas = entries
      .filter((e) => e.tipo === 'Entrada')
      .reduce((sum, e) => sum + e.valor, 0);
    const saidas = entries
      .filter((e) => e.tipo === 'Saida')
      .reduce((sum, e) => sum + e.valor, 0);
    const lucro = entradas - saidas;
    const saldoAtual = SALDO_INICIAL_CAIXA + lucro;
    return { entradas, saidas, lucro, saldoAtual };
  }, [entries]);

  const filteredEntries = useMemo(() => {
    return entries.filter((e) =>
      typeFilter === 'Todas' ? true : e.tipo === typeFilter
    );
  }, [entries, typeFilter]);

  return (
    <div className="space-y-6">
      {/* 4 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-slate-600">
              Saldo Atual em Caixa
            </span>
            <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900 font-display tabular-nums">
            {formatBRL(totals.saldoAtual)}
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            Inclui saldo inicial + movimentações
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-slate-600">
              Total de Entradas
            </span>
            <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <ArrowDownLeft className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-emerald-700 font-display tabular-nums">
            {formatBRL(totals.entradas)}
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            {entries.filter((e) => e.tipo === 'Entrada').length} recebimento(s) no período
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-slate-600">
              Total de Saídas
            </span>
            <div className="w-9 h-9 rounded-lg bg-red-50 text-red-600 flex items-center justify-center">
              <ArrowUpRight className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-red-700 font-display tabular-nums">
            {formatBRL(totals.saidas)}
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            {entries.filter((e) => e.tipo === 'Saida').length} despesa(s) no período
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-slate-600">
              Lucro do Período
            </span>
            <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div
            className={`text-2xl font-bold font-display tabular-nums ${
              totals.lucro >= 0 ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {formatBRL(totals.lucro)}
          </div>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            Margem:{' '}
            {totals.entradas > 0
              ? `${((totals.lucro / totals.entradas) * 100).toFixed(1)}%`
              : '0,0%'}
          </p>
        </div>
      </div>

      {/* Ledger Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Extrato de Movimentações
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Ordens de Serviço fechadas são lançadas automaticamente como Entradas
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto">
            {(
              [
                { id: 'Todas', label: 'Todas' },
                { id: 'Entrada', label: 'Entradas' },
                { id: 'Saida', label: 'Saídas' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTypeFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  typeFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-3.5 px-6">Data</th>
                <th className="py-3.5 px-4">Descrição</th>
                <th className="py-3.5 px-4">Categoria</th>
                <th className="py-3.5 px-4">Pagamento</th>
                <th className="py-3.5 px-4">Tipo</th>
                <th className="py-3.5 px-6 text-right">Valor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredEntries.map((entry) => {
                const isEntrada = entry.tipo === 'Entrada';
                return (
                  <tr
                    key={entry.id}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-3.5 px-6 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {formatDateBR(entry.data)}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-900">
                        {entry.descricao}
                      </div>
                      {entry.osNumero && (
                        <div className="text-[11px] text-blue-600 font-mono mt-0.5">
                          Lançamento automático · {entry.osNumero}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {entry.categoria}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {entry.formaPagamento}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 text-xs font-medium rounded-md border ${
                          isEntrada
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-red-50 text-red-700 border-red-200'
                        }`}
                      >
                        {isEntrada ? 'Entrada' : 'Saída'}
                      </span>
                    </td>
                    <td
                      className={`py-3.5 px-6 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                        isEntrada ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {isEntrada ? '+ ' : '- '}
                      {formatBRL(entry.valor)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {externalNewModalOpen && (
        <NewEntryModal
          onClose={onCloseExternalNewModal}
          onSave={(entry) => {
            onAddEntry(entry);
            onCloseExternalNewModal();
          }}
        />
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                             NEW ENTRY MODAL                                */
/* -------------------------------------------------------------------------- */

function NewEntryModal({
  onClose,
  onSave,
}: {
  onClose: () => void;
  onSave: (entry: Omit<FinancialEntry, 'id'>) => void;
}) {
  const [tipo, setTipo] = useState<FinancialType>('Saida');
  const [descricao, setDescricao] = useState('');
  const [categoria, setCategoria] = useState(FINANCE_CATEGORIES_SAIDA[0]);
  const [formaPagamento, setFormaPagamento] =
    useState<FinancialEntry['formaPagamento']>('PIX');
  const [valor, setValor] = useState('');
  const [data, setData] = useState(getTodayISO());
  const [error, setError] = useState('');

  const categories =
    tipo === 'Entrada' ? FINANCE_CATEGORIES_ENTRADA : FINANCE_CATEGORIES_SAIDA;

  const handleTypeChange = (newType: FinancialType) => {
    setTipo(newType);
    setCategoria(
      newType === 'Entrada'
        ? FINANCE_CATEGORIES_ENTRADA[0]
        : FINANCE_CATEGORIES_SAIDA[0]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericVal = parseFloat(valor.replace(',', '.'));
    if (!descricao.trim()) {
      setError('Informe a descrição do lançamento.');
      return;
    }
    if (isNaN(numericVal) || numericVal <= 0) {
      setError('Informe um valor válido maior que zero.');
      return;
    }

    onSave({
      data,
      descricao: descricao.trim(),
      tipo,
      categoria,
      formaPagamento,
      valor: numericVal,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-4">
      <div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            Novo Lançamento Financeiro
          </h2>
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

          {/* Type Toggle */}
          <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => handleTypeChange('Entrada')}
              className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                tipo === 'Entrada'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Entrada (Receita)
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange('Saida')}
              className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                tipo === 'Saida'
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Saída (Despesa)
            </button>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Descrição *
            </label>
            <input
              type="text"
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder={
                tipo === 'Saida'
                  ? 'Ex.: Compra de pastilhas e filtros fornecedor'
                  : 'Ex.: Serviço de alinhamento avulso'
              }
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Categoria *
              </label>
              <select
                value={categoria}
                onChange={(e) => setCategoria(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Forma de Pagamento *
              </label>
              <select
                value={formaPagamento}
                onChange={(e) =>
                  setFormaPagamento(
                    e.target.value as FinancialEntry['formaPagamento']
                  )
                }
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                <option value="PIX">PIX</option>
                <option value="Cartão de Crédito">Cartão de Crédito</option>
                <option value="Cartão de Débito">Cartão de Débito</option>
                <option value="Dinheiro">Dinheiro</option>
                <option value="Transferência">Transferência</option>
                <option value="Boleto">Boleto</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Valor (R$) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={valor}
                onChange={(e) => setValor(e.target.value)}
                placeholder="0,00"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Data *
              </label>
              <input
                type="date"
                value={data}
                onChange={(e) => setData(e.target.value)}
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
              Registrar Lançamento
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
