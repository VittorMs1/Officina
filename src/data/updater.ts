/**
 * Automatic updates for the desktop app (GitHub releases, signed packages).
 * Desktop only — import on demand.
 */

import { getVersion } from '@tauri-apps/api/app';
import { relaunch } from '@tauri-apps/plugin-process';
import { check, type Update } from '@tauri-apps/plugin-updater';
import { flushData } from './dataStore';
import { runAutoBackup } from './desktop';

export type { Update };

export function getAppVersion(): Promise<string> {
  return getVersion();
}

/** Returns the pending update, or null when already on the latest version. */
export async function checkForUpdate(): Promise<Update | null> {
  return check({ timeout: 15_000 });
}

/**
 * Saves everything, takes a safety backup, then downloads and installs.
 * `onProgress` receives 0–100 (or null when the size is unknown).
 */
export async function installUpdate(
  update: Update,
  onProgress: (percent: number | null) => void
): Promise<void> {
  await flushData();
  await runAutoBackup().catch(() => false);

  let total = 0;
  let received = 0;
  await update.downloadAndInstall((event) => {
    if (event.event === 'Started') {
      total = event.data.contentLength ?? 0;
      onProgress(total ? 0 : null);
    } else if (event.event === 'Progress') {
      received += event.data.chunkLength;
      onProgress(total ? Math.min(100, Math.round((received / total) * 100)) : null);
    } else if (event.event === 'Finished') {
      onProgress(100);
    }
  });

  // On Windows the installer usually restarts the app itself.
  await relaunch();
}
