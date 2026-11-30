import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Plus,
  Printer,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import {
  Client,
  OSPartItem,
  OSServiceItem,
  Part,
  PaymentMethod,
  ServiceOrder,
} from '../types';
import { MECHANICS } from '../data/mockData';
import {
  calculateOSBreakdown,
  formatBRL,
  formatDateBR,
  formatNumberBR,
  getTodayISO,
} from '../utils/format';
import { OSStatusBadge } from './StatusBadge';

/* -------------------------------------------------------------------------- */
/*                                NEW OS MODAL                                */
/* -------------------------------------------------------------------------- */

interface NewOSModalProps {
  clients: Client[];
  parts: Part[];
  nextNumber: string;
  initialOS?: ServiceOrder;
  onClose: () => void;
  onCreate: (os: Omit<ServiceOrder, 'id'>) => void;
  onUpdate?: (osId: string, updated: Omit<ServiceOrder, 'id'>) => void;
}

const QUICK_SERVICES: Array<{ descricao: string; valor: number }> = [
  { descricao: 'Troca de óleo e filtros', valor: 120 },
  { descricao: 'Alinhamento e balanceamento', valor: 140 },
  { descricao: 'Diagnóstico computadorizado (scanner)', valor: 90 },
  { descricao: 'Revisão sistema de freios', valor: 180 },
];

