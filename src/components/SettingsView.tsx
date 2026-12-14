import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Check,
  Database,
  Download,
  FileArchive,
  FolderOpen,
  Loader2,
  ImagePlus,
  LucideIcon,
  Monitor,
  Moon,
  Palette,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  Trash2,
  Upload,
  Users,
  Wallet,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  AuthUser,
  Mechanic,
  Part,
  ServiceOrder,
  ServicePreset,
  SystemPreferences,
  WorkshopProfile,
} from '../types';
import { UsersSection } from './UsersSection';
import { MechanicsSection } from './MechanicsSection';
import { ServicePresetsSection } from './ServicePresetsSection';
import { formatBRL, formatDateBR, getTodayISO } from '../utils/format';
import { getThemePref, setThemePref, subscribeTheme, ThemePref } from '../utils/theme';
import { ForecastSettings } from '../utils/forecast';
import { readForecastSettings, writeForecastSettings } from './ForecastPanel';
import { WARRANTY_OPTIONS } from './OSModals';
import { ConfirmDialog } from './ConfirmDialog';
import {
  BackupFile,
  BackupSummary,
  DATA_KEYS,
  downloadBackup,
  getBackendKind,
  parseBackup,
  readData,
  restoreBackup,
  summarizeBackup,
  writeData,
} from '../data/dataStore';

export type SettingsSectionId =
  | 'oficina'
  | 'mecanicos'
  | 'servicos'
  | 'usuarios'
  | 'aparencia'
  | 'operacao'
  | 'financeiro'
  | 'sistema';

const SECTIONS: Array<{ id: SettingsSectionId; label: string; hint: string; icon: LucideIcon }> = [
  { id: 'oficina', label: 'Oficina', hint: 'Nome, contato e logo', icon: Building2 },
  { id: 'mecanicos', label: 'Mecânicos', hint: 'Cadastro da equipe técnica', icon: Wrench },
  { id: 'servicos', label: 'Serviços rápidos', hint: 'Serviços e peças em um clique', icon: Zap },
  { id: 'usuarios', label: 'Usuários', hint: 'Equipe e senhas', icon: Users },
  { id: 'aparencia', label: 'Aparência', hint: 'Tema claro ou escuro', icon: Palette },
  { id: 'operacao', label: 'Operação', hint: 'Comissão e garantia', icon: SlidersHorizontal },
  { id: 'financeiro', label: 'Financeiro', hint: 'Caixa e previsão', icon: Wallet },
  { id: 'sistema', label: 'Dados do sistema', hint: 'Backup e restauração', icon: Database },
];

interface SettingsViewProps {
  workshop: WorkshopProfile;
  onSaveWorkshop: (profile: WorkshopProfile) => void;
  mechanics: Mechanic[];
  serviceOrders: ServiceOrder[];
  onAddMechanic: (data: Omit<Mechanic, 'id'>) => void;
  onUpdateMechanic: (id: string, data: Omit<Mechanic, 'id'>) => void;
  onToggleMechanicActive: (id: string) => void;
  onDeleteMechanic: (id: string) => void;
  servicePresets: ServicePreset[];
  onChangeServicePresets: (presets: ServicePreset[]) => void;
  parts: Part[];
  commissionRate: number;
  onChangeCommissionRate: (rate: number) => void;
  preferences: SystemPreferences;
  onChangePreferences: (prefs: SystemPreferences) => void;
  onRequestResetDemo: () => void;
  currentUser: AuthUser;
  onCurrentUserUpdated: (user: AuthUser) => void;
  initialSection?: SettingsSectionId;
}

/* ------------------------------- Shared bits ------------------------------ */

const inputClass =
  'w-full px-3 py-2 text-sm bg-surface border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600';

function Card({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <section className="bg-surface border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-200">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        {description && <p className="text-xs text-slate-500 mt-0.5">{description}</p>}
      </div>
      <div className="p-6">{children}</div>
      {footer && (
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-end gap-3">
          {footer}
        </div>
      )}
    </section>
  );
}

