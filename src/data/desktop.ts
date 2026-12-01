/**
 * Desktop-only services (Tauri). Imported on demand, never in the web build.
 */

import { invoke } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { getTodayISO } from '../utils/format';
import { createBackup, flushData } from './dataStore';

/** How many daily automatic backups are kept on disk. */
export const AUTO_BACKUP_KEEP = 30;

const HOURLY = 60 * 60 * 1000;

export interface AutoBackupInfo {
  fileName: string;
  sizeBytes: number;
  modifiedMs: number;
}

/** Writes (or refreshes) today's automatic backup. Older days are never touched. */
export async function runAutoBackup(): Promise<boolean> {
  await flushData();
  return invoke<boolean>('save_auto_backup', {
    fileName: `gestorauto-auto-${getTodayISO()}.json`,
    contents: JSON.stringify(createBackup()),
    keep: AUTO_BACKUP_KEEP,
  });
}

export function listAutoBackups(): Promise<AutoBackupInfo[]> {
  return invoke<AutoBackupInfo[]>('list_auto_backups');
}

export function readAutoBackup(fileName: string): Promise<string> {
  return invoke<string>('read_auto_backup', { fileName });
}

export function openBackupsFolder(): Promise<void> {
  return invoke<void>('open_backups_folder');
}

/** "gestorauto-auto-2026-12-01(...).json" → "2026-12-01" */
export function backupDateFromName(fileName: string): string {
  return fileName.replace('gestorauto-auto-', '').slice(0, 10);
}

const SAFETY_MARK = '-antes-de-restaurar-';

/** Copies made right before a restore (kept apart from the daily copy). */
export function isSafetyBackup(fileName: string): boolean {
  return fileName.includes(SAFETY_MARK);
}

/** "…-antes-de-restaurar-1532.json" → "15:32" */
export function safetyBackupTime(fileName: string): string {
  const hhmm = fileName.split(SAFETY_MARK)[1]?.slice(0, 4) ?? '';
  return hhmm.length === 4 ? `${hhmm.slice(0, 2)}:${hhmm.slice(2)}` : '';
}

/**
 * Saves the current data under a separate name before a restore, so restoring
 * the wrong file can always be undone.
 */
export async function saveSafetyBackup(): Promise<void> {
  await flushData();
  const now = new Date();
  const hhmm = `${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
  await invoke<boolean>('save_auto_backup', {
    fileName: `gestorauto-auto-${getTodayISO()}${SAFETY_MARK}${hhmm}.json`,
    contents: JSON.stringify(createBackup()),
    keep: AUTO_BACKUP_KEEP,
  });
}

let started = false;

/**
 * Starts the background services once the data store is loaded:
 * - daily automatic backup, refreshed on open, every hour and on close;
 * - waits for pending writes before the window closes.
 */
export function startDesktopServices(): void {
  if (started) return;
  started = true;

  const backup = () =>
    runAutoBackup().catch((error) => console.error('Backup automático falhou', error));
  backup();
  window.setInterval(backup, HOURLY);

  getCurrentWindow()
    .onCloseRequested(async () => {
      // The window only closes after this resolves: save, then refresh
      // today's backup (capped so closing never hangs).
      await flushData();
      await Promise.race([
        runAutoBackup().catch(() => false),
        new Promise((resolve) => window.setTimeout(resolve, 3000)),
      ]);
    })
    .catch((error) => console.error(error));
}
