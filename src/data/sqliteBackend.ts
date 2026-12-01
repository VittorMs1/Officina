/**
 * SQLite storage for the installable (Tauri) version.
 *
 * Only imported when running inside Tauri — see main.tsx. The table is created
 * by the Rust-side migrations (src-tauri/src/lib.rs).
 */

import Database from '@tauri-apps/plugin-sql';
import type { StorageBackend } from './dataStore';

/** Must match DATABASE_URL in src-tauri/src/lib.rs. */
const DATABASE_URL = 'sqlite:gestorauto.db';

export async function createSqliteBackend(): Promise<StorageBackend> {
  const db = await Database.load(DATABASE_URL);

  return {
    kind: 'sqlite',

    async loadAll() {
      const rows = await db.select<Array<{ key: string; value: string }>>(
        'SELECT key, value FROM kv'
      );
      const out: Record<string, string> = {};
      rows.forEach((row) => {
        out[row.key] = row.value;
      });
      return out;
    },

    async set(key, rawJson) {
      await db.execute(
        `INSERT INTO kv (key, value, updated_at) VALUES ($1, $2, datetime('now'))
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
        [key, rawJson]
      );
    },

    async remove(key) {
      await db.execute('DELETE FROM kv WHERE key = $1', [key]);
    },
  };
}
