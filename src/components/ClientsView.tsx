import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BellRing,
  Car,
  ChevronRight,
  Edit3,
  FileText,
  Phone,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { Client, ServiceOrder, Vehicle } from '../types';
import {
  calculateOSBreakdown,
  formatBRL,
  formatDateBR,
  formatNumberBR,
  getVehicleMaintenanceAlert,
  normalizePlate,
} from '../utils/format';
import { OSStatusBadge } from './StatusBadge';
import { ConfirmDialog } from './ConfirmDialog';

interface ClientsViewProps {
  clients: Client[];
  serviceOrders: ServiceOrder[];
  onAddClient: (client: Omit<Client, 'id'>) => void;
  onUpdateClient: (
    clientId: string,
    updated: Pick<Client, 'nome' | 'telefone' | 'documento' | 'email'>
  ) => void;
  onAddVehicle: (clientId: string, vehicle: Omit<Vehicle, 'id'>) => void;
  onUpdateVehicle: (
    clientId: string,
    vehicleId: string,
    updated: Omit<Vehicle, 'id'>
  ) => void;
  onDeleteVehicle: (clientId: string, vehicleId: string) => void;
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
  onUpdateVehicle,
  onDeleteVehicle,
  onOpenReceipt,
  externalNewModalOpen,
  onCloseExternalNewModal,
}: ClientsViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [maintenanceFilter, setMaintenanceFilter] = useState<'todos' | 'revisao'>(
    'todos'
  );
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [addingVehicleForId, setAddingVehicleForId] = useState<string | null>(
    null
  );
  const [editingVehicle, setEditingVehicle] = useState<{
    clientId: string;
    clientName: string;
    vehicle: Vehicle;
  } | null>(null);
  const [deletingVehicle, setDeletingVehicle] = useState<{
    clientId: string;
    vehicle: Vehicle;
  } | null>(null);

  const selectedClient = useMemo(
    () => clients.find((c) => c.id === selectedClientId) ?? null,
    [clients, selectedClientId]
  );

  const clientsNeedingReviewCount = useMemo(
    () =>
      clients.filter((c) =>
        c.veiculos.some((v) => {
          const alert = getVehicleMaintenanceAlert(v);
          return alert === 'vencida' || alert === 'proxima';
        })
      ).length,
    [clients]
  );

  const filteredClients = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return clients.filter((c) => {
      if (maintenanceFilter === 'revisao') {
        const hasAlert = c.veiculos.some((v) => {
          const alert = getVehicleMaintenanceAlert(v);
          return alert === 'vencida' || alert === 'proxima';
        });
        if (!hasAlert) return false;
      }
      if (!q) return true;
      return (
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
    });
  }, [clients, searchTerm, maintenanceFilter]);

  const getClientOrders = (clientId: string) =>
    serviceOrders.filter((os) => os.clienteId === clientId);

  return (
    <div className="space-y-5">
      {/* Search + Maintenance Reminder Filter Bar */}
      <div className="bg-surface border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar cliente por nome, CPF/CNPJ, modelo ou placa..."
            className="w-full pl-10 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-surface focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setMaintenanceFilter('todos')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                maintenanceFilter === 'todos'
                  ? 'bg-surface text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Todos{' '}
              <span className="ml-1 font-mono tabular-nums text-[11px] text-slate-400">
                {clients.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setMaintenanceFilter('revisao')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                maintenanceFilter === 'revisao'
                  ? 'bg-surface text-amber-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BellRing className="w-3.5 h-3.5 text-amber-600" />
              Revisão Próxima
              <span className="font-mono tabular-nums text-[11px] text-amber-600">
                {clientsNeedingReviewCount}
              </span>
            </button>
          </div>

          <div className="text-xs text-slate-500 font-mono tabular-nums">
            {filteredClients.reduce((sum, c) => sum + c.veiculos.length, 0)}{' '}
            veículo(s)
          </div>
        </div>
      </div>

      {/* Clients Table */}
      <div className="bg-surface border border-slate-200 rounded-xl overflow-hidden">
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
                  <th className="py-3.5 px-4">Veículos & Revisão</th>
                  <th className="py-3.5 px-4 text-right">OS</th>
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
                        <div className="space-y-1.5">
                          {client.veiculos.map((v) => {
                            const alert = getVehicleMaintenanceAlert(v);
                            return (
                              <div
                                key={v.id}
                                className="text-xs text-slate-700 flex items-center flex-wrap gap-1.5"
                              >
                                <span className="font-medium text-slate-800">
                                  {v.marca} {v.modelo}
                                </span>
                                <span className="text-slate-400">
                                  ({v.ano})
                                </span>
                                <span
                                  aria-hidden="true"
                                  className="text-slate-300"
                                >
                                  ·
                                </span>
                                <span className="font-mono font-semibold text-blue-700">
                                  {v.placa}
                                </span>
                                {alert === 'vencida' && (
                                  <span className="text-[10px] font-semibold text-red-700 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded">
                                    Revisão vencida
                                  </span>
                                )}
                                {alert === 'proxima' && (
                                  <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                                    Revisão próxima
                                  </span>
                                )}
                              </div>
                            );
                          })}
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
                            className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-surface border border-slate-200 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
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
        <VehicleFormModal
          title="Adicionar Novo Veículo"
          subtitle={`Vincular ao cliente ${clients.find((c) => c.id === addingVehicleForId)?.nome ?? ''}`}
          submitLabel="Vincular Veículo"
          onClose={() => setAddingVehicleForId(null)}
          onSave={(vehicle) => {
            onAddVehicle(addingVehicleForId, vehicle);
            setAddingVehicleForId(null);
          }}
        />
      )}

      {/* Edit Vehicle Modal */}
      {editingVehicle && (
        <VehicleFormModal
          title="Editar Veículo e Revisão"
          subtitle={`${editingVehicle.clientName} · ${editingVehicle.vehicle.placa}`}
          submitLabel="Salvar Veículo"
          initialVehicle={editingVehicle.vehicle}
          onClose={() => setEditingVehicle(null)}
          onSave={(vehicleData) => {
            onUpdateVehicle(
              editingVehicle.clientId,
              editingVehicle.vehicle.id,
              vehicleData
            );
            setEditingVehicle(null);
          }}
        />
      )}

      {/* Delete Vehicle Confirm */}
      {deletingVehicle && (
        <ConfirmDialog
          title={`Remover ${deletingVehicle.vehicle.placa}?`}
          description={`Tem certeza que deseja desvincular o veículo ${deletingVehicle.vehicle.marca} ${deletingVehicle.vehicle.modelo} (${deletingVehicle.vehicle.placa}) deste cliente?`}
          confirmLabel="Remover Veículo"
          onCancel={() => setDeletingVehicle(null)}
          onConfirm={() => {
            onDeleteVehicle(
              deletingVehicle.clientId,
              deletingVehicle.vehicle.id
            );
            setDeletingVehicle(null);
          }}
        />
      )}

      {/* Client Detail Modal */}
      {selectedClient && (
        <ClientDetailModal
          client={selectedClient}
          orders={getClientOrders(selectedClient.id)}
          onClose={() => setSelectedClientId(null)}
          onEdit={() => setEditingClient(selectedClient)}
          onAddVehicle={() => setAddingVehicleForId(selectedClient.id)}
          onEditVehicle={(v) =>
            setEditingVehicle({
              clientId: selectedClient.id,
              clientName: selectedClient.nome,
              vehicle: v,
            })
          }
          onDeleteVehicle={(v) =>
            setDeletingVehicle({
              clientId: selectedClient.id,
              vehicle: v,
            })
          }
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
  onEditVehicle,
  onDeleteVehicle,
  onOpenReceipt,
}: {
  client: Client;
  orders: ServiceOrder[];
  onClose: () => void;
  onEdit: () => void;
  onAddVehicle: () => void;
  onEditVehicle: (v: Vehicle) => void;
  onDeleteVehicle: (v: Vehicle) => void;
  onOpenReceipt: (os: ServiceOrder) => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-4">
      <div className="bg-surface border border-slate-200 rounded-xl shadow-xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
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
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-surface border border-slate-200 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap"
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
              {client.veiculos.map((v) => {
                const alert = getVehicleMaintenanceAlert(v);
                return (
                  <div
                    key={v.id}
                    className={`border rounded-lg p-3.5 space-y-2.5 ${
                      alert === 'vencida'
                        ? 'border-red-200 bg-red-50/40'
                        : alert === 'proxima'
                          ? 'border-amber-200 bg-amber-50/40'
                          : 'border-slate-200 bg-slate-50/50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-surface border border-slate-200 text-blue-600 flex items-center justify-center shrink-0">
                          <Car className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 truncate">
                            {v.marca} {v.modelo}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                            Ano {v.ano} · {formatNumberBR(v.kmAtual)} km
                          </div>
                        </div>
                      </div>
                      <span className="font-mono text-xs font-semibold text-slate-800 bg-surface border border-slate-300 px-2 py-0.5 rounded shrink-0">
                        {v.placa}
                      </span>
                    </div>

                    {/* Next Maintenance Info */}
                    {(v.proximaRevisaoKm || v.proximaRevisaoData) && (
                      <div className="text-[11px] flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70">
                        <span className="text-slate-600 font-mono tabular-nums">
                          Próx. revisão:{' '}
                          {v.proximaRevisaoKm
                            ? `${formatNumberBR(v.proximaRevisaoKm)} km`
                            : ''}
                          {v.proximaRevisaoKm && v.proximaRevisaoData
                            ? ' · '
                            : ''}
                          {v.proximaRevisaoData
                            ? formatDateBR(v.proximaRevisaoData)
                            : ''}
                        </span>
                        {alert === 'vencida' && (
                          <span className="font-sans font-semibold text-red-700 shrink-0">
                            Vencida
                          </span>
                        )}
                        {alert === 'proxima' && (
                          <span className="font-sans font-semibold text-amber-700 shrink-0">
                            Próxima
                          </span>
                        )}
                      </div>
                    )}

                    {/* Vehicle Actions */}
                    <div className="flex items-center justify-end gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => onEditVehicle(v)}
                        className="px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-surface border border-slate-200 rounded-md hover:bg-slate-100 inline-flex items-center gap-1"
                      >
                        <Edit3 className="w-3 h-3" />
                        Editar / Revisão
                      </button>
                      {client.veiculos.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onDeleteVehicle(v)}
                          className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                          title="Remover veículo"
                          aria-label={`Remover ${v.placa}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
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
                          className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-surface border border-slate-200 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1"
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
  const [proximaRevisaoKm, setProximaRevisaoKm] = useState('');
  const [proximaRevisaoData, setProximaRevisaoData] = useState('');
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
    const parsedRevKm = parseInt(proximaRevisaoKm, 10);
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
          proximaRevisaoKm:
            !isNaN(parsedRevKm) && parsedRevKm > 0 ? parsedRevKm : undefined,
          proximaRevisaoData: proximaRevisaoData || undefined,
        },
      ],
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-4">
      <div className="bg-surface border border-slate-200 rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Novo Cliente e Veículo
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Cadastre os dados do cliente, seu veículo e lembrete de próxima revisão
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
                  placeholder="(85) 99999-0000"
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

          <div className="border-t border-slate-200 pt-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">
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

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Próx. Revisão (KM — opcional)
                </label>
                <input
                  type="number"
                  min="0"
                  value={proximaRevisaoKm}
                  onChange={(e) => setProximaRevisaoKm(e.target.value)}
                  placeholder="Ex.: 55000"
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-surface border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Próx. Revisão (Data — opcional)
                </label>
                <input
                  type="date"
                  value={proximaRevisaoData}
                  onChange={(e) => setProximaRevisaoData(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-surface border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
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
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-4">
      <div className="bg-surface border border-slate-200 rounded-xl shadow-xl w-full max-w-lg overflow-hidden">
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
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-surface border border-slate-300 rounded-lg hover:bg-slate-50"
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
/*                          ADD / EDIT VEHICLE MODAL                          */
/* -------------------------------------------------------------------------- */

function VehicleFormModal({
  title,
  subtitle,
  submitLabel,
  initialVehicle,
  onClose,
  onSave,
}: {
  title: string;
  subtitle: string;
  submitLabel: string;
  initialVehicle?: Vehicle;
  onClose: () => void;
  onSave: (vehicle: Omit<Vehicle, 'id'>) => void;
}) {
  const [marca, setMarca] = useState(initialVehicle?.marca ?? '');
  const [modelo, setModelo] = useState(initialVehicle?.modelo ?? '');
  const [ano, setAno] = useState(
    initialVehicle ? String(initialVehicle.ano) : '2023'
  );
  const [placa, setPlaca] = useState(initialVehicle?.placa ?? '');
  const [kmAtual, setKmAtual] = useState(
    initialVehicle ? String(initialVehicle.kmAtual) : ''
  );
  const [proximaRevisaoKm, setProximaRevisaoKm] = useState(
    initialVehicle?.proximaRevisaoKm
      ? String(initialVehicle.proximaRevisaoKm)
      : ''
  );
  const [proximaRevisaoData, setProximaRevisaoData] = useState(
    initialVehicle?.proximaRevisaoData ?? ''
  );
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!marca.trim() || !modelo.trim() || normalizePlate(placa).length < 7) {
      setError('Preencha Marca, Modelo e uma Placa Mercosul com 7 caracteres.');
      return;
    }
    const parsedYear = parseInt(ano, 10);
    const parsedKm = parseInt(kmAtual || '0', 10);
    const parsedRevKm = parseInt(proximaRevisaoKm, 10);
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
      proximaRevisaoKm:
        !isNaN(parsedRevKm) && parsedRevKm > 0 ? parsedRevKm : undefined,
      proximaRevisaoData: proximaRevisaoData || undefined,
    });
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-4">
      <div className="bg-surface border border-slate-200 rounded-xl shadow-xl w-full max-w-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">{title}</h2>
            <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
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

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2.5">
            <div className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
              <BellRing className="w-3.5 h-3.5 text-amber-600" />
              Lembrete de Próxima Revisão (opcional)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  KM da Próxima Revisão
                </label>
                <input
                  type="number"
                  min="0"
                  value={proximaRevisaoKm}
                  onChange={(e) => setProximaRevisaoKm(e.target.value)}
                  placeholder="Ex.: 60000"
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-surface border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Data Prevista
                </label>
                <input
                  type="date"
                  value={proximaRevisaoData}
                  onChange={(e) => setProximaRevisaoData(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-surface border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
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
