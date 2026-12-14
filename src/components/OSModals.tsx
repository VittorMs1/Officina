import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Car,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  CreditCard,
  Fuel,
  Percent,
  Plus,
  Printer,
  ShieldCheck,
  Trash2,
  User,
  UserPlus,
  Wrench,
  X,
} from 'lucide-react';
import {
  Client,
  FinanceMethod,
  FuelLevel,
  Mechanic,
  OSPartItem,
  OSPaymentPlan,
  OSServiceItem,
  OSStatus,
  Part,
  PaymentMethod,
  ServiceOrder,
  ServicePreset,
  Vehicle,
  WorkshopProfile,
} from '../types';
import {
  addDaysISO,
  buildInstallments,
  buildWhatsAppOSMessage,
  calculateOSBreakdown,
  calculateOSMargin,
  copyTextToClipboard,
  describePayment,
  formatBRL,
  formatDateBR,
  formatNumberBR,
  formatPercentBR,
  getOSMechanics,
  getServiceMechanic,
  getTodayISO,
  normalizePlate,
} from '../utils/format';
import { OSStatusBadge } from './StatusBadge';
import { OSPhotoEditor, PrintPhotoGrid, useOSPhotoDraft } from './OSPhotos';
import { isDesktopApp } from '../data/dataStore';
import {
  ClientVehicleSearch,
  PartSearch,
  VehicleHistory,
} from './OSQuickTools';

/* -------------------------------------------------------------------------- */
/*                                NEW / EDIT OS MODAL                         */
/* -------------------------------------------------------------------------- */

interface NewOSModalProps {
  clients: Client[];
  mechanics: Mechanic[];
  parts: Part[];
  /** Todas as OS (para o histórico do veículo). */
  serviceOrders: ServiceOrder[];
  /** Serviços rápidos (Configurações → Serviços rápidos). */
  servicePresets: ServicePreset[];
  nextNumber: string;
  initialOS?: ServiceOrder;
  onClose: () => void;
  onCreate: (os: Omit<ServiceOrder, 'id'>) => void;
  onUpdate?: (osId: string, updated: Omit<ServiceOrder, 'id'>) => void;
  onQuickCreateClient?: (client: Omit<Client, 'id'>) => Client;
  onQuickAddVehicle?: (
    clientId: string,
    vehicle: Omit<Vehicle, 'id'>
  ) => Vehicle;
  onQuickAddMechanic?: (mechanic: Omit<Mechanic, 'id'>) => Mechanic;
}

/** Serviço inicial de uma OS nova; some sozinho se ainda não foi mexido. */
const DEFAULT_SERVICE_ID = 's-init';

type ItemsNotice = { where: 'historico' | 'servicos'; text: string; warnings: string[] };

const FUEL_LEVELS: FuelLevel[] = ['Reserva', '1/4', '1/2', '3/4', 'Cheio'];

