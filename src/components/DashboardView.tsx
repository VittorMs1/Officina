import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  DollarSign,
  FileText,
  Package,
  Wrench,
} from 'lucide-react';
import {
  Client,
  FinancialEntry,
  ModuleId,
  MonthlyCashflow,
  Part,
  ServiceOrder,
} from '../types';
import {
  calculateOSBreakdown,
  formatBRL,
  formatDateBR,
} from '../utils/format';
import { OSStatusBadge, StockLevelBadge } from './StatusBadge';

interface DashboardViewProps {
  serviceOrders: ServiceOrder[];
  clients: Client[];
  parts: Part[];
  financialEntries: FinancialEntry[];
  historicalCashflow: MonthlyCashflow[];
  onNavigate: (module: ModuleId) => void;
  onOpenReceipt: (os: ServiceOrder) => void;
  onRequestCloseOS: (os: ServiceOrder) => void;
}

export function DashboardView({
  serviceOrders,
  clients,
  parts,
  financialEntries,
  historicalCashflow,
  onNavigate,
  onOpenReceipt,
  onRequestCloseOS,
}: DashboardViewProps) {
  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null);

  const openOrders = serviceOrders.filter((os) => os.status !== 'Fechada');
  const closedOrdersThisMonth = serviceOrders.filter(
    (os) => os.status === 'Fechada'
  );
  const lowStockParts = parts.filter((p) => p.quantidade <= p.estoqueMinimo);

  const currentMonthEntradas = financialEntries
    .filter((e) => e.tipo === 'Entrada')
    .reduce((sum, e) => sum + e.valor, 0);

  const currentMonthSaidas = financialEntries
    .filter((e) => e.tipo === 'Saida')
    .reduce((sum, e) => sum + e.valor, 0);

  const chartData: MonthlyCashflow[] = [
    ...historicalCashflow,
    {
      mes: 'Nov',
      entradas: currentMonthEntradas,
      saidas: currentMonthSaidas,
    },
  ];

  const maxChartValue = Math.max(
    ...chartData.flatMap((d) => [d.entradas, d.saidas]),
    5000
  );
  const yCeiling = Math.ceil(maxChartValue / 5000) * 5000;
  const yTicks = [0, yCeiling * 0.25, yCeiling * 0.5, yCeiling * 0.75, yCeiling];

  const activeOrdersPreview = openOrders.slice(0, 5);

  const findClientAndVehicle = (os: ServiceOrder) => {
    const client = clients.find((c) => c.id === os.clienteId);
    const vehicle = client?.veiculos.find((v) => v.id === os.veiculoId);
    return { client, vehicle };
  };

  return (
    <div className="space-y-6">
      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('ordens')}
          className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-blue-300 transition-colors group"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-slate-600">
              OS Abertas
            </span>
            <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <ClipboardList className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900 font-display tabular-nums">
            {openOrders.length}
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            {
              openOrders.filter((os) => os.status === 'Em Andamento').length
            }{' '}
            em andamento no pátio
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('ordens')}
          className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-blue-300 transition-colors"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-slate-600">
              OS Fechadas no Mês
            </span>
            <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900 font-display tabular-nums">
            {closedOrdersThisMonth.length}
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            De {serviceOrders.length} ordens registradas
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('financeiro')}
          className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-blue-300 transition-colors"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-slate-600">
              Faturamento do Mês
            </span>
            <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900 font-display tabular-nums">
            {formatBRL(currentMonthEntradas)}
          </div>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            Saldo líquido:{' '}
            <span
              className={
                currentMonthEntradas - currentMonthSaidas >= 0
                  ? 'text-emerald-600 font-medium'
                  : 'text-red-600 font-medium'
              }
            >
              {formatBRL(currentMonthEntradas - currentMonthSaidas)}
            </span>
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('estoque')}
          className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-amber-300 transition-colors"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-slate-600">
              Alertas de Estoque Baixo
            </span>
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                lowStockParts.length > 0
                  ? 'bg-red-50 text-red-600'
                  : 'bg-emerald-50 text-emerald-600'
              }`}
            >
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900 font-display tabular-nums">
            {lowStockParts.length}
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            {lowStockParts.length > 0
              ? 'Peças no mínimo ou abaixo'
              : 'Todos os itens abastecidos'}
          </p>
        </button>
      </div>

      {/* Middle Section: Cashflow Bar Chart + Low Stock Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Bar Chart */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Entradas x Saídas (Últimos 6 meses)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Mês atual (Nov) atualizado automaticamente com fechamentos de OS e lançamentos
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600 shrink-0">
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-blue-600 inline-block" />
                <span>Entradas</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-slate-300 inline-block" />
                <span>Saídas</span>
              </div>
            </div>
          </div>

          <div className="relative h-64 w-full">
            {/* Horizontal grid lines & Y axis */}
            <div className="absolute inset-0 flex flex-col justify-between pb-8 pointer-events-none">
              {[...yTicks].reverse().map((tick) => (
                <div key={tick} className="flex items-center gap-3 w-full">
                  <span className="w-16 text-right text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                    {tick === 0
                      ? 'R$ 0'
                      : `R$ ${(tick / 1000).toFixed(tick % 1000 === 0 ? 0 : 1)}k`}
                  </span>
                  <div className="flex-1 border-t border-slate-100" />
                </div>
              ))}
            </div>

            {/* Bars */}
            <div className="relative h-full pl-20 pr-2 pb-8 flex items-end justify-between gap-3 sm:gap-5">
              {chartData.map((item) => {
                const entHeight = Math.max(
                  4,
                  (item.entradas / yCeiling) * 100
                );
                const saiHeight = Math.max(4, (item.saidas / yCeiling) * 100);
                const isHovered = hoveredMonth === item.mes;
                const isCurrent = item.mes === 'Nov';

                return (
                  <div
                    key={item.mes}
                    className="relative flex-1 h-full flex flex-col justify-end items-center group"
                    onMouseEnter={() => setHoveredMonth(item.mes)}
                    onMouseLeave={() => setHoveredMonth(null)}
                  >
                    {/* Tooltip */}
                    {isHovered && (
                      <div className="absolute -top-2 z-20 -translate-y-full bg-slate-900 text-white text-xs rounded-lg px-3 py-2 shadow-lg whitespace-nowrap pointer-events-none">
                        <div className="font-semibold mb-1 text-slate-200">
                          {item.mes}/2026 {isCurrent ? '(Atual)' : ''}
                        </div>
                        <div className="flex items-center justify-between gap-4 font-mono tabular-nums">
                          <span className="text-blue-300">Entradas:</span>
                          <span>{formatBRL(item.entradas)}</span>
                        </div>
                        <div className="flex items-center justify-between gap-4 font-mono tabular-nums">
                          <span className="text-slate-300">Saídas:</span>
                          <span>{formatBRL(item.saidas)}</span>
                        </div>
                      </div>
                    )}

                    <div className="w-full max-w-[64px] h-full flex items-end justify-center gap-1.5 pt-2">
                      <div
                        className="w-1/2 rounded-t-md bg-blue-600 group-hover:bg-blue-700 transition-all duration-150"
                        style={{ height: `${entHeight}%` }}
                      />
                      <div
                        className="w-1/2 rounded-t-md bg-slate-300 group-hover:bg-slate-400 transition-all duration-150"
                        style={{ height: `${saiHeight}%` }}
                      />
                    </div>

                    <span
                      className={`absolute -bottom-7 text-xs font-medium ${
                        isCurrent
                          ? 'text-blue-700 font-semibold'
                          : 'text-slate-500'
                      }`}
                    >
                      {item.mes}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Low Stock Alert Card */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900">
              Reposição Urgente
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('estoque')}
              className="text-xs font-medium text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              Ver estoque
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {lowStockParts.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8 text-slate-500">
              <Package className="w-8 h-8 text-emerald-500 mb-2" />
              <p className="text-sm font-medium text-slate-700">
                Estoque em dia
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Nenhuma peça abaixo do estoque mínimo.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 flex-1">
              {lowStockParts.map((part) => (
                <div
                  key={part.id}
                  className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {part.nome}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                      {part.codigo} · Mín: {part.estoqueMinimo} un.
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span className="text-sm font-semibold font-mono tabular-nums text-red-600">
                      {part.quantidade} un.
                    </span>
                    <StockLevelBadge
                      quantidade={part.quantidade}
                      estoqueMinimo={part.estoqueMinimo}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Quick Active Service Orders List */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Ordens de Serviço em Andamento
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Acesso rápido para consultar orçamento ou finalizar atendimento
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('ordens')}
            className="text-xs font-medium text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            Gerenciar todas
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {activeOrdersPreview.length === 0 ? (
          <div className="p-10 text-center">
            <Wrench className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-700">
              Nenhuma Ordem de Serviço aberta no momento
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Todas as OS foram finalizadas. Abra uma nova OS quando o próximo veículo chegar.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-6">OS</th>
                  <th className="py-3 px-4">Cliente e Veículo</th>
                  <th className="py-3 px-4">Mecânico</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Total</th>
                  <th className="py-3 px-6 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {activeOrdersPreview.map((os) => {
                  const { client, vehicle } = findClientAndVehicle(os);
                  const { totalGeral } = calculateOSBreakdown(os);
                  return (
                    <tr
                      key={os.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-3.5 px-6 whitespace-nowrap">
                        <div className="font-mono font-semibold text-slate-900 tabular-nums">
                          {os.numero}
                        </div>
                        <div className="text-xs text-slate-500 font-mono tabular-nums">
                          {formatDateBR(os.dataAbertura)}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-900">
                          {client?.nome ?? 'Cliente'}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {vehicle
                            ? `${vehicle.marca} ${vehicle.modelo} (${vehicle.ano})`
                            : '—'}{' '}
                          ·{' '}
                          <span className="font-mono font-medium text-slate-700">
                            {vehicle?.placa ?? '—'}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                        {os.mecanico}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <OSStatusBadge status={os.status} />
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatBRL(totalGeral)}
                      </td>
                      <td className="py-3.5 px-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenReceipt(os)}
                            className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            Recibo
                          </button>
                          <button
                            type="button"
                            onClick={() => onRequestCloseOS(os)}
                            className="px-3 py-1.5 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
                          >
                            Fechar OS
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
    </div>
  );
}
