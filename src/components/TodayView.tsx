import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  CalendarCheck,
  CheckCircle2,
  FileQuestion,
  Package,
  ThumbsUp,
  Wallet,
} from 'lucide-react';
import type {
  Client,
  FinancialEntry,
  ModuleId,
  Part,
  ServiceOrder,
} from '../types';
import {
  calculateOSBreakdown,
  formatBRL,
  formatDateBR,
  getTodayISO,
  parseISODate,
  shiftISODate,
} from '../utils/format';
import { OSStatusBadge } from './StatusBadge';

/** Orçamento sem resposta há este número de dias (ou mais) aparece no painel. */
const BUDGET_STALE_DAYS = 3;
/** Contas que vencem em até este número de dias (e as atrasadas). */
const BILLS_AHEAD_DAYS = 3;

function daysBetween(fromISO: string, toISO: string): number {
  return Math.round(
    (parseISODate(toISO).getTime() - parseISODate(fromISO).getTime()) / 86_400_000
  );
}

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

export interface TodayLists {
  entregas: ServiceOrder[];
  atrasadas: ServiceOrder[];
  orcamentos: ServiceOrder[];
  contas: FinancialEntry[];
  estoque: Part[];
}

export function buildTodayLists(
  serviceOrders: ServiceOrder[],
  financialEntries: FinancialEntry[],
  parts: Part[],
  today = getTodayISO()
): TodayLists {
  const inWorkshop = serviceOrders.filter(
    (os) => os.status !== 'Fechada' && os.status !== 'Orçamento'
  );
  const staleLimit = shiftISODate(today, -BUDGET_STALE_DAYS);
  const billsLimit = shiftISODate(today, BILLS_AHEAD_DAYS);
  const dueDate = (e: FinancialEntry) => e.dataVencimento ?? e.data;

  return {
    entregas: inWorkshop.filter((os) => os.dataPrevisaoEntrega === today),
    atrasadas: inWorkshop
      .filter((os) => os.dataPrevisaoEntrega && os.dataPrevisaoEntrega < today)
      .sort((a, b) => a.dataPrevisaoEntrega!.localeCompare(b.dataPrevisaoEntrega!)),
    orcamentos: serviceOrders
      .filter((os) => os.status === 'Orçamento' && os.dataAbertura <= staleLimit)
      .sort((a, b) => a.dataAbertura.localeCompare(b.dataAbertura)),
    contas: financialEntries
      .filter((e) => e.status === 'Pendente' && dueDate(e) <= billsLimit)
      .sort((a, b) => dueDate(a).localeCompare(dueDate(b))),
    estoque: parts
      .filter((p) => p.quantidade <= p.estoqueMinimo)
      .sort((a, b) => a.quantidade - a.estoqueMinimo - (b.quantidade - b.estoqueMinimo)),
  };
}

/** Itens que pedem ação hoje (badge do menu). Estoque já tem o próprio badge. */
export function countTodayAttention(lists: TodayLists): number {
  return (
    lists.entregas.length + lists.atrasadas.length + lists.orcamentos.length + lists.contas.length
  );
}

interface TodayViewProps {
  userName: string;
  serviceOrders: ServiceOrder[];
  clients: Client[];
  parts: Part[];
  financialEntries: FinancialEntry[];
  onEditOS: (os: ServiceOrder) => void;
  onApproveBudget: (osId: string) => void;
  onRequestCloseOS: (os: ServiceOrder) => void;
  onSettleEntry: (entryId: string) => void;
  onNavigate: (module: ModuleId) => void;
}

