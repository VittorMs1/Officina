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

/** Writes today's automatic backup if it doesn't exist yet. */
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

/** "gestorauto-auto-2026-12-01.json" → "2026-12-01" */
export function backupDateFromName(fileName: string): string {
  return fileName.replace('gestorauto-auto-', '').replace('.json', '');
}

let started = false;

/**
 * Starts the background services once the data store is loaded:
 * - daily automatic backup (on open, then checked every hour for PCs left on);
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
      // The window only closes after this resolves.
      await flushData();
    })
    .catch((error) => console.error(error));
}
