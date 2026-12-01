import { useEffect, useMemo, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { AlertTriangle, ArrowRight, TrendingUp } from 'lucide-react';
import { FinancialEntry, ModuleId, Part, ServiceOrder } from '../types';
import { formatBRL, formatDateBR, getTodayISO } from '../utils/format';
import {
  computeForecast,
  ForecastHorizon,
  ForecastLine,
  ForecastSettings,
  ForecastWeek,
} from '../utils/forecast';

interface ForecastPanelProps {
  /** Cash on hand before the first entry (Configurações > Financeiro). */
  openingBalance: number;
  serviceOrders: ServiceOrder[];
  parts: Part[];
  financialEntries: FinancialEntry[];
  onNavigate: (module: ModuleId) => void;
}

const SETTINGS_KEY = 'gestorauto_pref_forecast_v1';
const DEFAULT_SETTINGS: ForecastSettings = {
  horizonDays: 30,
  approvalRate: 60,
  restockMultiplier: 2,
};

export function readForecastSettings(): ForecastSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function writeForecastSettings(settings: ForecastSettings) {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    /* preferences are optional */
  }
}

// Chart colors read the theme palette so they follow light/dark mode
const IN_COLOR = 'var(--color-blue-600)';
const OUT_COLOR = 'var(--color-slate-400)';
const hatch = (color: string) =>
  `repeating-linear-gradient(135deg, ${color} 0 3px, color-mix(in srgb, ${color} 30%, transparent) 3px 7px)`;

const clamp = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(min, n));

/** Rounds the chart top up so it splits into 3 even, readable steps. */
function niceCeiling(max: number): number {
  const rawStep = Math.max(max, 500) / 3;
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const step =
    [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= rawStep) ??
    10 * magnitude;
  return step * 3;
}

function formatAxis(value: number): string {
  if (value === 0) return 'R$ 0';
  if (value >= 1000) {
    const k = value / 1000;
    return `R$ ${Number.isInteger(k) ? k : k.toFixed(1).replace('.', ',')}k`;
  }
  return `R$ ${Math.round(value)}`;
}

function weekLabel(week: ForecastWeek): string {
  const [, sm, sd] = week.start.split('-');
  const [, em, ed] = week.end.split('-');
  return sm === em ? `${sd} – ${ed}/${em}` : `${sd}/${sm} – ${ed}/${em}`;
}

const formatSigned = (value: number) =>
  `${value >= 0 ? '+' : '−'} ${formatBRL(Math.abs(value))}`;

