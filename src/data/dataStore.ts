/**
 * Single entry point for everything the app persists.
 *
 * All data is loaded into memory once at startup (`initDataStore`), read
 * synchronously from that cache and written back in the background through a
 * pluggable backend. Today the backend is the browser's localStorage; the
 * installable version swaps it for SQLite without touching the screens.
 */

import { downloadBlob } from '../utils/download';
import { getTodayISO } from '../utils/format';

/* -------------------------------------------------------------------------- */
/*                                    Keys                                    */
/* -------------------------------------------------------------------------- */

export const DATA_KEYS = {
  session: 'gestorauto_auth_session_v1',
  accounts: 'gestorauto_auth_accounts_v1',
  clients: 'gestorauto_data_clients_v2',
  mechanics: 'gestorauto_data_mechanics_v1',
  parts: 'gestorauto_data_parts_v2',
  partCategories: 'gestorauto_data_part_categories_v1',
  servicePresets: 'gestorauto_data_service_presets_v1',
  orders: 'gestorauto_data_orders_v2',
  finance: 'gestorauto_data_finance_v2',
  cashClosings: 'gestorauto_data_cash_closings_v1',
  workshop: 'gestorauto_data_workshop_v1',
  commission: 'gestorauto_pref_commission_v2',
  preferences: 'gestorauto_pref_system_v1',
  forecast: 'gestorauto_pref_forecast_v1',
  lastBackup: 'gestorauto_meta_last_backup_v1',
} as const;

const KEY_PREFIX = 'gestorauto_';

/**
 * Stays in localStorage only: index.html reads it before React loads so the
 * page never flashes the wrong theme. It's a per-computer preference anyway.
 */
const LOCAL_ONLY_KEYS = new Set(['gestorauto_pref_theme_v1']);

/** Never written to a backup file (device-specific). */
const NOT_IN_BACKUP = new Set<string>([
  DATA_KEYS.session,
  DATA_KEYS.lastBackup,
  ...LOCAL_ONLY_KEYS,
]);

/* -------------------------------------------------------------------------- */
/*                                  Backends                                  */
/* -------------------------------------------------------------------------- */

export interface StorageBackend {
  /** Shown to the user in Configurações > Dados do sistema. */
  kind: 'navegador' | 'sqlite';
  /** Every stored key with its raw JSON text. */
  loadAll(): Promise<Record<string, string>>;
  set(key: string, rawJson: string): Promise<void>;
  remove(key: string): Promise<void>;
}

export const localStorageBackend: StorageBackend = {
  kind: 'navegador',
  async loadAll() {
    const out: Record<string, string> = {};
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key || !key.startsWith(KEY_PREFIX) || LOCAL_ONLY_KEYS.has(key)) continue;
      const raw = window.localStorage.getItem(key);
      if (raw !== null) out[key] = raw;
    }
    return out;
  },
  async set(key, rawJson) {
    window.localStorage.setItem(key, rawJson);
  },
  async remove(key) {
    window.localStorage.removeItem(key);
  },
};

/* -------------------------------------------------------------------------- */
/*                               Cache & writes                               */
/* -------------------------------------------------------------------------- */

let backend: StorageBackend = localStorageBackend;
const cache = new Map<string, string>();
let writeQueue: Promise<void> = Promise.resolve();
const errorListeners = new Set<(error: unknown) => void>();

/** Loads every stored key into memory. Must finish before the app renders. */
export async function initDataStore(
  chosen: StorageBackend = localStorageBackend
): Promise<void> {
  backend = chosen;
  const all = await chosen.loadAll();
  cache.clear();
  Object.entries(all).forEach(([key, raw]) => cache.set(key, raw));
}

export function getBackendKind(): StorageBackend['kind'] {
  return backend.kind;
}

