//! Fotos das ordens de serviço: arquivos JPEG em
//! %APPDATA%\br.com.gestorauto.desktop\fotos. O banco guarda só o nome do arquivo.
//! As fotos já chegam comprimidas pela interface (cerca de 1600 px).

use std::fs;
use std::path::PathBuf;

use tauri::ipc::{InvokeBody, Request, Response};
use tauri::{AppHandle, Manager};

const PREFIX: &str = "foto-";
const EXTENSION: &str = ".jpg";
/// Limite de segurança por foto (as comprimidas ficam em ~300 KB).
const MAX_BYTES: usize = 15 * 1024 * 1024;

pub(crate) fn photos_dir(app: &AppHandle) -> Result<PathBuf, String> {
  let dir = app
    .path()
    .app_data_dir()
    .map_err(|e| format!("pasta de dados indisponível: {e}"))?
    .join("fotos");
  fs::create_dir_all(&dir).map_err(|e| format!("não foi possível criar a pasta de fotos: {e}"))?;
  Ok(dir)
}

/// Aceita só nomes gerados pelo próprio app (evita sair da pasta de fotos).
pub(crate) fn validate_name(file_name: &str) -> Result<(), String> {
  let ok = file_name.starts_with(PREFIX)
    && file_name.ends_with(EXTENSION)
    && file_name.len() <= 80
    && file_name
      .chars()
      .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_' || c == '.');
  if ok { Ok(()) } else { Err("nome de foto inválido".into()) }
}

/// Recebe os bytes da foto no corpo da chamada e o nome no cabeçalho `file-name`.
#[tauri::command]
pub fn save_photo(app: AppHandle, request: Request<'_>) -> Result<(), String> {
  let file_name = request
    .headers()
    .get("file-name")
    .and_then(|v| v.to_str().ok())
    .ok_or("nome da foto não informado")?
    .to_string();
  validate_name(&file_name)?;

  let InvokeBody::Raw(bytes) = request.body() else {
    return Err("conteúdo da foto inválido".into());
  };
  if bytes.is_empty() || bytes.len() > MAX_BYTES {
    return Err("foto vazia ou grande demais".into());
  }

  let dir = photos_dir(&app)?;
  let tmp = dir.join(format!("{file_name}.tmp"));
  fs::write(&tmp, bytes).map_err(|e| format!("falha ao gravar a foto: {e}"))?;
  fs::rename(&tmp, dir.join(&file_name)).map_err(|e| format!("falha ao finalizar a foto: {e}"))?;
  Ok(())
}

#[tauri::command]
pub fn read_photo(app: AppHandle, file_name: String) -> Result<Response, String> {
  validate_name(&file_name)?;
  let bytes = fs::read(photos_dir(&app)?.join(&file_name))
    .map_err(|_| "foto não encontrada".to_string())?;
  Ok(Response::new(bytes))
}

/// Apaga as fotos indicadas. Nomes inválidos ou arquivos já ausentes são ignorados.
#[tauri::command]
pub fn delete_photos(app: AppHandle, file_names: Vec<String>) -> Result<(), String> {
  let dir = photos_dir(&app)?;
  for name in file_names {
    if validate_name(&name).is_ok() {
      let _ = fs::remove_file(dir.join(name));
    }
  }
  Ok(())
}