export function ForecastPanel({
  openingBalance,
  serviceOrders,
  parts,
  financialEntries,
  onNavigate,
}: ForecastPanelProps) {
  const [settings, setSettings] = useState<ForecastSettings>(readForecastSettings);

  useEffect(() => writeForecastSettings(settings), [settings]);

  const todayISO = getTodayISO();
  const forecast = useMemo(
    () =>
      computeForecast({
        entries: financialEntries,
        serviceOrders,
        parts,
        settings,
        todayISO,
        openingBalance,
      }),
    [financialEntries, serviceOrders, parts, settings, todayISO, openingBalance]
  );

  const firstDeficitWeek = forecast.weeks.find(
    (w) => w.outConfirmed + w.outEstimated > w.inConfirmed + w.inEstimated
  );

  const chartTop = niceCeiling(
    Math.max(
      ...forecast.weeks.flatMap((w) => [
        w.inConfirmed + w.inEstimated,
        w.outConfirmed + w.outEstimated,
      ])
    )
  );
  const ticks = [3, 2, 1, 0].map((i) => (chartTop / 3) * i);
  const pct = (value: number) => `${(value / chartTop) * 100}%`;

  const margin =
    forecast.income.total > 0 ? (forecast.profit / forecast.income.total) * 100 : 0;

  return (
    <div className="space-y-5">
      {/* Header + controls */}
      <div className="bg-surface border border-slate-200 rounded-xl px-5 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <TrendingUp className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Previsão Financeira
            </h2>
            <p className="text-xs text-slate-500">
              De{' '}
              <span className="font-mono tabular-nums">
                {formatDateBR(forecast.start)}
              </span>{' '}
              a{' '}
              <span className="font-mono tabular-nums">
                {formatDateBR(forecast.end)}
              </span>{' '}
              · atualizada com contas, OS e estoque
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {([30, 60, 90] as ForecastHorizon[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setSettings((s) => ({ ...s, horizonDays: d }))}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  settings.horizonDays === d
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {d} dias
              </button>
            ))}
          </div>

          <span className="hidden sm:block w-px h-6 bg-slate-200" aria-hidden="true" />

          <label className="flex items-center gap-1.5 text-xs text-slate-600">
            Aprovação de orçamentos
            <input
              type="number"
              min="0"
              max="100"
              step="5"
              value={settings.approvalRate}
              onChange={(e) =>
                setSettings((s) => ({
                  ...s,
                  approvalRate: clamp(Number(e.target.value) || 0, 0, 100),
                }))
              }
              className="w-14 px-2 py-1 text-xs font-mono font-semibold text-slate-900 bg-slate-50 border border-slate-300 rounded-md focus:outline-none focus:border-blue-600 text-right tabular-nums"
            />
            %
          </label>

          <label className="flex items-center gap-1.5 text-xs text-slate-600">
            Repor até
            <input
              type="number"
              min="1"
              max="5"
              step="0.5"
              value={settings.restockMultiplier}
              onChange={(e) =>
                setSettings((s) => ({
                  ...s,
                  restockMultiplier: clamp(Number(e.target.value) || 1, 1, 5),
                }))
              }
              className="w-14 px-2 py-1 text-xs font-mono font-semibold text-slate-900 bg-slate-50 border border-slate-300 rounded-md focus:outline-none focus:border-blue-600 text-right tabular-nums"
            />
            × mínimo
          </label>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <SplitKpi
          label="Entradas previstas"
          total={forecast.income.total}
          confirmed={forecast.income.confirmed}
          estimated={forecast.income.estimated}
          color={IN_COLOR}
        />
        <SplitKpi
          label="Gastos previstos"
          total={forecast.expense.total}
          confirmed={forecast.expense.confirmed}
          estimated={forecast.expense.estimated}
          color={OUT_COLOR}
        />
        <div className="bg-surface border border-slate-200 rounded-xl p-5 flex flex-col gap-1.5">
          <span className="text-sm font-medium text-slate-600">Lucro previsto</span>
          <span
            className={`text-2xl font-bold font-display tabular-nums ${
              forecast.profit >= 0 ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {formatSigned(forecast.profit)}
          </span>
          <span className="text-xs text-slate-500">
            Margem prevista{' '}
            <span className="font-mono text-slate-900 tabular-nums">
              {margin.toFixed(1).replace('.', ',')}%
            </span>
          </span>
          <span className="text-xs text-slate-500">
            Últimos 30 dias:{' '}
            <span className="font-mono text-slate-900 tabular-nums">
              {formatBRL(forecast.last30Profit)}
            </span>
          </span>
        </div>
        <div className="bg-surface border border-slate-200 rounded-xl p-5 flex flex-col gap-1.5">
          <span className="text-sm font-medium text-slate-600">
            Saldo projetado em caixa
          </span>
          <span
            className={`text-2xl font-bold font-display tabular-nums ${
              forecast.projectedBalance < 0 ? 'text-red-700' : 'text-slate-900'
            }`}
          >
            {formatBRL(forecast.projectedBalance)}
          </span>
          <span className="text-xs text-slate-500 flex flex-wrap justify-between gap-2">
            <span>
              Hoje{' '}
              <span className="font-mono text-slate-900 tabular-nums">
                {formatBRL(forecast.currentBalance)}
              </span>
            </span>
            <span>
              Menor ponto{' '}
              <span
                className={`font-mono tabular-nums ${
                  forecast.lowestBalance < 0 ? 'text-red-700' : 'text-slate-900'
                }`}
              >
                {formatBRL(forecast.lowestBalance)}
              </span>
            </span>
          </span>
          <span className="text-xs text-slate-500">
            em {formatDateBR(forecast.end)}
          </span>
        </div>
      </div>

      {/* Alerts */}
      {forecast.lowestBalance < 0 && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm">
          <AlertTriangle className="w-4.5 h-4.5 text-red-600 shrink-0 mt-0.5" />
          <p className="text-slate-800">
            <strong className="text-red-700">
              O caixa fica negativo em {formatDateBR(forecast.lowestBalanceDate)}
            </strong>{' '}
            (chega a {formatBRL(forecast.lowestBalance)}). Antecipe recebimentos ou
            renegocie vencimentos antes dessa data.
          </p>
        </div>
      )}
      {firstDeficitWeek && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm">
          <AlertTriangle className="w-4.5 h-4.5 text-amber-600 shrink-0 mt-0.5" />
          <p className="text-slate-800">
            <strong className="text-amber-700">
              Semana de {formatDateBR(firstDeficitWeek.start).slice(0, 5)} a{' '}
              {formatDateBR(firstDeficitWeek.end).slice(0, 5)}:
            </strong>{' '}
            as saídas previstas (
            {formatBRL(firstDeficitWeek.outConfirmed + firstDeficitWeek.outEstimated)})
            superam as entradas (
            {formatBRL(firstDeficitWeek.inConfirmed + firstDeficitWeek.inEstimated)}).
            {firstDeficitWeek.mainBills.length > 0 &&
              ` Vencem nessa semana: ${firstDeficitWeek.mainBills.join(' e ')}.`}
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] gap-5">
        {/* Composition */}
        <div className="bg-surface border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                De onde vem a previsão
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Cada linha mostra a origem do valor
              </p>
            </div>
            <div className="flex items-center gap-2">
              <KindTag kind="confirmado" />
              <KindTag kind="estimado" />
            </div>
          </div>

          <LineGroup
            title="Entradas"
            total={forecast.income.total}
            lines={forecast.incomeLines}
            tone="in"
          />
          <LineGroup
            title="Gastos"
            total={forecast.expense.total}
            lines={forecast.expenseLines}
            tone="out"
            actionFor={(line) =>
              line.key === 'reposicao' && forecast.restockParts.length > 0 ? (
                <button
                  type="button"
                  onClick={() => onNavigate('estoque')}
                  className="text-blue-600 hover:text-blue-700 font-medium inline-flex items-center gap-0.5"
                >
                  Ver peças
                  <ArrowRight className="w-3 h-3" />
                </button>
              ) : null
            }
          />

          <div className="mt-auto flex items-center justify-between px-5 py-3 bg-slate-50 border-t border-slate-200 text-sm font-semibold">
            <span className="text-slate-900">Lucro previsto</span>
            <span
              className={`font-mono tabular-nums ${
                forecast.profit >= 0 ? 'text-emerald-700' : 'text-red-700'
              }`}
            >
              {formatSigned(forecast.profit)}
            </span>
          </div>
        </div>

        {/* Weekly chart */}
        <div className="bg-surface border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Previsão semana a semana
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Parte lisa = confirmado · parte listrada = estimado
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
              <LegendSwatch style={{ background: IN_COLOR }} label="Entradas" />
              <LegendSwatch style={{ background: OUT_COLOR }} label="Saídas" />
              <LegendSwatch
                style={{ background: hatch('var(--color-slate-500)') }}
                label="Estimado"
              />
            </div>
          </div>

          <div className="p-5 overflow-x-auto flex-1">
            <div
              className="relative h-64 pl-14 pb-11"
              style={{ minWidth: `${Math.max(420, forecast.weeks.length * 76)}px` }}
            >
              <div className="absolute inset-0 bottom-11 flex flex-col justify-between pointer-events-none">
                {ticks.map((t) => (
                  <div key={t} className="flex items-center gap-2">
                    <span className="w-12 text-right text-[11px] font-mono tabular-nums text-slate-400">
                      {formatAxis(t)}
                    </span>
                    <div className="flex-1 border-t border-slate-100" />
                  </div>
                ))}
              </div>

              <div className="relative h-full flex items-end justify-around gap-2">
                {forecast.weeks.map((w) => {
                  const inTotal = w.inConfirmed + w.inEstimated;
                  const outTotal = w.outConfirmed + w.outEstimated;
                  const net = inTotal - outTotal;
                  const deficit = net < 0;
                  return (
                    <div
                      key={w.key}
                      className="relative flex-1 max-w-[120px] h-full flex items-end justify-center gap-1.5"
                      title={`Entradas ${formatBRL(inTotal)} · Saídas ${formatBRL(outTotal)}`}
                    >
                      {deficit && (
                        <div className="absolute -inset-x-1 -top-1.5 bottom-0 rounded-lg bg-amber-50 border border-dashed border-amber-300" />
                      )}
                      <StackBar
                        confirmed={w.inConfirmed}
                        estimated={w.inEstimated}
                        color={IN_COLOR}
                        height={pct(inTotal)}
                      />
                      <StackBar
                        confirmed={w.outConfirmed}
                        estimated={w.outEstimated}
                        color={OUT_COLOR}
                        height={pct(outTotal)}
                      />
                      <div className="absolute -bottom-10 text-center text-xs text-slate-500 whitespace-nowrap leading-tight">
                        <span
                          className={`block font-semibold ${
                            deficit ? 'text-amber-700' : 'text-slate-900'
                          }`}
                        >
                          {weekLabel(w)}
                        </span>
                        <span className="font-mono tabular-nums">
                          {formatSigned(net).replace(',00', '')}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex overflow-x-auto border-t border-slate-200 divide-x divide-slate-200">
            {forecast.weeks.map((w, i) => {
              const prev = i === 0 ? forecast.currentBalance : forecast.weeks[i - 1].balanceAtEnd;
              const up = w.balanceAtEnd >= prev;
              return (
                <div key={w.key} className="flex-1 min-w-[130px] px-3.5 py-2.5 text-xs text-slate-500">
                  Saldo em {formatDateBR(w.end).slice(0, 5)}
                  <span
                    className={`block font-mono font-semibold text-[13px] tabular-nums ${
                      w.balanceAtEnd < 0 ? 'text-red-700' : 'text-slate-900'
                    }`}
                  >
                    {formatBRL(w.balanceAtEnd)}{' '}
                    <span className={up ? 'text-emerald-600' : 'text-red-600'}>
                      {up ? '▲' : '▼'}
                    </span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ Sub-components ----------------------------- */

function SplitKpi({
  label,
  total,
  confirmed,
  estimated,
  color,
}: {
  label: string;
  total: number;
  confirmed: number;
  estimated: number;
  color: string;
}) {
  const confirmedPct = total > 0 ? (confirmed / total) * 100 : 0;
  return (
    <div className="bg-surface border border-slate-200 rounded-xl p-5 flex flex-col gap-1.5">
      <span className="text-sm font-medium text-slate-600">{label}</span>
      <span className="text-2xl font-bold text-slate-900 font-display tabular-nums">
        {formatBRL(total)}
      </span>
      <div className="h-1.5 rounded-full bg-slate-100 flex overflow-hidden" aria-hidden="true">
        <span style={{ width: `${confirmedPct}%`, background: color }} />
        <span style={{ width: `${100 - confirmedPct}%`, background: hatch(color) }} />
      </div>
      <span className="text-xs text-slate-500 flex flex-wrap justify-between gap-2">
        <span>
          Confirmado{' '}
          <span className="font-mono text-slate-900 tabular-nums">
            {formatBRL(confirmed)}
          </span>
        </span>
        <span>
          Estimado{' '}
          <span className="font-mono text-slate-900 tabular-nums">
            {formatBRL(estimated)}
          </span>
        </span>
      </span>
    </div>
  );
}

function KindTag({ kind, text }: { kind: ForecastLine['kind']; text?: string }) {
  return kind === 'confirmado' ? (
    <span className="px-2 py-0.5 text-[10.5px] font-semibold rounded-full border border-blue-600 text-blue-700 bg-blue-50 whitespace-nowrap">
      {text ?? 'Confirmado'}
    </span>
  ) : (
    <span className="px-2 py-0.5 text-[10.5px] font-semibold rounded-full border border-dashed border-slate-300 text-slate-500 whitespace-nowrap">
      {text ?? 'Estimado'}
    </span>
  );
}

function LineGroup({
  title,
  total,
  lines,
  tone,
  actionFor,
}: {
  title: string;
  total: number;
  lines: ForecastLine[];
  tone: 'in' | 'out';
  actionFor?: (line: ForecastLine) => ReactNode;
}) {
  return (
    <div className="px-5 pt-3.5 pb-1">
      <div className="flex justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
        <span>{title}</span>
        <span className="font-mono tabular-nums">{formatBRL(total)}</span>
      </div>
      <div className="divide-y divide-slate-100">
        {lines.map((line) => {
          const action = actionFor?.(line);
          return (
            <div key={line.key} className="py-2.5">
              <div className="flex items-center justify-between gap-3">
                <span className="flex flex-wrap items-center gap-2 text-sm font-medium text-slate-900 min-w-0">
                  {line.label}
                  <KindTag kind={line.kind} text={line.tagOverride} />
                </span>
                <span
                  className={`font-mono font-semibold text-sm tabular-nums whitespace-nowrap ${
                    tone === 'in' ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {formatBRL(line.amount)}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {line.detail}
                {action && <> · {action}</>}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function StackBar({
  confirmed,
  estimated,
  color,
  height,
}: {
  confirmed: number;
  estimated: number;
  color: string;
  height: string;
}) {
  const total = confirmed + estimated;
  if (total === 0) {
    return <div className="relative w-[34%] h-0.5 rounded-t bg-slate-100" />;
  }
  return (
    <div
      className="relative w-[34%] flex flex-col-reverse rounded-t-md overflow-hidden"
      style={{ height }}
    >
      <div style={{ height: `${(confirmed / total) * 100}%`, background: color }} />
      <div style={{ height: `${(estimated / total) * 100}%`, background: hatch(color) }} />
    </div>
  );
}

function LegendSwatch({
  style,
  label,
}: {
  style: CSSProperties;
  label: string;
}) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="w-3 h-3 rounded-sm inline-block" style={style} />
      {label}
    </span>
  );
}
