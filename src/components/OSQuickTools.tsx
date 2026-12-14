/**
 * Peças que agilizam a abertura de OS: busca rápida (cliente/veículo e estoque),
 * histórico do veículo e os serviços rápidos padrão.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, History, Repeat, Search, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { Client, Part, ServiceOrder, ServicePreset, Vehicle } from '../types';
import {
  calculateOSBreakdown,
  formatBRL,
  formatDateBR,
  formatNumberBR,
  getTodayISO,
  shiftISODate,
} from '../utils/format';
import { OSStatusBadge } from './StatusBadge';

/* -------------------------------------------------------------------------- */
/*                              Serviços rápidos                              */
/* -------------------------------------------------------------------------- */

/** Usados até a oficina configurar os próprios em Configurações. */
export const DEFAULT_SERVICE_PRESETS: ServicePreset[] = [
  { id: 'preset-oleo', descricao: 'Troca de óleo e filtros', valor: 120, pecas: [] },
  { id: 'preset-alinhamento', descricao: 'Alinhamento e balanceamento', valor: 140, pecas: [] },
  { id: 'preset-scanner', descricao: 'Diagnóstico computadorizado (scanner)', valor: 90, pecas: [] },
  { id: 'preset-freios', descricao: 'Revisão sistema de freios', valor: 180, pecas: [] },
];

/* -------------------------------------------------------------------------- */
/*                                   Busca                                    */
/* -------------------------------------------------------------------------- */

export interface SearchQuery {
  /** Minúsculo e sem acentos. */
  text: string;
  /** Só letras e números, maiúsculo (para placas e códigos). */
  alnum: string;
  /** Só dígitos (telefone, CPF/CNPJ). */
  digits: string;
}

export function foldText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

function buildQuery(raw: string): SearchQuery {
  return {
    text: foldText(raw.trim()),
    alnum: raw.toUpperCase().replace(/[^A-Z0-9]/g, ''),
    digits: raw.replace(/\D/g, ''),
  };
}

/** Todas as palavras digitadas aparecem em algum dos textos. */
export function matchesWords(q: SearchQuery, ...fields: Array<string | undefined>): boolean {
  const haystack = foldText(fields.filter(Boolean).join(' '));
  return q.text.split(/\s+/).every((word) => haystack.includes(word));
}

interface SearchComboProps<T> {
  items: T[];
  matches: (item: T, q: SearchQuery) => boolean;
  getKey: (item: T) => string;
  renderItem: (item: T) => React.ReactNode;
  onPick: (item: T) => void;
  isDisabled?: (item: T) => boolean;
  placeholder: string;
  emptyText: string;
  autoFocus?: boolean;
  /** Mostra a lista ao clicar no campo, mesmo sem digitar nada. */
  showAllWhenEmpty?: boolean;
  maxResults?: number;
  id?: string;
}