export function NewOSModal({
  clients,
  mechanics,
  parts,
  serviceOrders,
  servicePresets,
  nextNumber,
  initialOS,
  onClose,
  onCreate,
  onUpdate,
  onQuickCreateClient,
  onQuickAddVehicle,
  onQuickAddMechanic,
}: NewOSModalProps) {
  const isEditing = Boolean(initialOS);
  const firstClient = clients[0];
  const initialClient =
    clients.find((c) => c.id === initialOS?.clienteId) ?? firstClient;
  const initialVehicle =
    initialClient?.veiculos.find((v) => v.id === initialOS?.veiculoId) ??
    initialClient?.veiculos[0];
  const activeMechanicNames = useMemo(
    () => mechanics.filter((m) => m.ativo).map((m) => m.nome),
    [mechanics]
  );

  const [clienteId, setClienteId] = useState(initialClient?.id ?? '');
  const [veiculoId, setVeiculoId] = useState(initialVehicle?.id ?? '');
  const [mecanico, setMecanico] = useState(
    initialOS?.mecanico ?? activeMechanicNames[0] ?? ''
  );
  const [statusInicial, setStatusInicial] = useState<
    Exclude<OSStatus, 'Fechada'>
  >(
    initialOS && initialOS.status !== 'Fechada' ? initialOS.status : 'Aberta'
  );
  const [dataPrevisaoEntrega, setDataPrevisaoEntrega] = useState(
    initialOS?.dataPrevisaoEntrega ?? addDaysISO(2)
  );
  const [descricaoProblema, setDescricaoProblema] = useState(
    initialOS?.descricaoProblema ?? ''
  );

  // Quick inline client / vehicle / mechanic creator states
  const [quickMode, setQuickMode] = useState<
    'none' | 'client' | 'vehicle' | 'mechanic'
  >('none');
  const [qNome, setQNome] = useState('');
  const [qTelefone, setQTelefone] = useState('');
  const [qDocumento, setQDocumento] = useState('');
  const [qMarca, setQMarca] = useState('');
  const [qModelo, setQModelo] = useState('');
  const [qAno, setQAno] = useState('2023');
  const [qPlaca, setQPlaca] = useState('');
  const [qKm, setQKm] = useState('');
  const [qMecNome, setQMecNome] = useState('');
  const [qMecEspecialidade, setQMecEspecialidade] = useState('');
  const [qMecTelefone, setQMecTelefone] = useState('');

  // Checklist de Entrada
  const [kmEntrada, setKmEntrada] = useState<string>(
    initialOS?.kmEntrada !== undefined
      ? String(initialOS.kmEntrada)
      : initialVehicle
        ? String(initialVehicle.kmAtual)
        : ''
  );
  const [nivelCombustivel, setNivelCombustivel] = useState<FuelLevel>(
    initialOS?.nivelCombustivel ?? '1/2'
  );
  const [observacoesEntrada, setObservacoesEntrada] = useState(
    initialOS?.observacoesEntrada ?? ''
  );
  const photoDraft = useOSPhotoDraft(initialOS?.fotos);

  // Serviços (mão de obra)
  const [servicos, setServicos] = useState<OSServiceItem[]>(
    initialOS
      ? initialOS.servicos
      : [
          {
            id: DEFAULT_SERVICE_ID,
            descricao: 'Diagnóstico e mão de obra geral',
            valor: 150,
          },
        ]
  );
  const [novaDescServico, setNovaDescServico] = useState('');
  const [novoValorServico, setNovoValorServico] = useState('');
  const [novoMecanicoServico, setNovoMecanicoServico] = useState(
    initialOS?.mecanico ?? activeMechanicNames[0] ?? ''
  );

  // Peças selecionadas
  const [pecasOS, setPecasOS] = useState<OSPartItem[]>(initialOS?.pecas ?? []);
  const [partQty, setPartQty] = useState('1');

  const [error, setError] = useState('');
  const [itemsNotice, setItemsNotice] = useState<ItemsNotice | null>(null);

  const selectedClient = useMemo(
    () => clients.find((c) => c.id === clienteId),
    [clients, clienteId]
  );

  // Visitas anteriores do veículo escolhido (a mais recente primeiro)
  const vehicleHistory = useMemo(
    () =>
      veiculoId
        ? serviceOrders
            .filter((os) => os.veiculoId === veiculoId && os.id !== initialOS?.id)
            .sort(
              (a, b) =>
                b.dataAbertura.localeCompare(a.dataAbertura) ||
                b.numero.localeCompare(a.numero, 'pt-BR', { numeric: true })
            )
        : [],
    [serviceOrders, veiculoId, initialOS?.id]
  );

  const availableMechanics = useMemo(
    () =>
      Array.from(
        new Set(
          [
            ...activeMechanicNames,
            mecanico,
            ...servicos
              .map((s) => s.mecanico)
              .filter((m): m is string => Boolean(m)),
          ].filter(Boolean)
        )
      ),
    [activeMechanicNames, mecanico, servicos]
  );

  const participatingMechanics = useMemo(
    () => getOSMechanics({ mecanico, servicos }),
    [mecanico, servicos]
  );

  const resetQuickForm = () => {
    setQNome('');
    setQTelefone('');
    setQDocumento('');
    setQMarca('');
    setQModelo('');
    setQAno('2023');
    setQPlaca('');
    setQKm('');
    setQMecNome('');
    setQMecEspecialidade('');
    setQMecTelefone('');
    setQuickMode('none');
  };

  const handleSaveQuickMechanic = () => {
    if (!onQuickAddMechanic) return;
    const cleanName = qMecNome.trim();
    if (cleanName.length < 2) {
      setError('Informe o nome completo do mecânico.');
      return;
    }
    const existing = mechanics.find(
      (m) => m.nome.toLowerCase() === cleanName.toLowerCase()
    );
    if (existing) {
      setError('Já existe um mecânico cadastrado com esse nome.');
      return;
    }
    const created = onQuickAddMechanic({
      nome: cleanName,
      especialidade: qMecEspecialidade.trim() || undefined,
      telefone: qMecTelefone.trim() || undefined,
      ativo: true,
    });
    if (!mecanico || novoMecanicoServico === mecanico) {
      setNovoMecanicoServico(created.nome);
    }
    setMecanico(created.nome);
    setError('');
    resetQuickForm();
  };

  const handleSaveQuickClient = () => {
    if (!onQuickCreateClient) return;
    if (!qNome.trim() || !qTelefone.trim()) {
      setError('Informe ao menos Nome e Telefone do novo cliente.');
      return;
    }
    if (!qMarca.trim() || !qModelo.trim() || normalizePlate(qPlaca).length < 7) {
      setError('Informe Marca, Modelo e Placa Mercosul (7 caracteres).');
      return;
    }
    const parsedYear = parseInt(qAno, 10) || 2023;
    const parsedKm = Math.max(0, parseInt(qKm || '0', 10) || 0);

    const created = onQuickCreateClient({
      nome: qNome.trim(),
      telefone: qTelefone.trim(),
      documento: qDocumento.trim() || 'Não informado',
      veiculos: [
        {
          id: `vei-${Date.now()}`,
          marca: qMarca.trim(),
          modelo: qModelo.trim(),
          ano: parsedYear,
          placa: normalizePlate(qPlaca),
          kmAtual: parsedKm,
        },
      ],
    });
    setClienteId(created.id);
    setVeiculoId(created.veiculos[0].id);
    setKmEntrada(String(parsedKm));
    setError('');
    resetQuickForm();
  };

  const handleSaveQuickVehicle = () => {
    if (!onQuickAddVehicle || !clienteId) return;
    if (!qMarca.trim() || !qModelo.trim() || normalizePlate(qPlaca).length < 7) {
      setError('Informe Marca, Modelo e Placa Mercosul (7 caracteres).');
      return;
    }
    const parsedYear = parseInt(qAno, 10) || 2023;
    const parsedKm = Math.max(0, parseInt(qKm || '0', 10) || 0);

    const createdVehicle = onQuickAddVehicle(clienteId, {
      marca: qMarca.trim(),
      modelo: qModelo.trim(),
      ano: parsedYear,
      placa: normalizePlate(qPlaca),
      kmAtual: parsedKm,
    });
    setVeiculoId(createdVehicle.id);
    setKmEntrada(String(parsedKm));
    setError('');
    resetQuickForm();
  };

  const handleClientChange = (newClientId: string) => {
    setItemsNotice(null);
    setClienteId(newClientId);
    const cli = clients.find((c) => c.id === newClientId);
    const firstVei = cli?.veiculos[0];
    setVeiculoId(firstVei?.id ?? '');
    if (firstVei) {
      setKmEntrada(String(firstVei.kmAtual));
    }
  };

  const handleVehicleChange = (newVehicleId: string) => {
    setItemsNotice(null);
    setVeiculoId(newVehicleId);
    const vei = selectedClient?.veiculos.find((v) => v.id === newVehicleId);
    if (vei) {
      setKmEntrada(String(vei.kmAtual));
    }
  };

  const handleLeadMechanicChange = (nextMechanic: string) => {
    setMecanico(nextMechanic);
    if (novoMecanicoServico === mecanico) {
      setNovoMecanicoServico(nextMechanic);
    }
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
      {
        id: `srv-${Date.now()}`,
        descricao: desc,
        valor: val,
        mecanico: novoMecanicoServico || mecanico,
      },
    ]);
    setNovaDescServico('');
    setNovoValorServico('');
  };

  /** Acrescenta serviços; o serviço inicial padrão sai se ainda não foi mexido. */
  const appendServices = (items: Array<{ descricao: string; valor: number }>) => {
    const stamp = Date.now();
    setServicos((prev) => {
      const base =
        prev.length === 1 && prev[0].id === DEFAULT_SERVICE_ID ? [] : prev;
      return [
        ...base,
        ...items.map((item, i) => ({
          id: `srv-${stamp}-${i}-${Math.random().toString(36).slice(2, 5)}`,
          descricao: item.descricao,
          valor: item.valor,
          mecanico: novoMecanicoServico || mecanico,
        })),
      ];
    });
  };

  /**
   * Acrescenta peças respeitando o estoque disponível. Devolve avisos do que
   * não coube (sem estoque ou item excluído).
   */
  const appendParts = (
    items: Array<{ pecaId: string; quantidade: number; nome?: string }>
  ): string[] => {
    const warnings: string[] = [];
    const next = [...pecasOS];
    items.forEach((item) => {
      const part = parts.find((p) => p.id === item.pecaId);
      if (!part) {
        warnings.push(`${item.nome ?? 'Um item'}: não está mais cadastrado no estoque`);
        return;
      }
      const index = next.findIndex((p) => p.pecaId === part.id);
      const already = index >= 0 ? next[index].quantidade : 0;
      const qty = Math.min(item.quantidade, Math.max(0, part.quantidade - already));
      if (qty < item.quantidade) {
        warnings.push(
          qty === 0
            ? `${part.nome}: sem estoque disponível`
            : `${part.nome}: só ${qty} de ${item.quantidade} un. em estoque`
        );
      }
      if (qty <= 0) return;
      if (index >= 0) {
        next[index] = { ...next[index], quantidade: already + qty };
      } else {
        next.push({
          pecaId: part.id,
          codigo: part.codigo,
          nome: part.nome,
          quantidade: qty,
          valorUnitario: part.precoVenda,
        });
      }
    });
    setPecasOS(next);
    return warnings;
  };

  const handleApplyPreset = (preset: ServicePreset) => {
    setError('');
    appendServices([{ descricao: preset.descricao, valor: preset.valor }]);
    const warnings = appendParts(preset.pecas);
    setItemsNotice(
      preset.pecas.length > 0
        ? {
            where: 'servicos',
            text: `“${preset.descricao}” adicionado com ${preset.pecas.length} item(ns) do estoque.`,
            warnings,
          }
        : null
    );
  };

  /** Copia serviços e peças de uma visita anterior (preço atual das peças). */
  const handleReuseOS = (source: ServiceOrder) => {
    setError('');
    appendServices(source.servicos);
    const warnings = appendParts(source.pecas);
    setItemsNotice({
      where: 'historico',
      text: `Serviços e peças da ${source.numero} adicionados. Confira os valores antes de salvar.`,
      warnings,
    });
  };

  const handlePickClientVehicle = (newClientId: string, newVehicleId?: string) => {
    setQuickMode('none');
    setItemsNotice(null);
    setClienteId(newClientId);
    const cli = clients.find((c) => c.id === newClientId);
    const vei =
      cli?.veiculos.find((v) => v.id === newVehicleId) ?? cli?.veiculos[0];
    setVeiculoId(vei?.id ?? '');
    if (vei) setKmEntrada(String(vei.kmAtual));
  };

  const handleServiceMechanicChange = (id: string, nextMechanic: string) => {
    setServicos((prev) =>
      prev.map((s) => (s.id === id ? { ...s, mecanico: nextMechanic } : s))
    );
  };

  const handleRemoveService = (id: string) => {
    setServicos((prev) => prev.filter((s) => s.id !== id));
  };

  const handleAddPart = (part: Part) => {
    const qty = parseInt(partQty, 10);
    if (!part || isNaN(qty) || qty <= 0) {
      setError('Selecione um item e informe uma quantidade válida.');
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
    desconto: initialOS?.desconto,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clienteId || !veiculoId) {
      setError('Selecione ou cadastre um cliente e um veículo.');
      return;
    }
    if (!mecanico.trim()) {
      setError('Selecione ou cadastre um mecânico responsável.');
      return;
    }
    if (!descricaoProblema.trim()) {
      setError('Descreva o problema relatado ou serviço solicitado.');
      return;
    }
    if (servicos.length === 0 && pecasOS.length === 0) {
      setError('Adicione pelo menos um serviço ou item à Ordem de Serviço.');
      return;
    }

    if (photoDraft.busy) {
      setError('Aguarde as fotos terminarem de salvar.');
      return;
    }

    const parsedKm = parseInt(kmEntrada, 10);

    const payload: Omit<ServiceOrder, 'id'> = {
      numero: initialOS ? initialOS.numero : nextNumber,
      clienteId,
      veiculoId,
      mecanico,
      descricaoProblema: descricaoProblema.trim(),
      status: initialOS?.status === 'Fechada' ? 'Fechada' : statusInicial,
      dataAbertura: initialOS ? initialOS.dataAbertura : getTodayISO(),
      dataPrevisaoEntrega: dataPrevisaoEntrega || undefined,
      dataFechamento: initialOS?.dataFechamento,
      formaPagamento: initialOS?.formaPagamento,
      pagamento: initialOS?.pagamento,
      desconto: initialOS?.desconto,
      garantiaDias: initialOS?.garantiaDias,
      kmEntrada: !isNaN(parsedKm) && parsedKm >= 0 ? parsedKm : undefined,
      nivelCombustivel,
      observacoesEntrada: observacoesEntrada.trim() || undefined,
      servicos: servicos.map((s) => ({
        ...s,
        mecanico: getServiceMechanic(s, mecanico),
      })),
      pecas: pecasOS,
      fotos: photoDraft.commit(),
    };

    if (initialOS && onUpdate) {
      onUpdate(initialOS.id, payload);
    } else {
      onCreate(payload);
    }
  };

  const renderItemsNotice = (where: ItemsNotice['where']) =>
    itemsNotice?.where === where ? (
      <div
        className={`flex items-start gap-2.5 p-3 rounded-lg border text-xs ${
          itemsNotice.warnings.length > 0
            ? 'bg-amber-50 border-amber-200 text-amber-800'
            : 'bg-emerald-50 border-emerald-200 text-emerald-800'
        }`}
      >
        {itemsNotice.warnings.length > 0 ? (
          <AlertCircle className="w-4 h-4 shrink-0 mt-px" />
        ) : (
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-px" />
        )}
        <div className="flex-1 min-w-0">
          <p>{itemsNotice.text}</p>
          {itemsNotice.warnings.length > 0 && (
            <ul className="mt-1 list-disc pl-4 space-y-0.5">
              {itemsNotice.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          )}
        </div>
        <button
          type="button"
          onClick={() => setItemsNotice(null)}
          className="shrink-0 opacity-60 hover:opacity-100"
          aria-label="Fechar aviso"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    ) : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-4">
      <div className="bg-surface border border-slate-200 rounded-xl shadow-xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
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
                ? 'Atualize estágio, previsão, checklist, diagnóstico, serviços ou itens desta OS'
                : 'Crie um Orçamento para aprovação ou já abra a OS direto para o pátio'}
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

          {/* Stage (Orçamento vs Aberta) + Delivery Forecast */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Etapa Inicial *
              </label>
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setStatusInicial('Orçamento')}
                  className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                    statusInicial === 'Orçamento'
                      ? 'bg-violet-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Orçamento (Aprovar)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setStatusInicial(
                      initialOS &&
                        initialOS.status !== 'Orçamento' &&
                        initialOS.status !== 'Fechada'
                        ? initialOS.status
                        : 'Aberta'
                    )
                  }
                  className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                    statusInicial !== 'Orçamento'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  OS Aprovada ({statusInicial !== 'Orçamento' ? statusInicial : 'Aberta'})
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-blue-600" />
                Previsão de Entrega
              </label>
              <input
                type="date"
                value={dataPrevisaoEntrega}
                onChange={(e) => setDataPrevisaoEntrega(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-surface border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
          </div>

          {/* Quick search: plate, name, phone or document fills client + vehicle */}
          {clients.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Buscar cliente ou veículo
              </label>
              <ClientVehicleSearch
                clients={clients}
                onPick={handlePickClientVehicle}
                autoFocus={!isEditing}
              />
            </div>
          )}

          {/* Client, Vehicle, Mechanic + Quick inline create buttons */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-medium text-slate-700">
                  Cliente *
                </label>
                {onQuickCreateClient && (
                  <button
                    type="button"
                    onClick={() =>
                      setQuickMode((m) => (m === 'client' ? 'none' : 'client'))
                    }
                    className="text-[11px] font-semibold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1"
                  >
                    <UserPlus className="w-3 h-3" />
                    {quickMode === 'client' ? 'Fechar' : '+ Novo'}
                  </button>
                )}
              </div>
              <select
                value={clienteId}
                onChange={(e) => handleClientChange(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-surface border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-medium text-slate-700">
                  Veículo *
                </label>
                {onQuickAddVehicle && clienteId && (
                  <button
                    type="button"
                    onClick={() =>
                      setQuickMode((m) =>
                        m === 'vehicle' ? 'none' : 'vehicle'
                      )
                    }
                    className="text-[11px] font-semibold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1"
                  >
                    <Car className="w-3 h-3" />
                    {quickMode === 'vehicle' ? 'Fechar' : '+ Placa'}
                  </button>
                )}
              </div>
              <select
                value={veiculoId}
                onChange={(e) => handleVehicleChange(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-surface border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                {selectedClient?.veiculos.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.marca} {v.modelo} ({v.placa})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-medium text-slate-700">
                  Mecânico Responsável *
                </label>
                {onQuickAddMechanic && (
                  <button
                    type="button"
                    onClick={() =>
                      setQuickMode((m) =>
                        m === 'mechanic' ? 'none' : 'mechanic'
                      )
                    }
                    className="text-[11px] font-semibold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1"
                  >
                    <Wrench className="w-3 h-3" />
                    {quickMode === 'mechanic' ? 'Fechar' : '+ Novo'}
                  </button>
                )}
              </div>
              <select
                value={mecanico}
                onChange={(e) => handleLeadMechanicChange(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-surface border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                {availableMechanics.length === 0 ? (
                  <option value="">Nenhum mecânico cadastrado</option>
                ) : (
                  availableMechanics.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          {/* Inline Quick Client / Quick Vehicle / Quick Mechanic Registration Panel */}
          {quickMode !== 'none' && (
            <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-blue-900">
                  {quickMode === 'client'
                    ? 'Cadastro Rápido de Novo Cliente + Veículo'
                    : quickMode === 'vehicle'
                      ? `Adicionar Novo Veículo para ${selectedClient?.nome ?? ''}`
                      : 'Cadastro Rápido de Mecânico'}
                </span>
                <button
                  type="button"
                  onClick={resetQuickForm}
                  className="text-xs text-slate-500 hover:text-slate-700"
                >
                  Cancelar
                </button>
              </div>

              {quickMode === 'mechanic' ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    value={qMecNome}
                    onChange={(e) => setQMecNome(e.target.value)}
                    placeholder="Nome do mecânico *"
                    className="px-3 py-1.5 text-xs bg-surface border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                  <input
                    type="text"
                    value={qMecEspecialidade}
                    onChange={(e) => setQMecEspecialidade(e.target.value)}
                    placeholder="Especialidade (opcional)"
                    className="px-3 py-1.5 text-xs bg-surface border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                  <input
                    type="tel"
                    value={qMecTelefone}
                    onChange={(e) => setQMecTelefone(e.target.value)}
                    placeholder="Telefone / WhatsApp (opcional)"
                    className="px-3 py-1.5 text-xs font-mono bg-surface border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </div>
              ) : (
                <>
                  {quickMode === 'client' && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        type="text"
                        value={qNome}
                        onChange={(e) => setQNome(e.target.value)}
                        placeholder="Nome do cliente *"
                        className="px-3 py-1.5 text-xs bg-surface border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                      />
                      <input
                        type="text"
                        value={qTelefone}
                        onChange={(e) => setQTelefone(e.target.value)}
                        placeholder="WhatsApp (85) 99999-0000 *"
                        className="px-3 py-1.5 text-xs font-mono bg-surface border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                      />
                      <input
                        type="text"
                        value={qDocumento}
                        onChange={(e) => setQDocumento(e.target.value)}
                        placeholder="CPF / CNPJ (opcional)"
                        className="px-3 py-1.5 text-xs font-mono bg-surface border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                    <input
                      type="text"
                      value={qMarca}
                      onChange={(e) => setQMarca(e.target.value)}
                      placeholder="Marca *"
                      className="px-3 py-1.5 text-xs bg-surface border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                    />
                    <input
                      type="text"
                      value={qModelo}
                      onChange={(e) => setQModelo(e.target.value)}
                      placeholder="Modelo *"
                      className="px-3 py-1.5 text-xs bg-surface border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                    />
                    <input
                      type="number"
                      value={qAno}
                      onChange={(e) => setQAno(e.target.value)}
                      placeholder="Ano"
                      className="px-3 py-1.5 text-xs font-mono bg-surface border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                    />
                    <input
                      type="text"
                      value={qPlaca}
                      onChange={(e) => setQPlaca(normalizePlate(e.target.value))}
                      placeholder="Placa *"
                      maxLength={7}
                      className="px-3 py-1.5 text-xs font-mono uppercase bg-surface border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                    />
                    <input
                      type="number"
                      min="0"
                      value={qKm}
                      onChange={(e) => setQKm(e.target.value)}
                      placeholder="KM Atual"
                      className="px-3 py-1.5 text-xs font-mono bg-surface border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                    />
                  </div>
                </>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={
                    quickMode === 'client'
                      ? handleSaveQuickClient
                      : quickMode === 'vehicle'
                        ? handleSaveQuickVehicle
                        : handleSaveQuickMechanic
                  }
                  className="px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
                >
                  {quickMode === 'client'
                    ? 'Salvar e Selecionar Cliente'
                    : quickMode === 'vehicle'
                      ? 'Salvar e Selecionar Veículo'
                      : 'Salvar e Selecionar Mecânico'}
                </button>
              </div>
            </div>
          )}

          {/* Previous visits of the selected vehicle + "repeat" shortcut */}
          {veiculoId && (
            <VehicleHistory
              key={veiculoId}
              orders={vehicleHistory}
              onReuse={handleReuseOS}
              notice={renderItemsNotice('historico')}
            />
          )}

          {/* Vehicle Entry Checklist */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
              <ClipboardCheck className="w-4 h-4 text-blue-600" />
              <span>Checklist de Entrada do Veículo</span>
              <span className="font-normal text-slate-500">
                (atualiza automaticamente o KM no cadastro)
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Quilometragem de Entrada (KM)
                </label>
                <input
                  type="number"
                  min="0"
                  value={kmEntrada}
                  onChange={(e) => setKmEntrada(e.target.value)}
                  placeholder="Ex.: 48500"
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-surface border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5 flex items-center gap-1.5">
                  <Fuel className="w-3.5 h-3.5 text-slate-500" />
                  Nível de Combustível
                </label>
                <div className="grid grid-cols-5 gap-1 p-1 bg-surface border border-slate-200 rounded-lg">
                  {FUEL_LEVELS.map((level) => {
                    const active = nivelCombustivel === level;
                    return (
                      <button
                        key={level}
                        type="button"
                        onClick={() => setNivelCombustivel(level)}
                        className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-blue-600 text-white'
                            : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {level}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Observações de Lataria / Pertences (opcional)
              </label>
              <input
                type="text"
                value={observacoesEntrada}
                onChange={(e) => setObservacoesEntrada(e.target.value)}
                placeholder="Ex.: Risco no para-lama traseiro, estepe conferido, chave reserva..."
                className="w-full px-3 py-2 text-sm bg-surface border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <OSPhotoEditor draft={photoDraft} />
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
              className="w-full px-3 py-2 text-sm bg-surface border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          {/* Services (Labor) */}
          <div className="border-t border-slate-200 pt-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Serviços (Mão de Obra)
                  </h3>
                  {participatingMechanics.length > 1 && (
                    <span className="text-[11px] font-medium text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">
                      {participatingMechanics.length} mecânicos nesta OS
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Aponte qual mecânico executou cada serviço para divisão correta de comissão
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {servicePresets.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleApplyPreset(preset)}
                    title={
                      preset.pecas.length > 0
                        ? `${formatBRL(preset.valor)} + ${preset.pecas.length} item(ns) do estoque`
                        : formatBRL(preset.valor)
                    }
                    className="px-2 py-1 text-[11px] font-medium text-slate-600 bg-slate-100 hover:bg-blue-50 hover:text-blue-700 rounded-md transition-colors whitespace-nowrap inline-flex items-center gap-1"
                  >
                    + {preset.descricao}
                    {preset.pecas.length > 0 && (
                      <span className="text-[10px] font-semibold text-blue-700 bg-blue-100 rounded px-1">
                        +{preset.pecas.length} peça{preset.pecas.length > 1 ? 's' : ''}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
            {itemsNotice?.where === 'servicos' && (
              <div className="mb-3">{renderItemsNotice('servicos')}</div>
            )}
            <div className="flex flex-col sm:flex-row gap-2 mb-3">
              <input
                type="text"
                value={novaDescServico}
                onChange={(e) => setNovaDescServico(e.target.value)}
                placeholder="Descrição do serviço (ex.: Troca de óleo e filtros)"
                className="flex-1 px-3 py-2 text-sm bg-surface border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
              <select
                aria-label="Mecânico do serviço"
                value={novoMecanicoServico}
                onChange={(e) => setNovoMecanicoServico(e.target.value)}
                className="w-full sm:w-44 px-2.5 py-2 text-sm bg-surface border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                {availableMechanics.length === 0 ? (
                  <option value="">Sem mecânico</option>
                ) : (
                  availableMechanics.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))
                )}
              </select>
              <input
                type="number"
                step="0.01"
                min="0"
                value={novoValorServico}
                onChange={(e) => setNovoValorServico(e.target.value)}
                placeholder="Valor (R$)"
                className="w-full sm:w-28 px-3 py-2 text-sm font-mono tabular-nums bg-surface border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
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
                {servicos.map((s) => {
                  const execMechanic = getServiceMechanic(s, mecanico);
                  const isDifferentFromLead = execMechanic !== mecanico;
                  return (
                    <div
                      key={s.id}
                      className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-sm"
                    >
                      <span className="text-slate-700 flex-1 min-w-0">
                        {s.descricao}
                      </span>
                      <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                        <div className="relative flex items-center">
                          <User
                            className={`w-3.5 h-3.5 absolute left-2 pointer-events-none ${
                              isDifferentFromLead
                                ? 'text-blue-600'
                                : 'text-slate-400'
                            }`}
                          />
                          <select
                            aria-label={`Mecânico responsável por ${s.descricao}`}
                            value={execMechanic}
                            onChange={(e) =>
                              handleServiceMechanicChange(s.id, e.target.value)
                            }
                            className={`pl-7 pr-2 py-1 text-xs rounded-md border focus:outline-none focus:border-blue-600 cursor-pointer ${
                              isDifferentFromLead
                                ? 'bg-blue-50/70 border-blue-200 text-blue-800 font-medium'
                                : 'bg-slate-50 border-slate-200 text-slate-700'
                            }`}
                          >
                            {availableMechanics.length === 0 ? (
                              <option value="">Sem mecânico</option>
                            ) : (
                              availableMechanics.map((m) => (
                                <option key={m} value={m}>
                                  {m}
                                </option>
                              ))
                            )}
                          </select>
                        </div>
                        <span className="font-mono font-medium text-slate-900 tabular-nums min-w-[78px] text-right">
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
                  );
                })}
              </div>
            )}
          </div>

          {/* Parts from Inventory */}
          <div className="border-t border-slate-200 pt-5">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">
              Itens / Peças do Estoque
            </h3>
            <div className="flex flex-col sm:flex-row gap-2 mb-3">
              <input
                type="number"
                min="1"
                value={partQty}
                onChange={(e) => setPartQty(e.target.value)}
                className="w-full sm:w-20 px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                aria-label="Quantidade"
                title="Quantidade"
              />
              <div className="flex-1">
                <PartSearch
                  parts={parts}
                  onPick={handleAddPart}
                  isDisabled={(p) => p.quantidade === 0}
                  placeholder="Buscar item do estoque (nome, código ou categoria) e Enter para incluir…"
                />
              </div>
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
                        aria-label="Remover item"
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
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-surface border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
            >
              {isEditing
                ? 'Salvar Alterações da OS'
                : statusInicial === 'Orçamento'
                  ? 'Salvar Orçamento'
                  : 'Abrir Ordem de Serviço'}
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

export interface CloseOSPayload {
  desconto: number;
  garantiaDias: number;
  pagamento: OSPaymentPlan;
}

interface CloseOSModalProps {
  os: ServiceOrder;
  client?: Client;
  parts: Part[];
  /** Pre-selected warranty (Configurações > Operação). */
  defaultWarrantyDays: number;
  onClose: () => void;
  onConfirm: (osId: string, payload: CloseOSPayload) => void;
}

const PAYMENT_METHODS: PaymentMethod[] = [
  'PIX',
  'Cartão de Crédito',
  'Cartão de Débito',
  'Dinheiro',
];

/** Installments can also be paid by bank slip or transfer. */
const INSTALLMENT_METHODS: FinanceMethod[] = [
  'PIX',
  'Boleto',
  'Cartão de Crédito',
  'Transferência',
  'Dinheiro',
  'Cartão de Débito',
];

const MAX_INSTALLMENTS = 12;

export const WARRANTY_OPTIONS = [
  { label: 'Sem garantia', days: 0 },
  { label: '30 dias', days: 30 },
  { label: '60 dias', days: 60 },
  { label: '90 dias', days: 90 },
  { label: '180 dias', days: 180 },
];

export function CloseOSModal({
  os,
  client,
  parts,
  defaultWarrantyDays,
  onClose,
  onConfirm,
}: CloseOSModalProps) {
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('PIX');
  const [payMode, setPayMode] = useState<'avista' | 'parcelado'>('avista');
  const [entradaInput, setEntradaInput] = useState('');
  const [installmentCount, setInstallmentCount] = useState(2);
  const [firstDue, setFirstDue] = useState(() => addDaysISO(30));
  const [installmentMethod, setInstallmentMethod] =
    useState<FinanceMethod>('Boleto');
  const [discountMode, setDiscountMode] = useState<'valor' | 'percent'>('valor');
  const [discountInput, setDiscountInput] = useState('');
  const [garantiaDias, setGarantiaDias] = useState<number>(
    os.garantiaDias ?? defaultWarrantyDays
  );

  const vehicle = client?.veiculos.find((v) => v.id === os.veiculoId);
  const { totalServicos, totalPecas, subtotal } = calculateOSBreakdown({
    servicos: os.servicos,
    pecas: os.pecas,
    desconto: 0,
  });

  const parsedInput = Math.max(
    0,
    parseFloat((discountInput || '0').replace(',', '.')) || 0
  );
  const computedDiscount =
    discountMode === 'percent'
      ? Math.min(subtotal, (subtotal * Math.min(100, parsedInput)) / 100)
      : Math.min(subtotal, parsedInput);

  const totalFinal = Math.max(0, subtotal - computedDiscount);

  const margin = calculateOSMargin(
    { servicos: os.servicos, pecas: os.pecas, desconto: computedDiscount },
    parts
  );

  // Payment plan: "à vista" receives everything now; "parcelado" takes an
  // optional down payment and sends the rest to contas a receber.
  const entrada =
    payMode === 'avista'
      ? totalFinal
      : Math.min(
          totalFinal,
          Math.max(0, parseFloat((entradaInput || '0').replace(',', '.')) || 0)
        );
  const restante = Math.round((totalFinal - entrada) * 100) / 100;
  const installments =
    payMode === 'parcelado'
      ? buildInstallments(restante, installmentCount, firstDue, installmentMethod)
      : [];
  const planError =
    payMode === 'parcelado' && restante <= 0
      ? 'A entrada cobre o valor total. Use "À vista" ou diminua a entrada.'
      : payMode === 'parcelado' && !firstDue
        ? 'Informe o vencimento da 1ª parcela.'
        : '';

  const handleConfirm = () => {
    if (planError) return;
    onConfirm(os.id, {
      desconto: Number(computedDiscount.toFixed(2)),
      garantiaDias,
      pagamento: {
        entrada: Number(entrada.toFixed(2)),
        formaEntrada: paymentMethod,
        parcelas: installments,
      },
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-4">
      <div className="bg-surface border border-slate-200 rounded-xl shadow-xl w-full max-w-lg max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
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

        <div className="overflow-y-auto p-6 space-y-5">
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
            {computedDiscount > 0 && (
              <div className="flex justify-between text-red-600">
                <span>
                  Desconto aplicado
                  {discountMode === 'percent' && parsedInput > 0
                    ? ` (${Math.min(100, parsedInput)}%)`
                    : ''}
                </span>
                <span className="font-mono tabular-nums">
                  - {formatBRL(computedDiscount)}
                </span>
              </div>
            )}
            <div className="border-t border-slate-200 pt-2 flex justify-between items-center font-semibold text-slate-900">
              <span>Total a Receber</span>
              <span className="text-lg font-mono text-emerald-700 tabular-nums">
                {formatBRL(totalFinal)}
              </span>
            </div>
          </div>

          {/* Real profit of this OS (internal, never shown on the receipt) */}
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg border border-slate-200 px-2 py-2.5">
              <div className="text-[11px] text-slate-500">Custo das peças</div>
              <div className="text-sm font-mono font-semibold text-slate-900 tabular-nums">
                {formatBRL(margin.custoPecas)}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 px-2 py-2.5">
              <div className="text-[11px] text-slate-500">Lucro da OS</div>
              <div
                className={`text-sm font-mono font-semibold tabular-nums ${
                  margin.lucro >= 0 ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {formatBRL(margin.lucro)}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 px-2 py-2.5">
              <div className="text-[11px] text-slate-500">Margem</div>
              <div
                className={`text-sm font-mono font-semibold tabular-nums ${
                  margin.margem >= 30
                    ? 'text-emerald-700'
                    : margin.margem >= 15
                      ? 'text-amber-700'
                      : 'text-red-700'
                }`}
              >
                {formatPercentBR(margin.margem)}
              </div>
            </div>
          </div>

          {/* Discount & Warranty controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Desconto (opcional)
              </label>
              <div className="flex items-center gap-1.5">
                <div className="flex p-0.5 bg-slate-100 border border-slate-200 rounded-lg shrink-0">
                  <button
                    type="button"
                    onClick={() => setDiscountMode('valor')}
                    className={`px-2 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                      discountMode === 'valor'
                        ? 'bg-surface text-slate-900 shadow-sm'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    R$
                  </button>
                  <button
                    type="button"
                    onClick={() => setDiscountMode('percent')}
                    className={`px-2 py-1.5 text-xs font-semibold rounded-md transition-colors inline-flex items-center ${
                      discountMode === 'percent'
                        ? 'bg-surface text-slate-900 shadow-sm'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                    aria-label="Desconto em porcentagem"
                  >
                    <Percent className="w-3.5 h-3.5" />
                  </button>
                </div>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max={discountMode === 'percent' ? 100 : subtotal}
                  value={discountInput}
                  onChange={(e) => setDiscountInput(e.target.value)}
                  placeholder="0,00"
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                Prazo de Garantia
              </label>
              <select
                value={garantiaDias}
                onChange={(e) => setGarantiaDias(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm bg-surface border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                {WARRANTY_OPTIONS.map((opt) => (
                  <option key={opt.days} value={opt.days}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Payment mode */}
          <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'avista', label: 'À vista' },
                { id: 'parcelado', label: 'Entrada + parcelas' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPayMode(opt.id)}
                className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                  payMode === opt.id
                    ? 'bg-surface text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {payMode === 'parcelado' && (
            <div>
              <label
                htmlFor="close-os-entrada"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Entrada recebida hoje (R$)
              </label>
              <input
                id="close-os-entrada"
                type="number"
                step="0.01"
                min="0"
                max={totalFinal}
                value={entradaInput}
                onChange={(e) => setEntradaInput(e.target.value)}
                placeholder="0,00 (sem entrada)"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
          )}

          {/* Payment method selector (whole amount, or the down payment) */}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-2">
              {payMode === 'avista' ? 'Forma de Pagamento' : 'Forma de pagamento da entrada'}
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
                        : 'bg-surface border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <CreditCard className="w-4 h-4 shrink-0" />
                    <span className="truncate">{method}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Installments */}
          {payMode === 'parcelado' && (
            <div className="rounded-xl border border-slate-200 p-4 space-y-3">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-xs font-semibold text-slate-900">
                  Restante a receber
                </span>
                <span className="font-mono font-semibold text-sm text-slate-900 tabular-nums">
                  {formatBRL(Math.max(0, restante))}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label
                    htmlFor="close-os-parcelas"
                    className="block text-[11px] font-medium text-slate-600 mb-1"
                  >
                    Parcelas
                  </label>
                  <select
                    id="close-os-parcelas"
                    value={installmentCount}
                    onChange={(e) => setInstallmentCount(Number(e.target.value))}
                    className="w-full px-2.5 py-2 text-sm bg-surface border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                  >
                    {Array.from({ length: MAX_INSTALLMENTS }, (_, i) => i + 1).map(
                      (n) => (
                        <option key={n} value={n}>
                          {n}x
                        </option>
                      )
                    )}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="close-os-vencimento"
                    className="block text-[11px] font-medium text-slate-600 mb-1"
                  >
                    1º vencimento
                  </label>
                  <input
                    id="close-os-vencimento"
                    type="date"
                    value={firstDue}
                    min={getTodayISO()}
                    onChange={(e) => setFirstDue(e.target.value)}
                    className="w-full px-2.5 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label
                    htmlFor="close-os-forma-parcela"
                    className="block text-[11px] font-medium text-slate-600 mb-1"
                  >
                    Pagas via
                  </label>
                  <select
                    id="close-os-forma-parcela"
                    value={installmentMethod}
                    onChange={(e) =>
                      setInstallmentMethod(e.target.value as FinanceMethod)
                    }
                    className="w-full px-2.5 py-2 text-sm bg-surface border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                  >
                    {INSTALLMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {planError ? (
                <p className="flex items-center gap-1.5 text-xs text-red-700">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  {planError}
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 text-xs">
                  {installments.map((p) => (
                    <li
                      key={p.numero}
                      className="flex justify-between py-1.5 text-slate-600"
                    >
                      <span>
                        Parcela {p.numero}/{installments.length} · vence{' '}
                        <span className="font-mono tabular-nums">
                          {formatDateBR(p.vencimento)}
                        </span>
                      </span>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {formatBRL(p.valor)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Integration preview note */}
          <div className="rounded-lg bg-blue-50/70 border border-blue-200/80 p-3.5 text-xs text-blue-900 space-y-1">
            <p className="font-semibold">Ações automáticas ao confirmar:</p>
            {entrada > 0 && (
              <p>
                • Lançar{' '}
                {payMode === 'parcelado' ? 'a entrada de ' : 'entrada de '}
                <strong className="font-mono tabular-nums">
                  {formatBRL(entrada)}
                </strong>{' '}
                como recebida no Financeiro ({paymentMethod}).
              </p>
            )}
            {installments.length > 0 && (
              <p>
                • Agendar{' '}
                <strong>
                  {installments.length} parcela(s)
                </strong>{' '}
                somando{' '}
                <strong className="font-mono tabular-nums">
                  {formatBRL(restante)}
                </strong>{' '}
                em Contas a Receber.
              </p>
            )}
            {os.pecas.length > 0 && (
              <p>
                • Baixar{' '}
                <strong>
                  {os.pecas.reduce((acc, p) => acc + p.quantidade, 0)} unidade(s)
                </strong>{' '}
                de itens do Controle de Estoque.
              </p>
            )}
            {garantiaDias > 0 && (
              <p>
                • Registrar garantia de <strong>{garantiaDias} dias</strong> no
                recibo impresso.
              </p>
            )}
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
              type="button"
              onClick={handleConfirm}
              disabled={Boolean(planError)}
              className="px-5 py-2 text-sm font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              Confirmar Fechamento
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Workshop header + client and vehicle details, shared by the printed documents. */
function DocumentHeading({
  os,
  client,
  workshop,
  title,
}: {
  os: ServiceOrder;
  client?: Client;
  workshop: WorkshopProfile;
  title: string;
}) {
  const vehicle = client?.veiculos.find((v) => v.id === os.veiculoId);
  const osMechanics = getOSMechanics(os);
  return (
    <>
      {/* Header: the workshop's own details (Dados da Oficina) */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="flex items-center gap-3 min-w-0">
          {workshop.logo && (
            <img
              src={workshop.logo}
              alt={workshop.nome}
              className="w-16 h-16 object-contain shrink-0"
            />
          )}
          <div className="min-w-0">
            {workshop.nome && (
              <h1 className="text-lg font-bold font-display tracking-tight text-slate-900">
                {workshop.nome}
              </h1>
            )}
            <div className="text-xs text-slate-500 leading-relaxed mt-0.5">
              {workshop.endereco && <p>{workshop.endereco}</p>}
              {workshop.cnpj && <p>CNPJ: {workshop.cnpj}</p>}
              {workshop.telefone && <p>Tel./WhatsApp: {workshop.telefone}</p>}
              {workshop.email && <p className="break-all">{workshop.email}</p>}
            </div>
          </div>
        </div>

        <div className="sm:text-right">
          <div className="text-xs text-slate-500">
            {title}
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
            {os.kmEntrada !== undefined
              ? `${formatNumberBR(os.kmEntrada)} km`
              : vehicle
                ? `${formatNumberBR(vehicle.kmAtual)} km`
                : '—'}
          </p>
          <p className="text-xs text-slate-600 mt-0.5">
            {osMechanics.length > 1
              ? `Mecânicos: ${osMechanics.join(', ')}`
              : `Mecânico: ${os.mecanico}`}
            {os.nivelCombustivel
              ? ` · Combustível: ${os.nivelCombustivel}`
              : ''}
          </p>
        </div>
      </div>
    </>
  );
}

/** "Termo de entrada": what the customer signs when leaving the vehicle. */
function EntryTermBody({
  os,
  client,
  workshop,
}: {
  os: ServiceOrder;
  client?: Client;
  workshop: WorkshopProfile;
}) {
  const entryPhotos = (os.fotos ?? []).filter((f) => f.tipo === 'entrada');
  const showPhotos = isDesktopApp() && entryPhotos.length > 0;
  const workshopName = workshop.nome?.trim();
  return (
    <>
      <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 text-xs space-y-2">
        <div className="flex flex-wrap gap-x-6 gap-y-1 text-slate-600">
          <span>
            Entrada:{' '}
            <strong className="font-mono text-slate-900 tabular-nums">
              {formatDateBR(os.dataAbertura)}
            </strong>
          </span>
          <span>
            KM:{' '}
            <strong className="font-mono text-slate-900 tabular-nums">
              {os.kmEntrada !== undefined ? `${formatNumberBR(os.kmEntrada)} km` : '—'}
            </strong>
          </span>
          <span>
            Combustível:{' '}
            <strong className="text-slate-900">{os.nivelCombustivel ?? '—'}</strong>
          </span>
          {os.dataPrevisaoEntrega && (
            <span>
              Previsão de entrega:{' '}
              <strong className="font-mono text-slate-900 tabular-nums">
                {formatDateBR(os.dataPrevisaoEntrega)}
              </strong>
            </span>
          )}
        </div>
        <div className="pt-1.5 border-t border-slate-200/80 text-slate-700">
          <span className="font-semibold text-slate-900">Relato do cliente: </span>
          {os.descricaoProblema}
        </div>
        <div className="pt-1.5 border-t border-slate-200/80 text-slate-700">
          <span className="font-semibold text-slate-900">
            Vistoria (lataria, pertences, observações):{' '}
          </span>
          {os.observacoesEntrada || 'Nenhuma observação registrada.'}
        </div>
      </div>

      {showPhotos ? (
        <PrintPhotoGrid fotos={entryPhotos} title="Fotos da vistoria de entrada" />
      ) : (
        <p className="text-xs text-slate-500">Nenhuma foto registrada na entrada.</p>
      )}

      <p className="text-xs text-slate-700 leading-relaxed text-justify">
        Declaro que entreguei o veículo acima à oficina{workshopName ? ` ${workshopName}` : ''} nas condições descritas
        neste termo{showPhotos ? ' e registradas nas fotos' : ''}, e autorizo a avaliação
        e a elaboração do orçamento. Serviços e peças só serão executados após a minha
        aprovação. Objetos de valor não listados na vistoria são de responsabilidade do
        proprietário.
      </p>

      <div className="pt-10 grid grid-cols-2 gap-8 text-center text-xs text-slate-500 break-inside-avoid">
        <div className="border-t border-slate-300 pt-2">
          Assinatura do Cliente ({client?.nome ?? 'Cliente'})
        </div>
        <div className="border-t border-slate-300 pt-2">
          Recebido por{workshopName ? ` (${workshopName})` : ' (oficina)'}
        </div>
      </div>
      <p className="text-xs text-slate-500 text-right">
        Data: ____/____/________ &nbsp; Hora: ____:____
      </p>
    </>
  );
}

/* -------------------------------------------------------------------------- */
/*                            OS RECEIPT / PRINT MODAL                        */
/* -------------------------------------------------------------------------- */

interface ReceiptModalProps {
  os: ServiceOrder;
  client?: Client;
  workshop: WorkshopProfile;
  onClose: () => void;
  onCopiedWhatsApp?: (osNumber: string) => void;
  /** Opens "Dados da Oficina" when the receipt header is still empty. */
  onEditWorkshop?: () => void;
  /** Which document opens first. */
  initialDocument?: ReceiptDocument;
}

export type ReceiptDocument = 'recibo' | 'entrada';

export function ReceiptModal({
  os,
  client,
  workshop,
  onClose,
  onCopiedWhatsApp,
  onEditWorkshop,
  initialDocument = 'recibo',
}: ReceiptModalProps) {
  const [copied, setCopied] = useState(false);
  const [doc, setDoc] = useState<ReceiptDocument>(initialDocument);
  const hasPhotos = isDesktopApp() && (os.fotos?.length ?? 0) > 0;
  const [includePhotos, setIncludePhotos] = useState(false);
  const { totalServicos, totalPecas, desconto, totalGeral } =
    calculateOSBreakdown(os);

  const handleCopyWhatsApp = async () => {
    const message = buildWhatsAppOSMessage(os, client, workshop);
    await copyTextToClipboard(message);
    setCopied(true);
    onCopiedWhatsApp?.(os.numero);
    window.setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-4 print-only-container">
      <div className="theme-original bg-surface border border-slate-200 rounded-xl shadow-xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden print-only-container">
        {/* Modal toolbar (hidden on print) */}
        <div className="no-print px-6 py-3.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-0.5 bg-slate-200/70 rounded-lg text-xs font-medium">
            {(
              [
                ['recibo', os.status === 'Fechada' ? 'Recibo' : os.status === 'Orçamento' ? 'Orçamento' : 'Ordem de Serviço'],
                ['entrada', 'Termo de entrada'],
              ] as Array<[ReceiptDocument, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setDoc(id)}
                className={`px-3 py-1.5 rounded-md transition-colors whitespace-nowrap ${
                  doc === id
                    ? 'bg-surface text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            {doc === 'recibo' && hasPhotos && (
              <label className="flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer select-none whitespace-nowrap mr-1">
                <input
                  type="checkbox"
                  checked={includePhotos}
                  onChange={(e) => setIncludePhotos(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Incluir fotos
              </label>
            )}
            <button
              type="button"
              onClick={handleCopyWhatsApp}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                copied
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                  : 'bg-surface text-slate-700 border-slate-300 hover:bg-slate-100'
              }`}
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  Copiado!
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copiar p/ WhatsApp
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-1.5 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              Imprimir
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
          {!workshop.nome && (
            <div className="no-print flex items-center justify-between gap-3 p-3 rounded-lg border border-dashed border-amber-300 bg-amber-50 text-xs text-slate-700">
              <span>
                O recibo está sem os dados da oficina. Preencha nome, endereço e
                contato para aparecerem aqui.
              </span>
              {onEditWorkshop && (
                <button
                  type="button"
                  onClick={onEditWorkshop}
                  className="px-2.5 py-1.5 font-semibold text-amber-700 bg-surface border border-amber-300 rounded-md hover:bg-amber-100 whitespace-nowrap shrink-0"
                >
                  Preencher dados
                </button>
              )}
            </div>
          )}

          <DocumentHeading
            os={os}
            client={client}
            workshop={workshop}
            title={
              doc === 'entrada'
                ? 'TERMO DE ENTRADA DO VEÍCULO'
                : os.status === 'Fechada'
                  ? 'RECIBO DE SERVIÇOS'
                  : os.status === 'Orçamento'
                    ? 'ORÇAMENTO PARA APROVAÇÃO'
                    : 'ORDEM DE SERVIÇO'
            }
          />

          {doc === 'entrada' ? (
            <EntryTermBody os={os} client={client} workshop={workshop} />
          ) : (
            <>
            {/* Dates, Checklist & Problem */}
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 text-xs space-y-2">
              <div className="flex flex-wrap gap-x-6 gap-y-1 text-slate-600">
                <span>
                  Abertura:{' '}
                  <strong className="font-mono text-slate-900 tabular-nums">
                    {formatDateBR(os.dataAbertura)}
                  </strong>
                </span>
                {os.dataPrevisaoEntrega && os.status !== 'Fechada' && (
                  <span>
                    Previsão de Entrega:{' '}
                    <strong className="font-mono text-slate-900 tabular-nums">
                      {formatDateBR(os.dataPrevisaoEntrega)}
                    </strong>
                  </span>
                )}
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
                      {describePayment(os)}
                    </strong>
                  </span>
                )}
              </div>
              {os.pagamento && os.pagamento.parcelas.length > 0 && (
                <div className="pt-1.5 border-t border-slate-200/80 text-slate-700">
                  <span className="font-semibold text-slate-900">Parcelas: </span>
                  {os.pagamento.parcelas.map((p, i) => (
                    <span key={p.numero} className="font-mono tabular-nums">
                      {i > 0 && ' · '}
                      {p.numero}/{os.pagamento!.parcelas.length} {formatBRL(p.valor)} em{' '}
                      {formatDateBR(p.vencimento)}
                    </span>
                  ))}
                </div>
              )}
              <div className="pt-1.5 border-t border-slate-200/80 text-slate-700">
                <span className="font-semibold text-slate-900">
                  Relato / Diagnóstico:{' '}
                </span>
                {os.descricaoProblema}
              </div>
              {os.observacoesEntrada && (
                <div className="pt-1.5 border-t border-slate-200/80 text-slate-700">
                  <span className="font-semibold text-slate-900">
                    Vistoria de Entrada:{' '}
                  </span>
                  {os.observacoesEntrada}
                </div>
              )}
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
                    <th className="py-2 text-left font-medium">Mecânico</th>
                    <th className="py-2 text-right font-medium">Valor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {os.servicos.map((s) => (
                    <tr key={s.id}>
                      <td className="py-2 text-slate-800">{s.descricao}</td>
                      <td className="py-2 text-xs text-slate-600 whitespace-nowrap pr-3">
                        {getServiceMechanic(s, os.mecanico)}
                      </td>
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
                      <th className="py-2 text-left font-medium">Item</th>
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

            {/* Totals & Warranty */}
            <div className="border-t border-slate-200 pt-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="flex-1">
                {os.garantiaDias && os.garantiaDias > 0 ? (
                  <div className="inline-flex items-start gap-2 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-700">
                    <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold text-slate-900">
                        Garantia de {os.garantiaDias} dias
                      </span>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Válida para os serviços executados e peças aplicadas nesta OS.
                      </p>
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="w-full sm:w-64 space-y-1.5 text-sm shrink-0">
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
                {desconto > 0 && (
                  <div className="flex justify-between text-red-600">
                    <span>Desconto</span>
                    <span className="font-mono tabular-nums">
                      - {formatBRL(desconto)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between items-center border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
                  <span>Total Geral</span>
                  <span className="font-mono tabular-nums text-blue-700">
                    {formatBRL(totalGeral)}
                  </span>
                </div>
              </div>
            </div>

            {includePhotos && hasPhotos && (
              <PrintPhotoGrid fotos={os.fotos!} title="Registro fotográfico" />
            )}

            {/* Signature Footer */}
            <div className="pt-8 grid grid-cols-2 gap-8 text-center text-xs text-slate-500">
              <div className="border-t border-slate-300 pt-2">
                Assinatura do Responsável Técnico
              </div>
              <div className="border-t border-slate-300 pt-2">
                Assinatura do Cliente ({client?.nome.split(' ')[0] ?? 'Cliente'})
              </div>
            </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