/** One setting per row: label + help on the left, control on the right. */
function SettingRow({
  label,
  help,
  htmlFor,
  children,
}: {
  label: string;
  help: string;
  htmlFor?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="min-w-0 sm:max-w-md">
        <label htmlFor={htmlFor} className="block text-sm font-medium text-slate-900">
          {label}
        </label>
        <p className="text-xs text-slate-500 mt-0.5">{help}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function NumberSuffix({
  id,
  value,
  onChange,
  min,
  max,
  step,
  suffix,
  prefix,
  width = 'w-24',
}: {
  id: string;
  value: number;
  onChange: (n: number) => void;
  min: number;
  max?: number;
  step: number;
  suffix?: string;
  prefix?: string;
  width?: string;
}) {
  // Local text so the field can be empty while typing
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);

  const commit = (raw: string) => {
    const n = parseFloat(raw.replace(',', '.'));
    if (Number.isNaN(n)) {
      setText(String(value));
      return;
    }
    const clamped = Math.min(max ?? Infinity, Math.max(min, n));
    onChange(clamped);
    setText(String(clamped));
  };

  return (
    <div className="flex items-center gap-2">
      {prefix && <span className="text-sm text-slate-500">{prefix}</span>}
      <input
        id={id}
        type="number"
        min={min}
        max={max}
        step={step}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={(e) => commit(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit((e.target as HTMLInputElement).value);
        }}
        className={`${width} px-3 py-2 text-sm text-right font-mono tabular-nums bg-surface border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600`}
      />
      {suffix && <span className="text-sm text-slate-500 whitespace-nowrap">{suffix}</span>}
    </div>
  );
}

/* ------------------------------ Logo handling ----------------------------- */

const LOGO_MAX_SIDE = 320;
const LOGO_MAX_FILE_BYTES = 5 * 1024 * 1024;

/** Reads an image file and returns a downscaled PNG data URL (keeps storage small). */
function resizeLogo(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('decode'));
      img.onload = () => {
        const scale = Math.min(1, LOGO_MAX_SIDE / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('canvas'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/png'));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

/* -------------------------------- Sections -------------------------------- */

function WorkshopSection({
  workshop,
  onSave,
}: {
  workshop: WorkshopProfile;
  onSave: (p: WorkshopProfile) => void;
}) {
  const [form, setForm] = useState<WorkshopProfile>(workshop);
  const [error, setError] = useState('');
  useEffect(() => setForm(workshop), [workshop]);

  const dirty = JSON.stringify(form) !== JSON.stringify(workshop);
  const set =
    (field: keyof WorkshopProfile) => (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Escolha um arquivo de imagem (PNG, JPG ou SVG).');
      return;
    }
    if (file.size > LOGO_MAX_FILE_BYTES) {
      setError('A imagem é muito grande. Use um arquivo de até 5 MB.');
      return;
    }
    try {
      const logo = await resizeLogo(file);
      setForm((prev) => ({ ...prev, logo }));
      setError('');
    } catch {
      setError('Não foi possível ler essa imagem. Tente outro arquivo.');
    }
  };

  const handleSave = () => {
    if (!form.nome.trim()) {
      setError('Informe o nome da oficina.');
      return;
    }
    setError('');
    onSave({
      nome: form.nome.trim(),
      endereco: form.endereco.trim(),
      cnpj: form.cnpj.trim(),
      telefone: form.telefone.trim(),
      email: form.email.trim(),
      logo: form.logo,
    });
  };

  return (
    <div className="space-y-5">
      <Card
        title="Dados da oficina"
        description="Aparecem no recibo, no orçamento e nas mensagens de WhatsApp enviadas aos clientes."
        footer={
          <>
            {dirty && (
              <span className="mr-auto text-xs text-amber-700">Alterações não salvas</span>
            )}
            <button
              type="button"
              onClick={() => {
                setForm(workshop);
                setError('');
              }}
              disabled={!dirty}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-surface border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40"
            >
              Descartar
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={!dirty}
              className="px-5 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-40"
            >
              Salvar alterações
            </button>
          </>
        }
      >
        <div className="space-y-5">
          {error && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Logo */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="w-24 h-24 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center overflow-hidden shrink-0">
              {form.logo ? (
                <img
                  src={form.logo}
                  alt="Logo da oficina"
                  className="max-w-full max-h-full object-contain"
                />
              ) : (
                <ImagePlus className="w-7 h-7 text-slate-400" />
              )}
            </div>
            <div className="space-y-2">
              <div>
                <div className="text-sm font-medium text-slate-900">Logo</div>
                <p className="text-xs text-slate-500">
                  PNG ou JPG, de preferência com fundo transparente. Sai no topo do recibo.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <label className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-surface border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer">
                  {form.logo ? 'Trocar logo' : 'Enviar logo'}
                  <input
                    id="settings-logo"
                    type="file"
                    accept="image/*"
                    onChange={handleLogo}
                    className="sr-only"
                  />
                </label>
                {form.logo && (
                  <button
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, logo: undefined }))}
                    className="px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remover
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="settings-nome" className="block text-xs font-medium text-slate-700 mb-1">
                Nome da oficina *
              </label>
              <input
                id="settings-nome"
                type="text"
                value={form.nome}
                onChange={set('nome')}
                placeholder="Ex.: Auto Center Silva"
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="settings-endereco" className="block text-xs font-medium text-slate-700 mb-1">
                Endereço
              </label>
              <input
                id="settings-endereco"
                type="text"
                value={form.endereco}
                onChange={set('endereco')}
                placeholder="Rua, número — bairro, cidade"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="settings-cnpj" className="block text-xs font-medium text-slate-700 mb-1">
                CNPJ
              </label>
              <input
                id="settings-cnpj"
                type="text"
                value={form.cnpj}
                onChange={set('cnpj')}
                placeholder="00.000.000/0000-00"
                className={`${inputClass} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="settings-telefone" className="block text-xs font-medium text-slate-700 mb-1">
                Telefone / WhatsApp
              </label>
              <input
                id="settings-telefone"
                type="tel"
                value={form.telefone}
                onChange={set('telefone')}
                placeholder="(00) 00000-0000"
                className={`${inputClass} font-mono tabular-nums`}
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="settings-email" className="block text-xs font-medium text-slate-700 mb-1">
                E-mail
              </label>
              <input
                id="settings-email"
                type="email"
                value={form.email}
                onChange={set('email')}
                placeholder="contato@suaoficina.com.br"
                className={inputClass}
              />
            </div>
          </div>
        </div>
      </Card>

      {/* Live preview of the receipt header */}
      <Card title="Prévia no recibo" description="Assim o cabeçalho sai para o cliente.">
        <div className="theme-original rounded-lg border border-slate-200 bg-surface p-5 text-slate-900">
          {form.nome || form.logo ? (
            <div className="flex items-center gap-3">
              {form.logo && (
                <img src={form.logo} alt="" className="w-14 h-14 object-contain shrink-0" />
              )}
              <div className="min-w-0">
                <div className="text-base font-bold font-display">
                  {form.nome || 'Nome da oficina'}
                </div>
                <div className="text-xs text-slate-500 leading-relaxed">
                  {form.endereco && <p>{form.endereco}</p>}
                  {form.cnpj && <p>CNPJ: {form.cnpj}</p>}
                  {form.telefone && <p>Tel./WhatsApp: {form.telefone}</p>}
                  {form.email && <p className="break-all">{form.email}</p>}
                </div>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              Preencha o nome da oficina para ver a prévia.
            </p>
          )}
        </div>
      </Card>
    </div>
  );
}

const THEME_OPTIONS: Array<{ id: ThemePref; label: string; hint: string; icon: LucideIcon }> = [
  { id: 'light', label: 'Claro', hint: 'Fundo branco', icon: Sun },
  { id: 'dark', label: 'Escuro', hint: 'Menos brilho à noite', icon: Moon },
  { id: 'system', label: 'Automático', hint: 'Segue o Windows', icon: Monitor },
];

function AppearanceSection() {
  const [pref, setPref] = useState<ThemePref>(getThemePref);
  useEffect(() => subscribeTheme(() => setPref(getThemePref())), []);

  return (
    <Card
      title="Tema"
      description="Vale para todas as telas deste computador. O recibo impresso continua sempre branco."
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3" role="radiogroup" aria-label="Tema">
        {THEME_OPTIONS.map((opt) => {
          const active = pref === opt.id;
          const Icon = opt.icon;
          return (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setThemePref(opt.id)}
              className={`relative text-left rounded-xl border p-4 transition-colors ${
                active
                  ? 'border-blue-600 ring-2 ring-blue-600/20 bg-blue-50'
                  : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              {/* Mini preview of each theme (fixed colors on purpose) */}
              <div
                className="theme-original mb-3 h-16 rounded-lg border border-slate-200 overflow-hidden flex"
                aria-hidden="true"
              >
                {opt.id !== 'dark' && (
                  <div className="flex-1 flex bg-slate-50">
                    <div className="w-1/4 bg-slate-900" />
                    <div className="flex-1 p-2 space-y-1.5">
                      <div className="h-2 w-3/4 rounded bg-slate-300" />
                      <div className="h-6 rounded bg-surface border border-slate-200" />
                    </div>
                  </div>
                )}
                {opt.id !== 'light' && (
                  <div className="flex-1 flex bg-[#0b1120]">
                    <div className="w-1/4 bg-slate-900 border-r border-white/5" />
                    <div className="flex-1 p-2 space-y-1.5">
                      <div className="h-2 w-3/4 rounded bg-[#34425a]" />
                      <div className="h-6 rounded bg-[#131c2e] border border-[#263248]" />
                    </div>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Icon className="w-4 h-4 text-slate-500" />
                <span className="text-sm font-semibold text-slate-900">{opt.label}</span>
                {active && <Check className="w-4 h-4 text-blue-600 ml-auto" />}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">{opt.hint}</p>
            </button>
          );
        })}
      </div>
    </Card>
  );
}

function OperationSection({
  commissionRate,
  onChangeCommissionRate,
  preferences,
  onChangePreferences,
}: Pick<
  SettingsViewProps,
  'commissionRate' | 'onChangeCommissionRate' | 'preferences' | 'onChangePreferences'
>) {
  return (
    <Card
      title="Ordens de serviço"
      description="Valores usados por padrão. As alterações são salvas na hora."
    >
      <div className="divide-y divide-slate-100">
        <SettingRow
          label="Comissão dos mecânicos"
          help="Percentual sobre a mão de obra das OS fechadas. Aparece no Dashboard."
          htmlFor="settings-comissao"
        >
          <NumberSuffix
            id="settings-comissao"
            value={commissionRate}
            onChange={onChangeCommissionRate}
            min={0}
            max={100}
            step={1}
            suffix="%"
          />
        </SettingRow>
        <SettingRow
          label="Garantia padrão"
          help="Prazo já selecionado ao fechar uma OS. Pode ser trocado em cada fechamento."
          htmlFor="settings-garantia"
        >
          <select
            id="settings-garantia"
            value={preferences.garantiaPadraoDias}
            onChange={(e) =>
              onChangePreferences({
                ...preferences,
                garantiaPadraoDias: Number(e.target.value),
              })
            }
            className="w-40 px-3 py-2 text-sm bg-surface border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
          >
            {WARRANTY_OPTIONS.map((opt) => (
              <option key={opt.days} value={opt.days}>
                {opt.label}
              </option>
            ))}
          </select>
        </SettingRow>
      </div>
    </Card>
  );
}

function FinanceSection({
  preferences,
  onChangePreferences,
}: Pick<SettingsViewProps, 'preferences' | 'onChangePreferences'>) {
  const [forecast, setForecast] = useState<ForecastSettings>(readForecastSettings);
  const updateForecast = (patch: Partial<ForecastSettings>) => {
    const next = { ...forecast, ...patch };
    setForecast(next);
    writeForecastSettings(next);
  };

  return (
    <div className="space-y-5">
      <Card title="Caixa" description="As alterações são salvas na hora.">
        <div className="divide-y divide-slate-100">
          <SettingRow
            label="Saldo inicial do caixa"
            help={`Dinheiro que a oficina já tinha antes do primeiro lançamento no sistema. Hoje: ${formatBRL(
              preferences.saldoInicialCaixa
            )}.`}
            htmlFor="settings-saldo"
          >
            <NumberSuffix
              id="settings-saldo"
              value={preferences.saldoInicialCaixa}
              onChange={(n) =>
                onChangePreferences({ ...preferences, saldoInicialCaixa: n })
              }
              min={-10_000_000}
              step={0.01}
              prefix="R$"
              width="w-36"
            />
          </SettingRow>
        </div>
      </Card>

      <Card
        title="Previsão financeira"
        description="Parâmetros do card de previsão no Dashboard."
      >
        <div className="divide-y divide-slate-100">
          <SettingRow
            label="Aprovação de orçamentos"
            help="Quanto dos orçamentos em aberto entra como receita prevista."
            htmlFor="settings-aprovacao"
          >
            <NumberSuffix
              id="settings-aprovacao"
              value={forecast.approvalRate}
              onChange={(n) => updateForecast({ approvalRate: n })}
              min={0}
              max={100}
              step={5}
              suffix="%"
            />
          </SettingRow>
          <SettingRow
            label="Reposição de estoque"
            help="Ao prever compras, repor cada peça até este múltiplo do estoque mínimo."
            htmlFor="settings-repor"
          >
            <NumberSuffix
              id="settings-repor"
              value={forecast.restockMultiplier}
              onChange={(n) => updateForecast({ restockMultiplier: n })}
              min={1}
              max={5}
              step={0.5}
              suffix="× o mínimo"
            />
          </SettingRow>
        </div>
      </Card>
    </div>
  );
}

const BACKUP_STALE_DAYS = 7;

/** Desktop only: current version and manual update check. */
function UpdatesCard() {
  type UpdaterModule = typeof import('../data/updater');
  const [mod, setMod] = useState<UpdaterModule | null>(null);
  const [version, setVersion] = useState('');
  const [status, setStatus] = useState<
    | { kind: 'idle' }
    | { kind: 'checking' }
    | { kind: 'latest' }
    | { kind: 'available'; update: import('../data/updater').Update }
    | { kind: 'installing'; progress: number | null }
    | { kind: 'error'; message: string }
  >({ kind: 'idle' });

  useEffect(() => {
    let alive = true;
    import('../data/updater')
      .then(async (m) => {
        if (!alive) return;
        setMod(m);
        setVersion(await m.getAppVersion());
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const handleCheck = async () => {
    if (!mod) return;
    setStatus({ kind: 'checking' });
    try {
      const update = await mod.checkForUpdate();
      setStatus(update ? { kind: 'available', update } : { kind: 'latest' });
    } catch {
      setStatus({
        kind: 'error',
        message: 'Não foi possível verificar agora. Confira a conexão com a internet.',
      });
    }
  };

  const handleInstall = async () => {
    if (!mod || status.kind !== 'available') return;
    const { update } = status;
    setStatus({ kind: 'installing', progress: 0 });
    try {
      await mod.installUpdate(update, (progress) => setStatus({ kind: 'installing', progress }));
    } catch {
      setStatus({ kind: 'error', message: 'Não foi possível instalar a atualização. Tente de novo.' });
    }
  };

  return (
    <Card title="Versão e atualizações">
      <SettingRow
        label={version ? `GestorAuto ${version}` : 'GestorAuto'}
        help={
          status.kind === 'checking'
            ? 'Procurando atualizações…'
            : status.kind === 'latest'
              ? 'Você já está na versão mais recente.'
              : status.kind === 'available'
                ? `Versão ${status.update.version} disponível. Os dados são salvos e copiados antes de atualizar.`
                : status.kind === 'installing'
                  ? status.progress === 100
                    ? 'Instalando… o programa vai reabrir sozinho.'
                    : `Baixando… ${status.progress ?? ''}${status.progress !== null ? '%' : ''}`
                  : status.kind === 'error'
                    ? status.message
                    : 'O programa procura atualizações sozinho sempre que é aberto.'
        }
      >
        {status.kind === 'available' ? (
          <button
            type="button"
            onClick={handleInstall}
            className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Atualizar agora
          </button>
        ) : (
          <button
            type="button"
            onClick={handleCheck}
            disabled={!mod || status.kind === 'checking' || status.kind === 'installing'}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-surface border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <RefreshCw className={`w-4 h-4 ${status.kind === 'checking' ? 'animate-spin' : ''}`} />
            Verificar atualizações
          </button>
        )}
      </SettingRow>
    </Card>
  );
}

/** Desktop only: daily backups the program makes by itself. */
function AutoBackupsCard({
  onRestore,
  onError,
}: {
  onRestore: (backupText: string) => void;
  onError: (message: string) => void;
}) {
  type DesktopModule = typeof import('../data/desktop');
  const [desktop, setDesktop] = useState<DesktopModule | null>(null);
  const [backups, setBackups] = useState<Array<{ fileName: string; sizeBytes: number }> | null>(
    null
  );
  const [showAll, setShowAll] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    import('../data/desktop')
      .then(async (mod) => {
        if (!alive) return;
        setDesktop(mod);
        // Make sure today's copy exists before listing.
        await mod.runAutoBackup().catch(() => false);
        const list = await mod.listAutoBackups();
        if (alive) setBackups(list);
      })
      .catch(() => alive && setBackups([]));
    return () => {
      alive = false;
    };
  }, []);

  const handleRestore = async (fileName: string) => {
    if (!desktop || busy) return;
    setBusy(true);
    try {
      onRestore(await desktop.readAutoBackup(fileName));
    } catch {
      onError('Não foi possível abrir esse backup automático.');
    } finally {
      setBusy(false);
    }
  };

  const visible = backups ? (showAll ? backups : backups.slice(0, 5)) : [];
  const todayISO = getTodayISO();

  return (
    <Card
      title="Backups automáticos"
      description={`O programa guarda sozinho uma cópia por dia (atualizada de hora em hora e ao fechar). Ficam as últimas ${
        desktop?.AUTO_BACKUP_KEEP ?? 30
      }.`}
      footer={
        <button
          type="button"
          onClick={() =>
            desktop?.openBackupsFolder().catch(() => onError('Não foi possível abrir a pasta.'))
          }
          disabled={!desktop}
          className="px-4 py-2 text-sm font-medium text-slate-700 bg-surface border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40 inline-flex items-center gap-1.5"
        >
          <FolderOpen className="w-4 h-4" />
          Abrir pasta dos backups
        </button>
      }
    >
      {backups === null ? (
        <p className="text-sm text-slate-500">Carregando…</p>
      ) : backups.length === 0 ? (
        <p className="text-sm text-slate-500">Nenhum backup automático ainda.</p>
      ) : (
        <>
          <ul className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
            {visible.map((b) => {
              const iso = desktop?.backupDateFromName(b.fileName) ?? '';
              return (
                <li key={b.fileName} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 tabular-nums">
                      {formatDateBR(iso)}
                      {iso === todayISO && (
                        <span className="ml-2 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-1.5 py-0.5">
                          hoje
                        </span>
                      )}
                      {desktop?.isSafetyBackup(b.fileName) && (
                        <span className="ml-2 text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded px-1.5 py-0.5">
                          antes de restaurar · {desktop.safetyBackupTime(b.fileName)}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {(b.sizeBytes / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} KB
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRestore(b.fileName)}
                    disabled={busy}
                    className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-surface border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40 inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Restaurar
                  </button>
                </li>
              );
            })}
          </ul>
          {backups.length > 5 && (
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              className="mt-3 text-xs font-medium text-blue-700 hover:underline"
            >
              {showAll ? 'Mostrar menos' : `Ver todos (${backups.length})`}
            </button>
          )}
        </>
      )}
    </Card>
  );
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024)).toLocaleString('pt-BR')} KB`;
  }
  return `${(bytes / (1024 * 1024)).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`;
}

function formatDateTimeBR(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function SystemSection({ onRequestResetDemo }: Pick<SettingsViewProps, 'onRequestResetDemo'>) {
  const isDesktop = getBackendKind() === 'sqlite';
  const [lastBackup, setLastBackup] = useState(() =>
    readData<string | null>(DATA_KEYS.lastBackup, null)
  );
  const [pending, setPending] = useState<{
    backup: BackupFile;
    summary: BackupSummary;
    /** Full backup (.zip): its bytes, to copy the photos when confirmed. */
    zip?: { bytes: Uint8Array; photos: number };
  } | null>(null);
  const [restoreError, setRestoreError] = useState('');
  const [restoring, setRestoring] = useState(false);
  const [reading, setReading] = useState(false);
  const [fullBackup, setFullBackup] = useState<{
    running: boolean;
    result?: { path: string; photos: number; sizeBytes: number };
    error?: string;
  }>({ running: false });

  const handleFullBackup = async () => {
    setFullBackup({ running: true });
    try {
      const desktop = await import('../data/desktop');
      const result = await desktop.exportFullBackup();
      writeData(DATA_KEYS.lastBackup, new Date().toISOString());
      setLastBackup(new Date().toISOString());
      setFullBackup({ running: false, result });
      void desktop.revealFile(result.path).catch(() => undefined);
    } catch (err) {
      setFullBackup({
        running: false,
        error: typeof err === 'string' ? err : 'Não foi possível gerar o backup completo.',
      });
    }
  };

  const daysSinceBackup = lastBackup
    ? Math.floor((Date.now() - new Date(lastBackup).getTime()) / 86_400_000)
    : null;
  const backupIsStale = daysSinceBackup === null || daysSinceBackup >= BACKUP_STALE_DAYS;

  const handleBackup = () => {
    downloadBackup();
    setLastBackup(new Date().toISOString());
  };

  /** Validates backup text and opens the confirmation with its summary. */
  const askToRestore = (text: string, zip?: { bytes: Uint8Array; photos: number }) => {
    setRestoreError('');
    try {
      const backup = parseBackup(text);
      setPending({ backup, summary: summarizeBackup(backup), zip });
    } catch (err) {
      setRestoreError(err instanceof Error ? err.message : 'Não foi possível ler o arquivo.');
    }
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow picking the same file again
    if (!file) return;
    if (!/\.zip$/i.test(file.name)) {
      askToRestore(await file.text());
      return;
    }
    if (!isDesktop) {
      setRestoreError('O backup completo (.zip) só pode ser restaurado no programa instalado.');
      return;
    }
    setReading(true);
    setRestoreError('');
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const desktop = await import('../data/desktop');
      const { data, photos } = await desktop.readFullBackup(bytes);
      askToRestore(data, { bytes, photos });
    } catch (err) {
      setRestoreError(typeof err === 'string' ? err : 'Não foi possível ler o arquivo.');
    } finally {
      setReading(false);
    }
  };

  const handleConfirmRestore = async () => {
    if (!pending) return;
    setRestoring(true);
    try {
      if (isDesktop) {
        // Keep the current data apart so a wrong restore can be undone.
        const desktop = await import('../data/desktop');
        await desktop.saveSafetyBackup();
        if (pending.zip) await desktop.restoreFullBackupPhotos(pending.zip.bytes);
      }
      await restoreBackup(pending.backup);
      window.location.reload();
    } catch {
      setRestoring(false);
      setPending(null);
      setRestoreError('Não foi possível restaurar o backup. Nenhum dado foi perdido; tente novamente.');
    }
  };

  return (
    <div className="space-y-5">
      <Card title="Onde ficam os dados">
        <p className="text-sm text-slate-600 leading-relaxed">
          {isDesktop
            ? 'Os cadastros, OS e lançamentos ficam salvos em um banco de dados neste computador. Faça backups com frequência e guarde uma cópia fora dele (pendrive, Google Drive, e-mail).'
            : 'Os cadastros, OS e lançamentos ficam salvos neste computador, no navegador. Limpar os dados de navegação apaga tudo, então faça backups com frequência e use sempre o mesmo computador e navegador.'}
        </p>
      </Card>

      <Card
        title="Backup"
        description="Uma cópia completa dos dados em um arquivo, para guardar ou levar para outro computador."
      >
        <div className="divide-y divide-slate-100">
          <SettingRow
            label="Fazer backup agora"
            help={
              lastBackup
                ? `Último backup: ${formatDateTimeBR(lastBackup)}.`
                : 'Nenhum backup feito neste computador ainda.'
            }
          >
            <button
              type="button"
              onClick={handleBackup}
              className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              Baixar backup
            </button>
          </SettingRow>

          {isDesktop && (
            <SettingRow
              label="Backup completo (com fotos)"
              help="Um arquivo .zip com todos os dados e as fotos das OS, salvo na pasta Downloads. Ideal para guardar no pendrive ou levar para outro computador."
            >
              <button
                type="button"
                onClick={handleFullBackup}
                disabled={fullBackup.running}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-surface border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-60 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                {fullBackup.running ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <FileArchive className="w-4 h-4" />
                )}
                {fullBackup.running ? 'Gerando…' : 'Gerar backup completo'}
              </button>
            </SettingRow>
          )}

          <SettingRow
            label="Restaurar um backup"
            help={
              isDesktop
                ? 'Aceita o backup .json ou o backup completo .zip (com fotos). Substitui todos os dados atuais pelos do arquivo; antes de confirmar, você vê o que tem nele.'
                : 'Substitui todos os dados atuais pelos do arquivo. Antes de confirmar, você vê o que tem nele.'
            }
          >
            <label className="px-4 py-2 text-sm font-medium text-slate-700 bg-surface border border-slate-300 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer">
              {reading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              {reading ? 'Lendo…' : 'Escolher arquivo'}
              <input
                type="file"
                accept={isDesktop ? '.json,.zip,application/json,application/zip' : '.json,application/json'}
                onChange={handleFile}
                disabled={reading}
                className="sr-only"
              />
            </label>
          </SettingRow>
        </div>

        {backupIsStale && (
          <div className="mt-4 flex items-start gap-2.5 p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              {daysSinceBackup === null
                ? 'Recomendado: faça o primeiro backup agora e repita pelo menos uma vez por semana.'
                : `O último backup foi há ${daysSinceBackup} dias. Recomendado: pelo menos uma vez por semana.`}
            </span>
          </div>
        )}

        {fullBackup.result && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
            <span className="flex items-start gap-2 min-w-0">
              <Check className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="break-all">
                Backup completo salvo ({fullBackup.result.photos} fotos,{' '}
                {formatFileSize(fullBackup.result.sizeBytes)}): {fullBackup.result.path}
              </span>
            </span>
            <button
              type="button"
              onClick={() => {
                const path = fullBackup.result!.path;
                void import('../data/desktop').then((d) => d.revealFile(path)).catch(() => undefined);
              }}
              className="px-2.5 py-1 font-semibold text-emerald-700 bg-surface border border-emerald-300 rounded-md hover:bg-emerald-100 inline-flex items-center gap-1 whitespace-nowrap"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              Mostrar na pasta
            </button>
          </div>
        )}

        {fullBackup.error && (
          <div className="mt-4 flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{fullBackup.error}</span>
          </div>
        )}

        {restoreError && (
          <div className="mt-4 flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{restoreError}</span>
          </div>
        )}
      </Card>

      {isDesktop && <UpdatesCard />}

      {isDesktop && (
        <AutoBackupsCard
          onRestore={askToRestore}
          onError={(message) => setRestoreError(message)}
        />
      )}

      {pending && (
        <ConfirmDialog
          title="Restaurar este backup?"
          description={
            `Backup de ${formatDateTimeBR(pending.summary.criadoEm)}` +
            (pending.summary.oficina ? ` (${pending.summary.oficina})` : '') +
            `: ${pending.summary.ordens} OS, ${pending.summary.clientes} clientes, ` +
            `${pending.summary.pecas} itens de estoque e ${pending.summary.lancamentos} lançamentos` +
            (pending.zip ? `, com ${pending.zip.photos} fotos` : '') +
            '. ' +
            'Todos os dados atuais serão substituídos e você precisará entrar novamente. ' +
            (isDesktop
              ? 'Antes disso, o programa guarda uma cópia dos dados atuais em Backups automáticos (marcada "antes de restaurar").'
              : 'Se quiser, cancele e baixe um backup dos dados atuais antes.')
          }
          confirmLabel={restoring ? 'Restaurando…' : 'Substituir dados'}
          onCancel={() => !restoring && setPending(null)}
          onConfirm={() => !restoring && handleConfirmRestore()}
        />
      )}

      <section className="bg-surface border border-red-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-red-200 bg-red-50">
          <h3 className="text-sm font-semibold text-red-700">Zona de risco</h3>
        </div>
        <div className="p-6">
          <SettingRow
            label={isDesktop ? 'Apagar todos os dados' : 'Restaurar dados de exemplo'}
            help={
              isDesktop
                ? 'Apaga OS, clientes, estoque, lançamentos e fechamentos de caixa, deixando o sistema como recém-instalado. Dados da oficina, usuários e configurações são mantidos. Não dá para desfazer.'
                : 'Apaga OS, clientes, estoque, lançamentos e fechamentos de caixa e coloca os registros de exemplo no lugar. Não dá para desfazer.'
            }
          >
            <button
              type="button"
              onClick={onRequestResetDemo}
              className="px-4 py-2 text-sm font-medium text-red-700 bg-surface border border-red-300 rounded-lg hover:bg-red-50 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              {isDesktop ? <Trash2 className="w-4 h-4" /> : <RotateCcw className="w-4 h-4" />}
              {isDesktop ? 'Apagar' : 'Restaurar'}
            </button>
          </SettingRow>
        </div>
      </section>
    </div>
  );
}

/* ---------------------------------- View ---------------------------------- */

export function SettingsView(props: SettingsViewProps) {
  const [section, setSection] = useState<SettingsSectionId>(
    props.initialSection ?? 'oficina'
  );
  useEffect(() => {
    if (props.initialSection) setSection(props.initialSection);
  }, [props.initialSection]);
  const current = SECTIONS.find((s) => s.id === section) ?? SECTIONS[0];
  const hasActiveMechanics = props.mechanics.some((m) => m.ativo);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[230px_minmax(0,1fr)] gap-6 items-start">
      {/* Section menu: vertical on desktop, scrollable tabs on mobile */}
      <nav
        aria-label="Seções de configuração"
        className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible bg-surface border border-slate-200 rounded-xl p-1.5 lg:sticky lg:top-24"
      >
        {SECTIONS.map((s) => {
          const Icon = s.icon;
          const active = s.id === section;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setSection(s.id)}
              aria-current={active ? 'page' : undefined}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors whitespace-nowrap shrink-0 ${
                active ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="min-w-0">
                <span className="block text-sm font-medium">{s.label}</span>
                <span className="hidden lg:block text-[11px] text-slate-500">{s.hint}</span>
              </span>
              {((s.id === 'oficina' && !props.workshop.nome) ||
                (s.id === 'mecanicos' && !hasActiveMechanics)) && (
                <span
                  className="ml-auto w-2 h-2 rounded-full bg-amber-500"
                  aria-label="Pendente"
                />
              )}
            </button>
          );
        })}
      </nav>

      <div className="space-y-5 min-w-0">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">{current.label}</h2>
          <p className="text-sm text-slate-500">{current.hint}</p>
        </div>

        {section === 'oficina' && (
          <WorkshopSection workshop={props.workshop} onSave={props.onSaveWorkshop} />
        )}
        {section === 'mecanicos' && (
          <MechanicsSection
            mechanics={props.mechanics}
            serviceOrders={props.serviceOrders}
            defaultCommissionRate={props.commissionRate}
            onAddMechanic={props.onAddMechanic}
            onUpdateMechanic={props.onUpdateMechanic}
            onToggleActive={props.onToggleMechanicActive}
            onDeleteMechanic={props.onDeleteMechanic}
          />
        )}
        {section === 'servicos' && (
          <ServicePresetsSection
            presets={props.servicePresets}
            parts={props.parts}
            onChange={props.onChangeServicePresets}
          />
        )}
        {section === 'usuarios' && (
          <UsersSection
            currentUser={props.currentUser}
            onCurrentUserUpdated={props.onCurrentUserUpdated}
          />
        )}
        {section === 'aparencia' && <AppearanceSection />}
        {section === 'operacao' && (
          <OperationSection
            commissionRate={props.commissionRate}
            onChangeCommissionRate={props.onChangeCommissionRate}
            preferences={props.preferences}
            onChangePreferences={props.onChangePreferences}
          />
        )}
        {section === 'financeiro' && (
          <FinanceSection
            preferences={props.preferences}
            onChangePreferences={props.onChangePreferences}
          />
        )}
        {section === 'sistema' && (
          <SystemSection onRequestResetDemo={props.onRequestResetDemo} />
        )}
      </div>
    </div>
  );
}