export function readData<T>(key: string, fallback: T): T {
  const raw = cache.get(key);
  if (raw === undefined) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/** Updates the cache immediately and persists in the background, in order. */
export function writeData(key: string, value: unknown): void {
  const raw = JSON.stringify(value);
  if (raw === undefined) return removeData(key);
  if (cache.get(key) === raw) return;
  cache.set(key, raw);
  enqueue(() => backend.set(key, raw));
}

export function removeData(key: string): void {
  if (!cache.has(key)) return;
  cache.delete(key);
  enqueue(() => backend.remove(key));
}

function enqueue(op: () => Promise<void>) {
  writeQueue = writeQueue.then(op).catch((error) => {
    errorListeners.forEach((listener) => listener(error));
  });
}

/** Resolves once every pending write reached the backend. */
export function flushData(): Promise<void> {
  return writeQueue;
}

/** Called when a background write fails (disk full, storage blocked…). */
export function onDataError(listener: (error: unknown) => void): () => void {
  errorListeners.add(listener);
  return () => errorListeners.delete(listener);
}

/* -------------------------------------------------------------------------- */
/*                                   Backup                                   */
/* -------------------------------------------------------------------------- */

export interface BackupFile {
  app: 'GestorAuto';
  formato: 1;
  criadoEm: string; // ISO datetime
  dados: Record<string, unknown>;
}

export interface BackupSummary {
  criadoEm: string;
  oficina: string;
  clientes: number;
  ordens: number;
  pecas: number;
  lancamentos: number;
}

export function createBackup(): BackupFile {
  const dados: Record<string, unknown> = {};
  cache.forEach((raw, key) => {
    if (NOT_IN_BACKUP.has(key)) return;
    try {
      dados[key] = JSON.parse(raw);
    } catch {
      /* skip corrupted entries */
    }
  });
  return {
    app: 'GestorAuto',
    formato: 1,
    criadoEm: new Date().toISOString(),
    dados,
  };
}

export function downloadBackup(): void {
  const json = JSON.stringify(createBackup(), null, 2);
  downloadBlob(
    new Blob([json], { type: 'application/json' }),
    `gestorauto-backup-${getTodayISO()}.json`
  );
  writeData(DATA_KEYS.lastBackup, new Date().toISOString());
}

/** Validates a backup file's text. Throws with a user-facing message. */
export function parseBackup(text: string): BackupFile {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('O arquivo não é um backup válido (não foi possível ler o conteúdo).');
  }
  const file = parsed as Partial<BackupFile>;
  if (!file || file.app !== 'GestorAuto' || typeof file.dados !== 'object' || !file.dados) {
    throw new Error('Este arquivo não é um backup do GestorAuto.');
  }
  if (file.formato !== 1) {
    throw new Error(
      'Este backup foi gerado por uma versão mais nova do GestorAuto. Atualize o sistema e tente de novo.'
    );
  }
  const keys = Object.keys(file.dados);
  if (keys.length === 0 || keys.some((k) => !k.startsWith(KEY_PREFIX))) {
    throw new Error('O backup está vazio ou contém dados desconhecidos.');
  }
  return file as BackupFile;
}

export function summarizeBackup(backup: BackupFile): BackupSummary {
  const count = (key: string) => {
    const v = backup.dados[key];
    return Array.isArray(v) ? v.length : 0;
  };
  const workshop = backup.dados[DATA_KEYS.workshop] as { nome?: string } | undefined;
  return {
    criadoEm: backup.criadoEm,
    oficina: workshop?.nome ?? '',
    clientes: count(DATA_KEYS.clients),
    ordens: count(DATA_KEYS.orders),
    pecas: count(DATA_KEYS.parts),
    lancamentos: count(DATA_KEYS.finance),
  };
}

/**
 * Replaces all stored data with the backup's. The current session is ended so
 * the user signs in again with the accounts from the backup. Reload the page
 * afterwards so every screen starts from the restored data.
 */
export async function restoreBackup(backup: BackupFile): Promise<void> {
  await flushData();
  const incoming = Object.keys(backup.dados).filter(
    (key) => key.startsWith(KEY_PREFIX) && !NOT_IN_BACKUP.has(key)
  );

  Array.from(cache.keys()).forEach((key) => {
    if (!NOT_IN_BACKUP.has(key) && !incoming.includes(key)) removeData(key);
  });
  incoming.forEach((key) => writeData(key, backup.dados[key]));
  removeData(DATA_KEYS.session);

  await flushData();
}

/* -------------------------------------------------------------------------- */
/*                               Backend choice                               */
/* -------------------------------------------------------------------------- */

/** True when the page is running inside the installed desktop app (Tauri). */
export function isDesktopApp(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

/** SQLite on the desktop app, localStorage on the web version. */
export async function chooseBackend(): Promise<StorageBackend> {
  if (!isDesktopApp()) return localStorageBackend;
  // Loaded on demand so the web bundle never touches the Tauri APIs.
  const { createSqliteBackend } = await import('./sqliteBackend');
  return createSqliteBackend();
}
