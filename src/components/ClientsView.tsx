import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Car,
  ChevronRight,
  Edit3,
  FileText,
  Phone,
  Plus,
  Search,
  Users,
  X,
} from 'lucide-react';
import { Client, ServiceOrder, Vehicle } from '../types';
import {
  calculateOSBreakdown,
  formatBRL,
  formatDateBR,
  formatNumberBR,
  normalizePlate,
} from '../utils/format';
import { OSStatusBadge } from './StatusBadge';

interface ClientsViewProps {
  clients: Client[];
  serviceOrders: ServiceOrder[];
  onAddClient: (client: Omit<Client, 'id'>) => void;
  onUpdateClient: (clientId: string, updated: Pick<Client, 'nome' | 'telefone' | 'documento' | 'email'>) => void;
  onAddVehicle: (clientId: string, vehicle: Omit<Vehicle, 'id'>) => void;
  onOpenReceipt: (os: ServiceOrder) => void;
  externalNewModalOpen: boolean;
  onCloseExternalNewModal: () => void;
}

export function ClientsView({
  clients,
  serviceOrders,
  onAddClient,
  onUpdateClient,
  onAddVehicle,
  onOpenReceipt,
  externalNewModalOpen,
  onCloseExternalNewModal,
}: ClientsViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [addingVehicleForId, setAddingVehicleForId] = useState<string | null>(
    null
  );

  const selectedClient = useMemo(
    () => clients.find((c) => c.id === selectedClientId) ?? null,
    [clients, selectedClientId]
  );

  const filteredClients = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.nome.toLowerCase().includes(q) ||
        c.documento.toLowerCase().includes(q) ||
        c.telefone.toLowerCase().includes(q) ||
        c.veiculos.some(
          (v) =>
            v.modelo.toLowerCase().includes(q) ||
            v.marca.toLowerCase().includes(q) ||
            v.placa.toLowerCase().includes(q)
        )
    );
  }, [clients, searchTerm]);

  const getClientOrders = (clientId: string) =>
    serviceOrders.filter((os) => os.clienteId === clientId);

  return (
    <div className="space-y-5">
      {/* Search Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar cliente por nome, CPF/CNPJ, modelo ou placa..."
            className="w-full pl-10 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
          />
        </div>
        <div className="text-xs text-slate-500 font-mono tabular-nums">
          {filteredClients.length} cliente(s) ·{' '}
          {filteredClients.reduce((sum, c) => sum + c.veiculos.length, 0)}{' '}
          veículo(s)
        </div>
      </div>

      {/* Clients Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filteredClients.length === 0 ? (
          <div className="p-12 text-center">
            <Users className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h3 className="text-sm font-semibold text-slate-900">
              Nenhum cliente encontrado
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Tente outro termo de busca ou cadastre um novo cliente.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3.5 px-6">Cliente</th>
                  <th className="py-3.5 px-4">Telefone / WhatsApp</th>
                  <th className="py-3.5 px-4">CPF / CNPJ</th>
                  <th className="py-3.5 px-4">Veículos Vinculados</th>
                  <th className="py-3.5 px-4 text-right">OS Realizadas</th>
                  <th className="py-3.5 px-6 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredClients.map((client) => {
                  const ordersCount = getClientOrders(client.id).length;
                  return (
                    <tr
                      key={client.id}
                      onClick={() => setSelectedClientId(client.id)}
                      className="hover:bg-slate-50/90 transition-colors cursor-pointer"
                    >
                      <td className="py-4 px-6">
                        <div className="font-medium text-slate-900">
                          {client.nome}
                        </div>
                        {client.email && (
                          <div className="text-xs text-slate-500 mt-0.5">
                            {client.email}
                          </div>
                        )}
                      </td>

                      <td className="py-4 px-4 whitespace-nowrap text-slate-700 font-mono text-xs tabular-nums">
                        {client.telefone}
                      </td>

                      <td className="py-4 px-4 whitespace-nowrap text-slate-600 font-mono text-xs tabular-nums">
                        {client.documento}
                      </td>

                      <td className="py-4 px-4">
                        <div className="space-y-1">
                          {client.veiculos.map((v) => (
                            <div
                              key={v.id}
                              className="text-xs text-slate-700 flex items-center gap-1.5"
                            >
                              <span className="font-medium text-slate-800">
                                {v.marca} {v.modelo}
                              </span>
                              <span className="text-slate-400">({v.ano})</span>
                              <span aria-hidden="true" className="text-slate-300">
                                ·
                              </span>
                              <span className="font-mono font-semibold text-blue-700">
                                {v.placa}
                              </span>
                            </div>
                          ))}
                        </div>
                      </td>

                      <td className="py-4 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {ordersCount}
                      </td>

                      <td
                        className="py-4 px-6 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingClient(client)}
                            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Editar cliente"
                            aria-label={`Editar ${client.nome}`}
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedClientId(client.id)}
                            className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                          >
                            Histórico
                            <ChevronRight className="w-3.5 h-3.5" />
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

      {/* New Client Modal */}
      {externalNewModalOpen && (
        <NewClientModal
          onClose={onCloseExternalNewModal}
          onSave={(newClient) => {
            onAddClient(newClient);
            onCloseExternalNewModal();
          }}
        />
      )}

      {/* Edit Client Modal */}
      {editingClient && (
        <EditClientModal
          client={editingClient}
          onClose={() => setEditingClient(null)}
          onSave={(updated) => {
            onUpdateClient(editingClient.id, updated);
            setEditingClient(null);
          }}
        />
      )}

      {/* Add Vehicle to Existing Client Modal */}
      {addingVehicleForId && (
        <AddVehicleModal
          clientName={
            clients.find((c) => c.id === addingVehicleForId)?.nome ?? ''
          }
          onClose={() => setAddingVehicleForId(null)}
          onSave={(vehicle) => {
            onAddVehicle(addingVehicleForId, vehicle);
            setAddingVehicleForId(null);
          }}
        />
      )}

      {/* Client Detail Drawer/Modal */}
      {selectedClient && (
        <ClientDetailModal
          client={selectedClient}
          orders={getClientOrders(selectedClient.id)}
          onClose={() => setSelectedClientId(null)}
          onEdit={() => setEditingClient(selectedClient)}
          onAddVehicle={() => setAddingVehicleForId(selectedClient.id)}
          onOpenReceipt={onOpenReceipt}
        />
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                             CLIENT DETAIL MODAL                            */
/* -------------------------------------------------------------------------- */

function ClientDetailModal({
  client,
  orders,
  onClose,
  onEdit,
  onAddVehicle,
  onOpenReceipt,
}: {
  client: Client;
  orders: ServiceOrder[];
  onClose: () => void;
  onEdit: () => void;
  onAddVehicle: () => void;
  onOpenReceipt: (os: ServiceOrder) => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-4">
      <div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {client.nome}
            </h2>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 mt-1">
              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                <Phone className="w-3.5 h-3.5" />
                {client.telefone}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                CPF/CNPJ: {client.documento}
              </span>
              {client.email && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{client.email}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onEdit}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Editar Cliente
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
              aria-label="Fechar detalhes"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto p-6 space-y-6">
          {/* Vehicles Section */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-slate-900">
                Veículos Vinculados ({client.veiculos.length})
              </h3>
              <button
                type="button"
                onClick={onAddVehicle}
                className="px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Adicionar Veículo
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {client.veiculos.map((v) => (
                <div
                  key={v.id}
                  className="border border-slate-200 rounded-lg p-3.5 flex items-start justify-between gap-3 bg-slate-50/50"
                >
                  <div className="flex items-start gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 text-blue-600 flex items-center justify-center shrink-0">
                      <Car className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-slate-900">
                        {v.marca} {v.modelo}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                        Ano {v.ano} · {formatNumberBR(v.kmAtual)} km
                      </div>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-semibold text-slate-800 bg-white border border-slate-300 px-2 py-0.5 rounded shrink-0">
                    {v.placa}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* OS History Section */}
          <div className="border-t border-slate-200 pt-5">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">
              Histórico de Ordens de Serviço ({orders.length})
            </h3>
            {orders.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center bg-slate-50 rounded-lg border border-slate-200">
                Nenhuma Ordem de Serviço registrada para este cliente ainda.
              </p>
            ) : (
              <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
                {orders.map((os) => {
                  const vehicle = client.veiculos.find(
                    (v) => v.id === os.veiculoId
                  );
                  const { totalGeral } = calculateOSBreakdown(os);
                  return (
                    <div
                      key={os.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2.5">
                          <span className="font-mono font-semibold text-sm text-slate-900 tabular-nums">
                            {os.numero}
                          </span>
                          <OSStatusBadge status={os.status} />
                          <span className="text-xs text-slate-400 font-mono tabular-nums">
                            {formatDateBR(os.dataAbertura)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">
                          {vehicle
                            ? `${vehicle.marca} ${vehicle.modelo} (${vehicle.placa})`
                            : 'Veículo'}{' '}
                          — {os.descricaoProblema}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                          {formatBRL(totalGeral)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onOpenReceipt(os)}
                          className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          Recibo
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                              NEW CLIENT MODAL                              */
/* -------------------------------------------------------------------------- */

function NewClientModal({
  onClose,
  onSave,
}: {
  onClose: () => void;
  onSave: (client: Omit<Client, 'id'>) => void;
}) {
  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [documento, setDocumento] = useState('');
  const [email, setEmail] = useState('');

  const [marca, setMarca] = useState('');
  const [modelo, setModelo] = useState('');
  const [ano, setAno] = useState('2022');
  const [placa, setPlaca] = useState('');
  const [kmAtual, setKmAtual] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome.trim() || !telefone.trim() || !documento.trim()) {
      setError('Preencha Nome, Telefone/WhatsApp e CPF/CNPJ do cliente.');
      return;
    }
    if (!marca.trim() || !modelo.trim() || normalizePlate(placa).length < 7) {
      setError(
        'Preencha Marca, Modelo e uma Placa Mercosul válida (7 caracteres).'
      );
      return;
    }
    const parsedYear = parseInt(ano, 10);
    const parsedKm = parseInt(kmAtual || '0', 10);
    if (isNaN(parsedYear) || parsedYear < 1960 || parsedYear > 2027) {
      setError('Informe um ano válido para o veículo.');
      return;
    }

    onSave({
      nome: nome.trim(),
      telefone: telefone.trim(),
      documento: documento.trim(),
      email: email.trim() || undefined,
      veiculos: [
        {
          id: `vei-${Date.now()}`,
          marca: marca.trim(),
          modelo: modelo.trim(),
          ano: parsedYear,
          placa: normalizePlate(placa),
          kmAtual: isNaN(parsedKm) || parsedKm < 0 ? 0 : parsedKm,
        },
      ],
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-4">
      <div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Novo Cliente e Veículo
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Cadastre os dados do cliente e já vincule seu primeiro veículo
            </p>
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

        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-6">
          {error && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <h3 className="text-sm font-semibold text-slate-900 mb-3">
              Dados do Cliente
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nome Completo / Razão Social *
                </label>
                <input
                  type="text"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Ex.: Lucas Gabriel Ferreira"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Telefone / WhatsApp *
                </label>
                <input
                  type="text"
                  value={telefone}
                  onChange={(e) => setTelefone(e.target.value)}
                  placeholder="(11) 99999-0000"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  CPF / CNPJ *
                </label>
                <input
                  type="text"
                  value={documento}
                  onChange={(e) => setDocumento(e.target.value)}
                  placeholder="000.000.000-00"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  E-mail (opcional)
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="cliente@email.com"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-5">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">
              Veículo Principal
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Marca *
                </label>
                <input
                  type="text"
                  value={marca}
                  onChange={(e) => setMarca(e.target.value)}
                  placeholder="Ex.: Honda"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Modelo *
                </label>
                <input
                  type="text"
                  value={modelo}
                  onChange={(e) => setModelo(e.target.value)}
                  placeholder="Ex.: HR-V EXL 1.8"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Ano *
                </label>
                <input
                  type="number"
                  value={ano}
                  onChange={(e) => setAno(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Placa (Mercosul) *
                </label>
                <input
                  type="text"
                  value={placa}
                  onChange={(e) => setPlaca(normalizePlate(e.target.value))}
                  placeholder="ABC1D23"
                  maxLength={7}
                  className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  KM Atual
                </label>
                <input
                  type="number"
                  min="0"
                  value={kmAtual}
                  onChange={(e) => setKmAtual(e.target.value)}
                  placeholder="45000"
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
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
              Salvar Cliente
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                              EDIT CLIENT MODAL                             */
/* -------------------------------------------------------------------------- */

function EditClientModal({
  client,
  onClose,
  onSave,
}: {
  client: Client;
  onClose: () => void;
  onSave: (
    updated: Pick<Client, 'nome' | 'telefone' | 'documento' | 'email'>
  ) => void;
}) {
  const [nome, setNome] = useState(client.nome);
  const [telefone, setTelefone] = useState(client.telefone);
  const [documento, setDocumento] = useState(client.documento);
  const [email, setEmail] = useState(client.email ?? '');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome.trim() || !telefone.trim() || !documento.trim()) {
      setError('Nome, telefone e CPF/CNPJ são obrigatórios.');
      return;
    }
    onSave({
      nome: nome.trim(),
      telefone: telefone.trim(),
      documento: documento.trim(),
      email: email.trim() || undefined,
    });
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-4">
      <div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            Editar Dados do Cliente
          </h2>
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
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Nome Completo / Razão Social *
            </label>
            <input
              type="text"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Telefone / WhatsApp *
              </label>
              <input
                type="text"
                value={telefone}
                onChange={(e) => setTelefone(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                CPF / CNPJ *
              </label>
              <input
                type="text"
                value={documento}
                onChange={(e) => setDocumento(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              E-mail
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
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
              Salvar Alterações
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                              ADD VEHICLE MODAL                             */
/* -------------------------------------------------------------------------- */

function AddVehicleModal({
  clientName,
  onClose,
  onSave,
}: {
  clientName: string;
  onClose: () => void;
  onSave: (vehicle: Omit<Vehicle, 'id'>) => void;
}) {
  const [marca, setMarca] = useState('');
  const [modelo, setModelo] = useState('');
  const [ano, setAno] = useState('2023');
  const [placa, setPlaca] = useState('');
  const [kmAtual, setKmAtual] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!marca.trim() || !modelo.trim() || normalizePlate(placa).length < 7) {
      setError('Preencha Marca, Modelo e uma Placa Mercosul com 7 caracteres.');
      return;
    }
    const parsedYear = parseInt(ano, 10);
    const parsedKm = parseInt(kmAtual || '0', 10);
    if (isNaN(parsedYear) || parsedYear < 1960 || parsedYear > 2027) {
      setError('Informe um ano válido.');
      return;
    }
    onSave({
      marca: marca.trim(),
      modelo: modelo.trim(),
      ano: parsedYear,
      placa: normalizePlate(placa),
      kmAtual: isNaN(parsedKm) || parsedKm < 0 ? 0 : parsedKm,
    });
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-4">
      <div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Adicionar Novo Veículo
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Vincular ao cliente {clientName}
            </p>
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
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Marca *
              </label>
              <input
                type="text"
                value={marca}
                onChange={(e) => setMarca(e.target.value)}
                placeholder="Ex.: Volkswagen"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Modelo *
              </label>
              <input
                type="text"
                value={modelo}
                onChange={(e) => setModelo(e.target.value)}
                placeholder="Ex.: T-Cross 200 TSI"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Ano *
              </label>
              <input
                type="number"
                value={ano}
                onChange={(e) => setAno(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Placa *
              </label>
              <input
                type="text"
                value={placa}
                onChange={(e) => setPlaca(normalizePlate(e.target.value))}
                placeholder="RJK2F89"
                maxLength={7}
                className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                KM Atual
              </label>
              <input
                type="number"
                min="0"
                value={kmAtual}
                onChange={(e) => setKmAtual(e.target.value)}
                placeholder="22000"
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
              Vincular Veículo
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
