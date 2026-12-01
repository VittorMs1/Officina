mod backups;

use tauri_plugin_sql::{Migration, MigrationKind};

/// Banco local da oficina. O arquivo fica na pasta de dados do app:
/// %APPDATA%\br.com.gestorauto.desktop\gestorauto.db
pub const DATABASE_URL: &str = "sqlite:gestorauto.db";

/// Migrações do banco. Nunca altere uma migração já publicada:
/// adicione uma nova com `version` maior.
fn migrations() -> Vec<Migration> {
  vec![Migration {
    version: 1,
    description: "cria tabela de dados chave-valor",
    sql: "CREATE TABLE IF NOT EXISTS kv (
            key        TEXT PRIMARY KEY NOT NULL,
            value      TEXT NOT NULL,
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
          );",
    kind: MigrationKind::Up,
  }]
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(
      tauri_plugin_sql::Builder::default()
        .add_migrations(DATABASE_URL, migrations())
        .build(),
    )
    .plugin(tauri_plugin_updater::Builder::new().build())
    .plugin(tauri_plugin_process::init())
    .invoke_handler(tauri::generate_handler![
      backups::save_auto_backup,
      backups::list_auto_backups,
      backups::read_auto_backup,
      backups::open_backups_folder,
    ])
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("erro ao iniciar o GestorAuto");
}
