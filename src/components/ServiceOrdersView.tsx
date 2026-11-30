import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  FileText,
  Plus,
  Search,
} from 'lucide-react';
import { Client, OSStatus, ServiceOrder } from '../types';
import {
  calculateOSBreakdown,
  formatBRL,
  formatDateBR,
} from '../utils/format';
import { OSStatusBadge } from './StatusBadge';

interface ServiceOrdersViewProps {
  serviceOrders: ServiceOrder[];
  clients: Client[];
  onOpenNewOS: () => void;
  onChangeStatus: (osId: string, newStatus: Exclude<OSStatus, 'Fechada'>) => void;
  onRequestCloseOS: (os: ServiceOrder) => void;
  onOpenReceipt: (os: ServiceOrder) => void;
}

const STATUS_FILTERS: Array<'Todas' | OSStatus> = [
  'Todas',
  'Aberta',
  'Em Andamento',
  'Aguardando Peça',
  'Fechada',
];

const OPEN_STATUS_OPTIONS: Array<Exclude<OSStatus, 'Fechada'>> = [
  'Aberta',
  'Em Andamento',
  'Aguardando Peça',
];

export function ServiceOrdersView({
  serviceOrders,
  clients,
  onOpenNewOS,
  onChangeStatus,
  onRequestCloseOS,
  onOpenReceipt,
}: ServiceOrdersViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Todas' | OSStatus>('Todas');

  const getClientAndVehicle = (os: ServiceOrder) => {
    const client = clients.find((c) => c.id === os.clienteId);
    const vehicle = client?.veiculos.find((v) => v.id === os.veiculoId);
    return { client, vehicle };
  };

  const filteredOrders = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return serviceOrders.filter((os) => {
      if (statusFilter !== 'Todas' && os.status !== statusFilter) {
        return false;
      }
      if (!query) return true;
      const { client, vehicle } = getClientAndVehicle(os);
      return (
        os.numero.toLowerCase().includes(query) ||
        (client?.nome.toLowerCase().includes(query) ?? false) ||
        (vehicle?.placa.toLowerCase().includes(query) ?? false) ||
        (vehicle?.modelo.toLowerCase().includes(query) ?? false)
      );
    });
  }, [serviceOrders, clients, searchTerm, statusFilter]);

  const countByStatus = (status: 'Todas' | OSStatus) =>
    status === 'Todas'
      ? serviceOrders.length
      : serviceOrders.filter((o) => o.status === status).length;

  return (
    <div className="space-y-5">
      {/* Search + Status Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por nº da OS, cliente ou placa..."
            className="w-full pl-10 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          {STATUS_FILTERS.map((status) => {
            const active = statusFilter === status;
            return (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {status}{' '}
                <span className="ml-1 font-mono tabular-nums text-[11px] text-slate-400">
                  {countByStatus(status)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filteredOrders.length === 0 ? (
          <div className="p-12 text-center">
            <ClipboardList className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h3 className="text-sm font-semibold text-slate-900">
              Nenhuma Ordem de Serviço encontrada
            </h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              Ajuste o filtro ou a busca, ou abra uma nova Ordem de Serviço para um veículo.
            </p>
            <button
              type="button"
              onClick={onOpenNewOS}
              className="mt-4 px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Nova OS
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3.5 px-6">Nº OS / Data</th>
                  <th className="py-3.5 px-4">Cliente e Veículo</th>
                  <th className="py-3.5 px-4">Serviço / Relato</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Total</th>
                  <th className="py-3.5 px-6 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredOrders.map((os) => {
                  const { client, vehicle } = getClientAndVehicle(os);
                  const { totalGeral } = calculateOSBreakdown(os);
                  const isClosed = os.status === 'Fechada';

                  return (
                    <tr
                      key={os.id}
                      className="hover:bg-slate-50/80 transition-colors align-middle"
                    >
                      <td className="py-4 px-6 whitespace-nowrap">
                        <div className="font-mono font-semibold text-slate-900 tabular-nums">
                          {os.numero}
                        </div>
                        <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                          {formatDateBR(os.dataAbertura)}
                        </div>
                      </td>

                      <td className="py-4 px-4 min-w-[220px]">
                        <div className="font-medium text-slate-900">
                          {client?.nome ?? '—'}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {vehicle
                            ? `${vehicle.marca} ${vehicle.modelo} (${vehicle.ano})`
                            : '—'}{' '}
                          ·{' '}
                          <span className="font-mono font-semibold text-slate-700">
                            {vehicle?.placa ?? '—'}
                          </span>
                        </div>
                      </td>

                      <td className="py-4 px-4 max-w-xs">
                        <p className="text-slate-700 text-xs line-clamp-2">
                          {os.descricaoProblema}
                        </p>
                        <div className="text-[11px] text-slate-400 mt-1">
                          Mecânico: {os.mecanico} · {os.servicos.length} serv. ·{' '}
                          {os.pecas.length} peça(s)
                        </div>
                      </td>

                      <td className="py-4 px-4 whitespace-nowrap">
                        {isClosed ? (
                          <div>
                            <OSStatusBadge status="Fechada" />
                            <div className="text-[11px] text-slate-500 mt-1">
                              {os.formaPagamento} ·{' '}
                              <span className="font-mono tabular-nums">
                                {formatDateBR(os.dataFechamento ?? '')}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-col gap-1.5 items-start">
                            <OSStatusBadge status={os.status} />
                            <select
                              aria-label={`Alterar status da ${os.numero}`}
                              value={os.status}
                              onChange={(e) =>
                                onChangeStatus(
                                  os.id,
                                  e.target.value as Exclude<OSStatus, 'Fechada'>
                                )
                              }
                              className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded px-1.5 py-0.5 focus:outline-none focus:border-blue-600 cursor-pointer"
                            >
                              {OPEN_STATUS_OPTIONS.map((opt) => (
                                <option key={opt} value={opt}>
                                  Mover: {opt}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                      </td>

                      <td className="py-4 px-4 text-right whitespace-nowrap">
                        <div className="font-mono font-semibold text-slate-900 tabular-nums">
                          {formatBRL(totalGeral)}
                        </div>
                      </td>

                      <td className="py-4 px-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenReceipt(os)}
                            className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            Recibo
                          </button>

                          {!isClosed && (
                            <button
                              type="button"
                              onClick={() => onRequestCloseOS(os)}
                              className="px-3 py-1.5 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Fechar OS
                            </button>
                          )}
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
    </div>
  );
}
