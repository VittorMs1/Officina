mod backups;
mod full_backup;
mod photos;

use tauri::Manager;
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
    // Deve ser o primeiro plugin: abrir o programa de novo só traz a janela já
    // aberta para frente. Duas cópias no mesmo banco poderiam sobrescrever dados.
    .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
      if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
      }
    }))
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
      photos::save_photo,
      photos::read_photo,
      photos::delete_photos,
      full_backup::export_full_backup,
      full_backup::read_full_backup,
      full_backup::restore_full_backup_photos,
      full_backup::reveal_file,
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