/** Campo de busca com lista de resultados (setas + Enter, ou clique). */
export function SearchCombo<T>({
  items,
  matches,
  getKey,
  renderItem,
  onPick,
  isDisabled,
  placeholder,
  emptyText,
  autoFocus,
  showAllWhenEmpty,
  maxResults = 8,
  id,
}: SearchComboProps<T>) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);

  const results = useMemo(() => {
    const q = buildQuery(query);
    if (!q.text && !q.alnum) return showAllWhenEmpty ? items.slice(0, 50) : [];
    return items.filter((item) => matches(item, q)).slice(0, maxResults);
  }, [items, matches, query, showAllWhenEmpty, maxResults]);

  useEffect(() => setActive(0), [query]);

  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const pick = (item: T) => {
    if (isDisabled?.(item)) return;
    onPick(item);
    setQuery('');
    setOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      // Nunca envia o formulário da OS por engano.
      e.preventDefault();
      const item = results[active];
      if (open && item) pick(item);
    } else if (e.key === 'Escape' && open) {
      e.stopPropagation();
      setOpen(false);
    }
  };

  const showList = open && (results.length > 0 || query.trim().length > 0);

  return (
    <div className="relative">
      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        id={id}
        type="text"
        value={query}
        autoFocus={autoFocus}
        autoComplete="off"
        role="combobox"
        aria-expanded={showList}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        className="w-full pl-9 pr-3 py-2 text-sm bg-surface border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
      />
      {showList && (
        <ul
          ref={listRef}
          role="listbox"
          className="absolute z-30 left-0 right-0 mt-1 max-h-72 overflow-y-auto bg-surface border border-slate-200 rounded-lg shadow-lg py-1"
        >
          {results.length === 0 ? (
            <li className="px-3 py-2.5 text-xs text-slate-500">{emptyText}</li>
          ) : (
            results.map((item, index) => {
              const disabled = isDisabled?.(item) ?? false;
              return (
                <li
                  key={getKey(item)}
                  data-index={index}
                  role="option"
                  aria-selected={index === active}
                  aria-disabled={disabled}
                  // mousedown: escolhe antes de o campo perder o foco.
                  onMouseDown={(e) => {
                    e.preventDefault();
                    pick(item);
                  }}
                  onMouseEnter={() => setActive(index)}
                  className={`px-3 py-2 text-sm ${
                    disabled
                      ? 'opacity-50 cursor-not-allowed'
                      : index === active
                        ? 'bg-blue-50 cursor-pointer'
                        : 'cursor-pointer'
                  }`}
                >
                  {renderItem(item)}
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
}

/* ------------------------- Busca de cliente/veículo ------------------------ */

interface VehicleHit {
  client: Client;
  vehicle?: Vehicle;
}

export function ClientVehicleSearch({
  clients,
  onPick,
  autoFocus,
}: {
  clients: Client[];
  onPick: (clientId: string, vehicleId?: string) => void;
  autoFocus?: boolean;
}) {
  const hits = useMemo<VehicleHit[]>(
    () =>
      clients.flatMap((client) =>
        client.veiculos.length > 0
          ? client.veiculos.map((vehicle) => ({ client, vehicle }))
          : [{ client }]
      ),
    [clients]
  );

  const matches = (hit: VehicleHit, q: SearchQuery) => {
    const { client, vehicle } = hit;
    if (vehicle && q.alnum.length >= 3 && vehicle.placa.toUpperCase().includes(q.alnum)) {
      return true;
    }
    if (q.digits.length >= 4) {
      const phone = client.telefone.replace(/\D/g, '');
      const doc = client.documento.replace(/\D/g, '');
      if (phone.includes(q.digits) || doc.includes(q.digits)) return true;
    }
    return matchesWords(q, client.nome, vehicle?.marca, vehicle?.modelo);
  };

  return (
    <SearchCombo
      items={hits}
      matches={matches}
      getKey={(hit) => `${hit.client.id}-${hit.vehicle?.id ?? 'sem-veiculo'}`}
      onPick={(hit) => onPick(hit.client.id, hit.vehicle?.id)}
      autoFocus={autoFocus}
      placeholder="Buscar por placa, nome, telefone ou CPF…"
      emptyText="Nenhum cliente ou veículo encontrado. Use “+ Novo” para cadastrar."
      renderItem={({ client, vehicle }) => (
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="font-medium text-slate-900 truncate">{client.nome}</div>
            <div className="text-xs text-slate-500 truncate">
              {vehicle ? `${vehicle.marca} ${vehicle.modelo} ${vehicle.ano}` : 'Sem veículo cadastrado'}
              {client.telefone ? ` · ${client.telefone}` : ''}
            </div>
          </div>
          {vehicle && (
            <span className="shrink-0 font-mono text-xs font-semibold text-slate-700 bg-slate-100 border border-slate-200 rounded px-1.5 py-0.5">
              {vehicle.placa}
            </span>
          )}
        </div>
      )}
    />
  );
}

/* ---------------------------- Busca no estoque ---------------------------- */

export function matchesPart(part: Part, q: SearchQuery): boolean {
  if (q.alnum.length >= 2 && part.codigo.toUpperCase().replace(/[^A-Z0-9]/g, '').includes(q.alnum)) {
    return true;
  }
  return matchesWords(q, part.nome, part.categoria, part.codigo);
}

export function PartSearch({
  parts,
  onPick,
  isDisabled,
  placeholder = 'Buscar item por nome, código ou categoria…',
}: {
  parts: Part[];
  onPick: (part: Part) => void;
  isDisabled?: (part: Part) => boolean;
  placeholder?: string;
}) {
  const sorted = useMemo(
    () => [...parts].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    [parts]
  );
  return (
    <SearchCombo
      items={sorted}
      matches={matchesPart}
      getKey={(p) => p.id}
      onPick={onPick}
      isDisabled={isDisabled}
      showAllWhenEmpty
      maxResults={50}
      placeholder={placeholder}
      emptyText={parts.length === 0 ? 'Nenhum item cadastrado no estoque.' : 'Nenhum item encontrado.'}
      renderItem={(p) => (
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-slate-900 truncate">{p.nome}</div>
            <div className="text-xs text-slate-500 font-mono truncate">
              {p.codigo} · {p.categoria}
            </div>
          </div>
          <div className="shrink-0 text-right">
            <div className="text-xs font-mono font-medium text-slate-900 tabular-nums">
              {formatBRL(p.precoVenda)}
            </div>
            <div
              className={`text-[11px] font-mono tabular-nums ${
                p.quantidade === 0 ? 'text-red-600' : 'text-slate-500'
              }`}
            >
              {p.quantidade === 0 ? 'Sem estoque' : `Disp.: ${p.quantidade}`}
            </div>
          </div>
        </div>
      )}
    />
  );
}

/* -------------------------------------------------------------------------- */
/*                            Histórico do veículo                            */
/* -------------------------------------------------------------------------- */

const HISTORY_PREVIEW = 3;

/** Data final da garantia de uma OS fechada (ou undefined se não tem garantia). */
export function getWarrantyEnd(os: ServiceOrder): string | undefined {
  if (os.status !== 'Fechada' || !os.dataFechamento || !os.garantiaDias) return undefined;
  return shiftISODate(os.dataFechamento, os.garantiaDias);
}

/** OS do veículo cuja garantia ainda vale hoje, da que vence por último à primeira. */
export function getActiveWarranties(
  orders: ServiceOrder[],
  today = getTodayISO()
): Array<{ os: ServiceOrder; ate: string }> {
  return orders
    .map((os) => ({ os, ate: getWarrantyEnd(os) }))
    .filter((w): w is { os: ServiceOrder; ate: string } => Boolean(w.ate && w.ate >= today))
    .sort((a, b) => b.ate.localeCompare(a.ate));
}

function describeItems(os: ServiceOrder): string {
  const items = [
    ...os.servicos.map((s) => s.descricao),
    ...os.pecas.map((p) => `${p.quantidade}x ${p.nome}`),
  ];
  return items.length > 0 ? items.join(' · ') : os.descricaoProblema;
}

export function VehicleHistory({
  orders,
  onReuse,
  notice,
}: {
  /** OS anteriores do veículo, da mais recente para a mais antiga. */
  orders: ServiceOrder[];
  onReuse: (os: ServiceOrder) => void;
  notice?: React.ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  if (orders.length === 0) {
    return (
      <p className="text-xs text-slate-500 flex items-center gap-1.5">
        <History className="w-3.5 h-3.5" />
        Primeira visita deste veículo na oficina.
      </p>
    );
  }
  const visible = expanded ? orders : orders.slice(0, HISTORY_PREVIEW);
  const last = orders[0];
  const today = getTodayISO();
  const warranties = getActiveWarranties(orders, today);

  return (
    <div className="border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
          <History className="w-4 h-4 text-blue-600" />
          Histórico do veículo
          <span className="font-normal text-slate-500">
            ({orders.length} {orders.length === 1 ? 'visita' : 'visitas'})
          </span>
        </div>
        <button
          type="button"
          onClick={() => onReuse(last)}
          className="px-2.5 py-1 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 inline-flex items-center gap-1.5"
          title={`Copia os serviços e peças da ${last.numero} para esta OS`}
        >
          <Repeat className="w-3.5 h-3.5" />
          Repetir última OS
        </button>
      </div>

      {warranties.length > 0 && (
        <div className="px-4 pt-3">
          <div className="flex items-start gap-2.5 p-3 rounded-lg border bg-amber-50 border-amber-300 text-amber-900 text-xs">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-px text-amber-600" />
            <div className="min-w-0">
              <p className="font-semibold">
                Veículo em garantia. Confira antes de cobrar serviços relacionados.
              </p>
              <ul className="mt-1 space-y-0.5">
                {warranties.map(({ os, ate }) => (
                  <li key={os.id}>
                    Até <strong className="font-mono">{formatDateBR(ate)}</strong> ({os.numero}):{' '}
                    {describeItems(os)}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {notice && <div className="px-4 pt-3">{notice}</div>}

      <ul className="divide-y divide-slate-100">
        {visible.map((os) => {
          const { totalGeral } = calculateOSBreakdown(os);
          const warrantyEnd = getWarrantyEnd(os);
          return (
            <li key={os.id} className="px-4 py-2.5 flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                  <span className="font-mono font-semibold text-slate-900">
                    {formatDateBR(os.dataFechamento ?? os.dataAbertura)}
                  </span>
                  <span className="font-mono text-slate-500">{os.numero}</span>
                  {os.kmEntrada !== undefined && (
                    <span className="font-mono text-slate-500">
                      {formatNumberBR(os.kmEntrada)} km
                    </span>
                  )}
                  <OSStatusBadge status={os.status} />
                  {warrantyEnd && (
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                        warrantyEnd >= today ? 'text-amber-700' : 'text-slate-400'
                      }`}
                    >
                      <ShieldCheck className="w-3 h-3" />
                      {warrantyEnd >= today
                        ? `Garantia até ${formatDateBR(warrantyEnd)}`
                        : 'Garantia vencida'}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-600 mt-1 line-clamp-2">{describeItems(os)}</p>
              </div>
              <div className="shrink-0 flex flex-col items-end gap-1">
                <span className="text-xs font-mono font-medium text-slate-900 tabular-nums">
                  {formatBRL(totalGeral)}
                </span>
                <button
                  type="button"
                  onClick={() => onReuse(os)}
                  className="text-[11px] font-semibold text-blue-600 hover:text-blue-700"
                >
                  Usar itens
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      {orders.length > HISTORY_PREVIEW && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="w-full px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 border-t border-slate-100 inline-flex items-center justify-center gap-1"
        >
          {expanded ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" /> Mostrar menos
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" /> Ver todas as {orders.length} visitas
            </>
          )}
        </button>
      )}
    </div>
  );
}