export function TodayView({
  userName,
  serviceOrders,
  clients,
  parts,
  financialEntries,
  onEditOS,
  onApproveBudget,
  onRequestCloseOS,
  onSettleEntry,
  onNavigate,
}: TodayViewProps) {
  const today = getTodayISO();
  const lists = useMemo(
    () => buildTodayLists(serviceOrders, financialEntries, parts, today),
    [serviceOrders, financialEntries, parts, today]
  );

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  const longDate = parseISODate(today).toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  const firstName = userName.split(' ')[0];
  const inWorkshop = serviceOrders.filter(
    (os) => os.status !== 'Fechada' && os.status !== 'Orçamento'
  ).length;
  const attention = countTodayAttention(lists);

  const getVehicleInfo = (os: ServiceOrder) => {
    const client = clients.find((c) => c.id === os.clienteId);
    const vehicle = client?.veiculos.find((v) => v.id === os.veiculoId);
    return { client, vehicle };
  };

  const osRow = (os: ServiceOrder, detail: React.ReactNode, actions: React.ReactNode) => {
    const { client, vehicle } = getVehicleInfo(os);
    return (
      <li key={os.id} className="px-5 py-3 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onEditOS(os)}
          className="min-w-0 text-left group"
          title="Abrir a OS"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold text-slate-900 group-hover:text-blue-700">
              {os.numero}
            </span>
            {vehicle && (
              <span className="font-mono text-[11px] font-semibold text-slate-700 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded">
                {vehicle.placa}
              </span>
            )}
            <OSStatusBadge status={os.status} />
          </div>
          <div className="text-xs text-slate-600 mt-1 truncate">
            {vehicle ? `${vehicle.marca} ${vehicle.modelo}` : 'Veículo'} · {client?.nome ?? '—'}
          </div>
          <div className="text-[11px] mt-0.5">{detail}</div>
        </button>
        <div className="flex items-center gap-1.5 shrink-0">{actions}</div>
      </li>
    );
  };

  const closeButton = (os: ServiceOrder) => (
    <button
      type="button"
      onClick={() => onRequestCloseOS(os)}
      className="px-2.5 py-1.5 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 inline-flex items-center gap-1"
    >
      <CheckCircle2 className="w-3.5 h-3.5" />
      Fechar
    </button>
  );

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            {greeting}, {firstName}!
          </h2>
          <p className="text-sm text-slate-500 first-letter:uppercase">
            {longDate} ·{' '}
            {attention === 0
              ? 'nada pendente para hoje.'
              : `${plural(attention, 'item pede', 'itens pedem')} atenção.`}
          </p>
        </div>
      </div>

      {/* Resumo */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <SummaryTile label="No pátio" value={inWorkshop} tone="slate" onClick={() => onNavigate('ordens')} />
        <SummaryTile label="Entregas hoje" value={lists.entregas.length} tone="blue" />
        <SummaryTile label="Atrasadas" value={lists.atrasadas.length} tone="red" />
        <SummaryTile label="Contas vencendo" value={lists.contas.length} tone="amber" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
        <TodayCard
          icon={<CalendarCheck className="w-4 h-4 text-blue-600" />}
          title="Entregas de hoje"
          count={lists.entregas.length}
          empty="Nenhuma entrega prevista para hoje."
        >
          {lists.entregas.map((os) =>
            osRow(
              os,
              <span className="text-slate-500">
                Total {formatBRL(calculateOSBreakdown(os).totalGeral)}
              </span>,
              closeButton(os)
            )
          )}
        </TodayCard>

        <TodayCard
          icon={<AlertTriangle className="w-4 h-4 text-red-600" />}
          title="Atrasadas"
          count={lists.atrasadas.length}
          tone="red"
          empty="Nenhuma OS atrasada. 👏"
        >
          {lists.atrasadas.map((os) => {
            const late = daysBetween(os.dataPrevisaoEntrega!, today);
            return osRow(
              os,
              <span className="font-semibold text-red-700">
                Previsão {formatDateBR(os.dataPrevisaoEntrega!)} ·{' '}
                {plural(late, 'dia', 'dias')} de atraso
              </span>,
              closeButton(os)
            );
          })}
        </TodayCard>

        <TodayCard
          icon={<FileQuestion className="w-4 h-4 text-violet-600" />}
          title={`Orçamentos sem resposta (há ${BUDGET_STALE_DAYS}+ dias)`}
          count={lists.orcamentos.length}
          empty="Nenhum orçamento parado."
        >
          {lists.orcamentos.map((os) => {
            const waiting = daysBetween(os.dataAbertura, today);
            return osRow(
              os,
              <span className="text-violet-700">
                Enviado há {plural(waiting, 'dia', 'dias')} ·{' '}
                {formatBRL(calculateOSBreakdown(os).totalGeral)}
              </span>,
              <button
                type="button"
                onClick={() => onApproveBudget(os.id)}
                className="px-2.5 py-1.5 text-xs font-medium text-white bg-violet-600 rounded-lg hover:bg-violet-700 inline-flex items-center gap-1"
              >
                <ThumbsUp className="w-3.5 h-3.5" />
                Aprovar
              </button>
            );
          })}
        </TodayCard>

        <TodayCard
          icon={<Wallet className="w-4 h-4 text-amber-600" />}
          title={`Contas vencendo (até ${BILLS_AHEAD_DAYS} dias)`}
          count={lists.contas.length}
          empty="Nenhuma conta vencendo."
          footer={
            <button
              type="button"
              onClick={() => onNavigate('financeiro')}
              className="text-xs font-medium text-blue-600 hover:text-blue-700"
            >
              Ver financeiro
            </button>
          }
        >
          {lists.contas.map((e) => {
            const due = e.dataVencimento ?? e.data;
            const diff = daysBetween(today, due);
            const isIn = e.tipo === 'Entrada';
            return (
              <li key={e.id} className="px-5 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0 flex items-start gap-2.5">
                  {isIn ? (
                    <ArrowDownCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <ArrowUpCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs text-slate-800 truncate">{e.descricao}</div>
                    <div
                      className={`text-[11px] mt-0.5 ${
                        diff < 0 ? 'text-red-700 font-semibold' : diff === 0 ? 'text-amber-700 font-semibold' : 'text-slate-500'
                      }`}
                    >
                      {isIn ? 'A receber' : 'A pagar'} ·{' '}
                      {diff < 0
                        ? `atrasada há ${plural(-diff, 'dia', 'dias')}`
                        : diff === 0
                          ? 'vence hoje'
                          : `vence em ${plural(diff, 'dia', 'dias')} (${formatDateBR(due)})`}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span
                    className={`font-mono text-xs font-semibold tabular-nums ${
                      isIn ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {formatBRL(e.valor)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSettleEntry(e.id)}
                    className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-surface border border-slate-300 rounded-lg hover:bg-slate-50"
                    title={isIn ? 'Confirmar recebimento hoje' : 'Confirmar pagamento hoje'}
                  >
                    {isIn ? 'Recebido' : 'Pago'}
                  </button>
                </div>
              </li>
            );
          })}
        </TodayCard>

        <TodayCard
          icon={<Package className="w-4 h-4 text-red-600" />}
          title="Estoque baixo"
          count={lists.estoque.length}
          tone="red"
          empty="Estoque em dia."
          footer={
            <button
              type="button"
              onClick={() => onNavigate('estoque')}
              className="text-xs font-medium text-blue-600 hover:text-blue-700"
            >
              Ir para o estoque e repor
            </button>
          }
        >
          {lists.estoque.slice(0, 8).map((p) => (
            <li key={p.id} className="px-5 py-2.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs text-slate-800 truncate">{p.nome}</div>
                <div className="text-[11px] text-slate-500 font-mono">{p.codigo}</div>
              </div>
              <span
                className={`shrink-0 font-mono text-xs font-semibold tabular-nums ${
                  p.quantidade === 0 ? 'text-red-600' : 'text-amber-700'
                }`}
              >
                {p.quantidade} / mín. {p.estoqueMinimo}
              </span>
            </li>
          ))}
          {lists.estoque.length > 8 && (
            <li className="px-5 py-2 text-[11px] text-slate-500">
              + {lists.estoque.length - 8} outros itens
            </li>
          )}
        </TodayCard>
      </div>
    </div>
  );
}

function SummaryTile({
  label,
  value,
  tone,
  onClick,
}: {
  label: string;
  value: number;
  tone: 'slate' | 'blue' | 'red' | 'amber';
  onClick?: () => void;
}) {
  const colors = {
    slate: 'text-slate-900',
    blue: 'text-blue-700',
    red: value > 0 ? 'text-red-600' : 'text-slate-900',
    amber: value > 0 ? 'text-amber-700' : 'text-slate-900',
  }[tone];
  const content = (
    <>
      <div className="text-xs text-slate-500">{label}</div>
      <div className={`text-2xl font-bold font-mono tabular-nums mt-1 ${colors}`}>{value}</div>
    </>
  );
  return onClick ? (
    <button
      type="button"
      onClick={onClick}
      className="text-left bg-surface border border-slate-200 rounded-xl px-4 py-3 hover:border-blue-300 transition-colors"
    >
      {content}
    </button>
  ) : (
    <div className="bg-surface border border-slate-200 rounded-xl px-4 py-3">{content}</div>
  );
}

function TodayCard({
  icon,
  title,
  count,
  tone,
  empty,
  footer,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  count: number;
  tone?: 'red';
  empty: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="bg-surface border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
          {icon}
          {title}
        </h3>
        {count > 0 && (
          <span
            className={`text-[11px] font-mono font-semibold tabular-nums px-1.5 py-0.5 rounded ${
              tone === 'red' ? 'bg-red-50 text-red-700' : 'bg-slate-100 text-slate-700'
            }`}
          >
            {count}
          </span>
        )}
      </div>
      {count === 0 ? (
        <p className="px-5 py-6 text-xs text-slate-500 flex items-center gap-2">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
          {empty}
        </p>
      ) : (
        <ul className="divide-y divide-slate-100">{children}</ul>
      )}
      {footer && count > 0 && (
        <div className="px-5 py-2.5 border-t border-slate-100 bg-slate-50/60 text-right">{footer}</div>
      )}
    </section>
  );
}
