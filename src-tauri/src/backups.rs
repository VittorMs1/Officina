//! Backups automáticos: arquivos JSON (mesmo formato do backup manual) em
//! %APPDATA%\br.com.gestorauto.desktop\backups, um por dia, guardando os mais recentes.

use std::fs;
use std::path::PathBuf;
use std::time::UNIX_EPOCH;

use serde::Serialize;
use tauri::{AppHandle, Manager};

const PREFIX: &str = "gestorauto-auto-";
const EXTENSION: &str = ".json";

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BackupInfo {
  file_name: String,
  size_bytes: u64,
  /// Milissegundos desde 1970 (para `new Date()` no JavaScript).
  modified_ms: u64,
}

fn backups_dir(app: &AppHandle) -> Result<PathBuf, String> {
  let dir = app
    .path()
    .app_data_dir()
    .map_err(|e| format!("pasta de dados indisponível: {e}"))?
    .join("backups");
  fs::create_dir_all(&dir).map_err(|e| format!("não foi possível criar a pasta de backups: {e}"))?;
  Ok(dir)
}

/// Aceita só nomes gerados pelo próprio app (evita sair da pasta de backups).
fn validate_name(file_name: &str) -> Result<(), String> {
  let ok = file_name.starts_with(PREFIX)
    && file_name.ends_with(EXTENSION)
    && file_name
      .chars()
      .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_' || c == '.');
  if ok { Ok(()) } else { Err("nome de backup inválido".into()) }
}

fn auto_backup_files(dir: &PathBuf) -> Result<Vec<String>, String> {
  let mut names: Vec<String> = fs::read_dir(dir)
    .map_err(|e| e.to_string())?
    .filter_map(|entry| entry.ok())
    .filter_map(|entry| entry.file_name().into_string().ok())
    .filter(|name| validate_name(name).is_ok())
    .collect();
  // Os nomes levam a data (AAAA-MM-DD), então ordem alfabética = cronológica.
  names.sort_unstable_by(|a, b| b.cmp(a));
  Ok(names)
}

/// Grava (ou atualiza) o backup do dia e apaga os excedentes.
/// Os backups de dias anteriores nunca são alterados.
/// Retorna `true` quando o arquivo do dia foi criado agora (não existia).
#[tauri::command]
pub fn save_auto_backup(
  app: AppHandle,
  file_name: String,
  contents: String,
  keep: usize,
) -> Result<bool, String> {
  validate_name(&file_name)?;
  let dir = backups_dir(&app)?;
  let path = dir.join(&file_name);
  let created = !path.exists();

  // Grava num temporário e renomeia: nunca deixa um backup pela metade.
  let tmp = dir.join(format!("{file_name}.tmp"));
  fs::write(&tmp, contents.as_bytes()).map_err(|e| format!("falha ao gravar o backup: {e}"))?;
  fs::rename(&tmp, &path).map_err(|e| format!("falha ao finalizar o backup: {e}"))?;

  for old in auto_backup_files(&dir)?.into_iter().skip(keep.max(1)) {
    let _ = fs::remove_file(dir.join(old));
  }
  Ok(created)
}

#[tauri::command]
pub fn list_auto_backups(app: AppHandle) -> Result<Vec<BackupInfo>, String> {
  let dir = backups_dir(&app)?;
  let mut out = Vec::new();
  for name in auto_backup_files(&dir)? {
    if let Ok(meta) = fs::metadata(dir.join(&name)) {
      let modified_ms = meta
        .modified()
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0);
      out.push(BackupInfo { file_name: name, size_bytes: meta.len(), modified_ms });
    }
  }
  Ok(out)
}

#[tauri::command]
pub fn read_auto_backup(app: AppHandle, file_name: String) -> Result<String, String> {
  validate_name(&file_name)?;
  let path = backups_dir(&app)?.join(file_name);
  fs::read_to_string(path).map_err(|e| format!("não foi possível ler o backup: {e}"))
}

#[tauri::command]
pub fn open_backups_folder(app: AppHandle) -> Result<(), String> {
  let dir = backups_dir(&app)?;
  #[cfg(target_os = "windows")]
  let program = "explorer";
  #[cfg(target_os = "macos")]
  let program = "open";
  #[cfg(all(not(target_os = "windows"), not(target_os = "macos")))]
  let program = "xdg-open";
  std::process::Command::new(program)
    .arg(dir)
    .spawn()
    .map_err(|e| format!("não foi possível abrir a pasta: {e}"))?;
  Ok(())
}