export function NewOSModal({
  clients,
  parts,
  nextNumber,
  initialOS,
  onClose,
  onCreate,
  onUpdate,
}: NewOSModalProps) {
  const isEditing = Boolean(initialOS);
  const firstClient = clients[0];
  const [clienteId, setClienteId] = useState(
    initialOS?.clienteId ?? firstClient?.id ?? ''
  );
  const [veiculoId, setVeiculoId] = useState(
    initialOS?.veiculoId ?? firstClient?.veiculos[0]?.id ?? ''
  );
  const [mecanico, setMecanico] = useState(
    initialOS?.mecanico ?? MECHANICS[0]
  );
  const [descricaoProblema, setDescricaoProblema] = useState(
    initialOS?.descricaoProblema ?? ''
  );

  // Serviços (mão de obra)
  const [servicos, setServicos] = useState<OSServiceItem[]>(
    initialOS
      ? initialOS.servicos
      : [{ id: 's-init', descricao: 'Diagnóstico e mão de obra geral', valor: 150 }]
  );
  const [novaDescServico, setNovaDescServico] = useState('');
  const [novoValorServico, setNovoValorServico] = useState('');

  // Peças selecionadas
  const [pecasOS, setPecasOS] = useState<OSPartItem[]>(initialOS?.pecas ?? []);
  const [selectedPartId, setSelectedPartId] = useState(parts[0]?.id ?? '');
  const [partQty, setPartQty] = useState('1');

  const [error, setError] = useState('');

  const selectedClient = useMemo(
    () => clients.find((c) => c.id === clienteId),
    [clients, clienteId]
  );

  const handleClientChange = (newClientId: string) => {
    setClienteId(newClientId);
    const cli = clients.find((c) => c.id === newClientId);
    setVeiculoId(cli?.veiculos[0]?.id ?? '');
  };

  const handleAddService = () => {
    const desc = novaDescServico.trim();
    const val = parseFloat(novoValorServico.replace(',', '.'));
    if (!desc || isNaN(val) || val <= 0) {
      setError('Informe a descrição e um valor válido para o serviço.');
      return;
    }
    setError('');
    setServicos((prev) => [
      ...prev,
      { id: `srv-${Date.now()}`, descricao: desc, valor: val },
    ]);
    setNovaDescServico('');
    setNovoValorServico('');
  };

  const handleRemoveService = (id: string) => {
    setServicos((prev) => prev.filter((s) => s.id !== id));
  };

  const handleAddPart = () => {
    const part = parts.find((p) => p.id === selectedPartId);
    const qty = parseInt(partQty, 10);
    if (!part || isNaN(qty) || qty <= 0) {
      setError('Selecione uma peça e informe uma quantidade válida.');
      return;
    }

    const existing = pecasOS.find((p) => p.pecaId === part.id);
    const totalRequested = (existing?.quantidade ?? 0) + qty;
    if (totalRequested > part.quantidade) {
      setError(
        `Estoque insuficiente para "${part.nome}". Disponível: ${part.quantidade} un.`
      );
      return;
    }

    setError('');
    if (existing) {
      setPecasOS((prev) =>
        prev.map((item) =>
          item.pecaId === part.id
            ? { ...item, quantidade: item.quantidade + qty }
            : item
        )
      );
    } else {
      setPecasOS((prev) => [
        ...prev,
        {
          pecaId: part.id,
          codigo: part.codigo,
          nome: part.nome,
          quantidade: qty,
          valorUnitario: part.precoVenda,
        },
      ]);
    }
    setPartQty('1');
  };

  const handleRemovePart = (pecaId: string) => {
    setPecasOS((prev) => prev.filter((p) => p.pecaId !== pecaId));
  };

  const { totalServicos, totalPecas, totalGeral } = calculateOSBreakdown({
    servicos,
    pecas: pecasOS,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clienteId || !veiculoId) {
      setError('Selecione um cliente e um veículo.');
      return;
    }
    if (!descricaoProblema.trim()) {
      setError('Descreva o problema relatado ou serviço solicitado.');
      return;
    }
    if (servicos.length === 0 && pecasOS.length === 0) {
      setError('Adicione pelo menos um serviço ou peça à Ordem de Serviço.');
      return;
    }

    const payload: Omit<ServiceOrder, 'id'> = {
      numero: initialOS ? initialOS.numero : nextNumber,
      clienteId,
      veiculoId,
      mecanico,
      descricaoProblema: descricaoProblema.trim(),
      status: initialOS ? initialOS.status : 'Aberta',
      dataAbertura: initialOS ? initialOS.dataAbertura : getTodayISO(),
      dataFechamento: initialOS?.dataFechamento,
      formaPagamento: initialOS?.formaPagamento,
      servicos,
      pecas: pecasOS,
    };

    if (initialOS && onUpdate) {
      onUpdate(initialOS.id, payload);
    } else {
      onCreate(payload);
    }
  };

  const handleAddQuickService = (preset: { descricao: string; valor: number }) => {
    setError('');
    setServicos((prev) => [
      ...prev,
      {
        id: `srv-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        descricao: preset.descricao,
        valor: preset.valor,
      },
    ]);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-4">
      <div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {isEditing ? 'Editar Ordem de Serviço' : 'Nova Ordem de Serviço'}{' '}
              <span className="font-mono text-blue-600">
                {initialOS ? initialOS.numero : nextNumber}
              </span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isEditing
                ? 'Atualize diagnóstico, mecânico, serviços ou peças desta OS'
                : 'Preencha os dados do veículo, mão de obra e peças utilizadas'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors"
            aria-label="Fechar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-6">
          {error && (
            <div className="flex items-center gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Client, Vehicle, Mechanic */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Cliente *
              </label>
              <select
                value={clienteId}
                onChange={(e) => handleClientChange(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Veículo *
              </label>
              <select
                value={veiculoId}
                onChange={(e) => setVeiculoId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                {selectedClient?.veiculos.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.marca} {v.modelo} ({v.placa})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Mecânico Responsável *
              </label>
              <select
                value={mecanico}
                onChange={(e) => setMecanico(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                {MECHANICS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Problem Description */}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Descrição do Problema / Relato do Cliente *
            </label>
            <textarea
              rows={2}
              value={descricaoProblema}
              onChange={(e) => setDescricaoProblema(e.target.value)}
              placeholder="Ex.: Barulho na suspensão dianteira ao passar em lombadas, revisão periódica..."
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          {/* Services (Labor) */}
          <div className="border-t border-slate-200 pt-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
              <h3 className="text-sm font-semibold text-slate-900">
                Serviços (Mão de Obra)
              </h3>
              <div className="flex flex-wrap items-center gap-1.5">
                {QUICK_SERVICES.map((preset) => (
                  <button
                    key={preset.descricao}
                    type="button"
                    onClick={() => handleAddQuickService(preset)}
                    className="px-2 py-1 text-[11px] font-medium text-slate-600 bg-slate-100 hover:bg-blue-50 hover:text-blue-700 rounded-md transition-colors whitespace-nowrap"
                  >
                    + {preset.descricao}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-2 mb-3">
              <input
                type="text"
                value={novaDescServico}
                onChange={(e) => setNovaDescServico(e.target.value)}
                placeholder="Descrição do serviço (ex.: Troca de óleo e filtros)"
                className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
              <input
                type="number"
                step="0.01"
                min="0"
                value={novoValorServico}
                onChange={(e) => setNovoValorServico(e.target.value)}
                placeholder="Valor (R$)"
                className="w-full sm:w-36 px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
              <button
                type="button"
                onClick={handleAddService}
                className="px-3.5 py-2 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                Adicionar
              </button>
            </div>

            {servicos.length > 0 && (
              <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
                {servicos.map((s) => (
                  <div
                    key={s.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-sm"
                  >
                    <span className="text-slate-700">{s.descricao}</span>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono font-medium text-slate-900 tabular-nums">
                        {formatBRL(s.valor)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveService(s.id)}
                        className="text-slate-400 hover:text-red-600 transition-colors"
                        aria-label="Remover serviço"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Parts from Inventory */}
          <div className="border-t border-slate-200 pt-5">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">
              Peças do Estoque
            </h3>
            <div className="flex flex-col sm:flex-row gap-2 mb-3">
              <select
                value={selectedPartId}
                onChange={(e) => setSelectedPartId(e.target.value)}
                className="flex-1 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                {parts.map((p) => (
                  <option
                    key={p.id}
                    value={p.id}
                    disabled={p.quantidade === 0}
                  >
                    {p.codigo} — {p.nome} ({formatBRL(p.precoVenda)} · Disp.:{' '}
                    {p.quantidade})
                  </option>
                ))}
              </select>
              <input
                type="number"
                min="1"
                value={partQty}
                onChange={(e) => setPartQty(e.target.value)}
                className="w-full sm:w-24 px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                aria-label="Quantidade"
              />
              <button
                type="button"
                onClick={handleAddPart}
                className="px-3.5 py-2 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                Incluir Peça
              </button>
            </div>

            {pecasOS.length > 0 && (
              <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
                {pecasOS.map((p) => (
                  <div
                    key={p.pecaId}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-sm"
                  >
                    <div>
                      <span className="text-slate-800 font-medium">
                        {p.nome}
                      </span>
                      <span className="ml-2 text-xs font-mono text-slate-500 tabular-nums">
                        {p.quantidade}x {formatBRL(p.valorUnitario)}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono font-medium text-slate-900 tabular-nums">
                        {formatBRL(p.quantidade * p.valorUnitario)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemovePart(p.pecaId)}
                        className="text-slate-400 hover:text-red-600 transition-colors"
                        aria-label="Remover peça"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Summary Bar */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
              <span>
                Serviços:{' '}
                <strong className="font-mono text-slate-900 tabular-nums">
                  {formatBRL(totalServicos)}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Peças:{' '}
                <strong className="font-mono text-slate-900 tabular-nums">
                  {formatBRL(totalPecas)}
                </strong>
              </span>
            </div>
            <div className="text-right">
              <span className="text-xs text-slate-500 mr-2">Total da OS:</span>
              <span className="text-lg font-bold font-mono text-blue-700 tabular-nums">
                {formatBRL(totalGeral)}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
            >
              {isEditing ? 'Salvar Alterações da OS' : 'Abrir Ordem de Serviço'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                               CLOSE OS MODAL                               */
/* -------------------------------------------------------------------------- */

interface CloseOSModalProps {
  os: ServiceOrder;
  client?: Client;
  onClose: () => void;
  onConfirm: (osId: string, paymentMethod: PaymentMethod) => void;
}

const PAYMENT_METHODS: PaymentMethod[] = [
  'PIX',
  'Cartão de Crédito',
  'Cartão de Débito',
  'Dinheiro',
];

export function CloseOSModal({
  os,
  client,
  onClose,
  onConfirm,
}: CloseOSModalProps) {
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('PIX');
  const vehicle = client?.veiculos.find((v) => v.id === os.veiculoId);
  const { totalServicos, totalPecas, totalGeral } = calculateOSBreakdown(os);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-4">
      <div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Fechar {os.numero}
              </h2>
              <p className="text-xs text-slate-500">
                {client?.nome} · {vehicle?.modelo} ({vehicle?.placa})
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

        <div className="p-6 space-y-5">
          {/* Totals summary */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Mão de obra ({os.servicos.length} itens)</span>
              <span className="font-mono tabular-nums">
                {formatBRL(totalServicos)}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Peças ({os.pecas.length} itens)</span>
              <span className="font-mono tabular-nums">
                {formatBRL(totalPecas)}
              </span>
            </div>
            <div className="border-t border-slate-200 pt-2 flex justify-between items-center font-semibold text-slate-900">
              <span>Total a Receber</span>
              <span className="text-lg font-mono text-emerald-700 tabular-nums">
                {formatBRL(totalGeral)}
              </span>
            </div>
          </div>

          {/* Payment method selector */}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-2">
              Forma de Pagamento
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {PAYMENT_METHODS.map((method) => {
                const active = paymentMethod === method;
                return (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setPaymentMethod(method)}
                    className={`px-3.5 py-2.5 rounded-lg border text-sm font-medium transition-colors flex items-center gap-2 ${
                      active
                        ? 'bg-blue-50 border-blue-600 text-blue-700'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <CreditCard className="w-4 h-4 shrink-0" />
                    <span className="truncate">{method}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Integration preview note */}
          <div className="rounded-lg bg-blue-50/70 border border-blue-200/80 p-3.5 text-xs text-blue-900 space-y-1">
            <p className="font-semibold">Ações automáticas ao confirmar:</p>
            <p>
              • Lançar entrada de{' '}
              <strong className="font-mono tabular-nums">
                {formatBRL(totalGeral)}
              </strong>{' '}
              no Controle Financeiro ({paymentMethod}).
            </p>
            {os.pecas.length > 0 && (
              <p>
                • Baixar{' '}
                <strong>
                  {os.pecas.reduce((acc, p) => acc + p.quantidade, 0)} unidade(s)
                </strong>{' '}
                de peças do Controle de Estoque.
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => onConfirm(os.id, paymentMethod)}
              className="px-5 py-2 text-sm font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 transition-colors"
            >
              Confirmar Fechamento
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                            OS RECEIPT / PRINT MODAL                        */
/* -------------------------------------------------------------------------- */

interface ReceiptModalProps {
  os: ServiceOrder;
  client?: Client;
  onClose: () => void;
}

export function ReceiptModal({ os, client, onClose }: ReceiptModalProps) {
  const vehicle = client?.veiculos.find((v) => v.id === os.veiculoId);
  const { totalServicos, totalPecas, totalGeral } = calculateOSBreakdown(os);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-4 print-only-container">
      <div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden print-only-container">
        {/* Modal toolbar (hidden on print) */}
        <div className="no-print px-6 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
          <span className="text-sm font-semibold text-slate-800">
            Resumo da Ordem de Serviço
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-1.5 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              Imprimir Recibo
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200/70"
              aria-label="Fechar recibo"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Document Body */}
        <div className="overflow-y-auto p-8 space-y-6 text-slate-900">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-200 pb-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
                <Wrench className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-lg font-bold font-display tracking-tight text-slate-900">
                  MVS Soluções Automotivas
                </h1>
                <div className="text-xs text-slate-500 leading-relaxed mt-0.5">
                  <p>Araripe Macedo, 567 — Jóquei Clube</p>
                  <p>CNPJ: 46.215.635/0001-07</p>
                  <p>Tel./WhatsApp: (85) 92181-5134</p>
                  <p className="break-all">Mvssolucoesautomotivas@hotmail.com</p>
                </div>
              </div>
            </div>

            <div className="sm:text-right">
              <div className="text-xs text-slate-500">
                {os.status === 'Fechada'
                  ? 'RECIBO DE SERVIÇOS'
                  : 'ORÇAMENTO / ORDEM DE SERVIÇO'}
              </div>
              <div className="text-xl font-bold font-mono text-blue-700 tabular-nums mt-0.5">
                {os.numero}
              </div>
              <div className="mt-1.5">
                <OSStatusBadge status={os.status} />
              </div>
            </div>
          </div>

          {/* Client & Vehicle Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
            <div>
              <h3 className="text-xs font-semibold text-slate-500 mb-1.5">
                Dados do Cliente
              </h3>
              <p className="font-semibold text-slate-900">
                {client?.nome ?? '—'}
              </p>
              <p className="text-xs text-slate-600 mt-0.5 font-mono tabular-nums">
                CPF/CNPJ: {client?.documento ?? '—'}
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                Contato: {client?.telefone ?? '—'}
              </p>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-slate-500 mb-1.5">
                Dados do Veículo
              </h3>
              <p className="font-semibold text-slate-900">
                {vehicle
                  ? `${vehicle.marca} ${vehicle.modelo} (${vehicle.ano})`
                  : '—'}
              </p>
              <p className="text-xs text-slate-600 mt-0.5 font-mono tabular-nums">
                Placa: {vehicle?.placa ?? '—'} · KM:{' '}
                {vehicle ? `${formatNumberBR(vehicle.kmAtual)} km` : '—'}
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                Mecânico: {os.mecanico}
              </p>
            </div>
          </div>

          {/* Dates & Problem */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 text-xs space-y-2">
            <div className="flex flex-wrap gap-x-6 gap-y-1 text-slate-600">
              <span>
                Abertura:{' '}
                <strong className="font-mono text-slate-900 tabular-nums">
                  {formatDateBR(os.dataAbertura)}
                </strong>
              </span>
              {os.dataFechamento && (
                <span>
                  Fechamento:{' '}
                  <strong className="font-mono text-slate-900 tabular-nums">
                    {formatDateBR(os.dataFechamento)}
                  </strong>
                </span>
              )}
              {os.formaPagamento && (
                <span>
                  Pagamento:{' '}
                  <strong className="text-slate-900">
                    {os.formaPagamento}
                  </strong>
                </span>
              )}
            </div>
            <div className="pt-1 border-t border-slate-200/80 text-slate-700">
              <span className="font-semibold text-slate-900">
                Relato / Diagnóstico:{' '}
              </span>
              {os.descricaoProblema}
            </div>
          </div>

          {/* Services Table */}
          <div>
            <h3 className="text-xs font-semibold text-slate-500 mb-2">
              Serviços Executados (Mão de Obra)
            </h3>
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-2 text-left font-medium">Descrição</th>
                  <th className="py-2 text-right font-medium">Valor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {os.servicos.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2 text-slate-800">{s.descricao}</td>
                    <td className="py-2 text-right font-mono tabular-nums text-slate-900">
                      {formatBRL(s.valor)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Parts Table */}
          {os.pecas.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold text-slate-500 mb-2">
                Peças e Insumos Aplicados
              </h3>
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="py-2 text-left font-medium">Peça</th>
                    <th className="py-2 text-right font-medium">Qtd.</th>
                    <th className="py-2 text-right font-medium">Unitário</th>
                    <th className="py-2 text-right font-medium">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {os.pecas.map((p) => (
                    <tr key={p.pecaId}>
                      <td className="py-2 text-slate-800">
                        <span>{p.nome}</span>
                        <span className="ml-2 text-xs font-mono text-slate-400">
                          {p.codigo}
                        </span>
                      </td>
                      <td className="py-2 text-right font-mono tabular-nums text-slate-700">
                        {p.quantidade}
                      </td>
                      <td className="py-2 text-right font-mono tabular-nums text-slate-700">
                        {formatBRL(p.valorUnitario)}
                      </td>
                      <td className="py-2 text-right font-mono tabular-nums text-slate-900">
                        {formatBRL(p.quantidade * p.valorUnitario)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Totals */}
          <div className="border-t border-slate-200 pt-4 flex justify-end">
            <div className="w-full sm:w-64 space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal Serviços</span>
                <span className="font-mono tabular-nums">
                  {formatBRL(totalServicos)}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Subtotal Peças</span>
                <span className="font-mono tabular-nums">
                  {formatBRL(totalPecas)}
                </span>
              </div>
              <div className="flex justify-between items-center border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
                <span>Total Geral</span>
                <span className="font-mono tabular-nums text-blue-700">
                  {formatBRL(totalGeral)}
                </span>
              </div>
            </div>
          </div>

          {/* Signature Footer */}
          <div className="pt-8 grid grid-cols-2 gap-8 text-center text-xs text-slate-500">
            <div className="border-t border-slate-300 pt-2">
              Assinatura do Responsável Técnico
            </div>
            <div className="border-t border-slate-300 pt-2">
              Assinatura do Cliente ({client?.nome.split(' ')[0] ?? 'Cliente'})
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
