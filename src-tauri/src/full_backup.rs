//! Backup completo: um arquivo .zip com os dados (mesmo JSON do backup manual)
//! e a pasta de fotos das OS. Gravado na pasta Downloads do usuário.

use std::fs::{self, File};
use std::io::{Cursor, Read, Write};
use std::path::{Path, PathBuf};

use serde::Serialize;
use tauri::ipc::{InvokeBody, Request};
use tauri::{AppHandle, Manager};
use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, ZipArchive, ZipWriter};

use crate::photos::{photos_dir, validate_name};

const DATA_ENTRY: &str = "gestorauto-backup.json";
const PHOTOS_PREFIX: &str = "fotos/";
/// Maior JSON de dados aceito na restauração.
const MAX_DATA_BYTES: u64 = 200 * 1024 * 1024;
const MAX_PHOTO_BYTES: u64 = 15 * 1024 * 1024;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FullBackupResult {
  path: String,
  photos: usize,
  size_bytes: u64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FullBackupContents {
  data: String,
  photos: usize,
}

fn zip_err(e: impl std::fmt::Display) -> String {
  format!("falha ao gerar o backup completo: {e}")
}

/// Gera o .zip na pasta Downloads e devolve o caminho.
#[tauri::command]
pub fn export_full_backup(
  app: AppHandle,
  file_name: String,
  contents: String,
) -> Result<FullBackupResult, String> {
  let valid = file_name.starts_with("gestorauto-backup-completo-")
    && file_name.ends_with(".zip")
    && file_name.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '.');
  if !valid {
    return Err("nome de arquivo inválido".into());
  }

  let downloads = app
    .path()
    .download_dir()
    .map_err(|e| format!("pasta Downloads indisponível: {e}"))?;
  fs::create_dir_all(&downloads).map_err(zip_err)?;
  let final_path = downloads.join(&file_name);
  let tmp_path = downloads.join(format!("{file_name}.tmp"));

  let photos = write_zip(&tmp_path, &contents, &photos_dir(&app)?).map_err(|e| {
    let _ = fs::remove_file(&tmp_path);
    e
  })?;
  fs::rename(&tmp_path, &final_path).map_err(zip_err)?;

  let size_bytes = fs::metadata(&final_path).map(|m| m.len()).unwrap_or(0);
  Ok(FullBackupResult {
    path: final_path.to_string_lossy().into_owned(),
    photos,
    size_bytes,
  })
}

fn write_zip(path: &Path, contents: &str, photos: &Path) -> Result<usize, String> {
  let mut zip = ZipWriter::new(File::create(path).map_err(zip_err)?);
  let deflated = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);
  // JPEG já é comprimido: guardar sem recomprimir é mais rápido.
  let stored = SimpleFileOptions::default()
    .compression_method(CompressionMethod::Stored)
    .large_file(false);

  zip.start_file(DATA_ENTRY, deflated).map_err(zip_err)?;
  zip.write_all(contents.as_bytes()).map_err(zip_err)?;

  let mut count = 0;
  let mut names: Vec<String> = fs::read_dir(photos)
    .map_err(zip_err)?
    .filter_map(|e| e.ok())
    .filter_map(|e| e.file_name().into_string().ok())
    .filter(|n| validate_name(n).is_ok())
    .collect();
  names.sort();
  for name in names {
    let bytes = match fs::read(photos.join(&name)) {
      Ok(b) => b,
      Err(_) => continue,
    };
    zip.start_file(format!("{PHOTOS_PREFIX}{name}"), stored).map_err(zip_err)?;
    zip.write_all(&bytes).map_err(zip_err)?;
    count += 1;
  }
  zip.finish().map_err(zip_err)?;
  Ok(count)
}

fn open_archive(request: &Request<'_>) -> Result<ZipArchive<Cursor<Vec<u8>>>, String> {
  let InvokeBody::Raw(bytes) = request.body() else {
    return Err("conteúdo do arquivo inválido".into());
  };
  ZipArchive::new(Cursor::new(bytes.clone()))
    .map_err(|_| "este arquivo não é um backup completo do GestorAuto (.zip inválido)".to_string())
}

fn photo_entry_name(entry_name: &str) -> Option<&str> {
  let name = entry_name.strip_prefix(PHOTOS_PREFIX)?;
  validate_name(name).ok().map(|_| name)
}

/// Lê o .zip (bytes no corpo da chamada) e devolve os dados e quantas fotos ele tem.
/// Não grava nada.
#[tauri::command]
pub fn read_full_backup(request: Request<'_>) -> Result<FullBackupContents, String> {
  let mut archive = open_archive(&request)?;
  let photos = archive
    .file_names()
    .filter(|n| n.as_deref().is_ok_and(|n| photo_entry_name(n).is_some()))
    .count();

  let mut entry = archive
    .by_name(DATA_ENTRY)
    .map_err(|_| "este .zip não é um backup completo do GestorAuto".to_string())?;
  if entry.size() > MAX_DATA_BYTES {
    return Err("os dados do backup são grandes demais".into());
  }
  let mut data = String::new();
  entry
    .read_to_string(&mut data)
    .map_err(|_| "não foi possível ler os dados do backup".to_string())?;
  Ok(FullBackupContents { data, photos })
}

/// Copia as fotos do .zip para a pasta de fotos. Fotos que já existem são mantidas.
#[tauri::command]
pub fn restore_full_backup_photos(app: AppHandle, request: Request<'_>) -> Result<usize, String> {
  let mut archive = open_archive(&request)?;
  let dir: PathBuf = photos_dir(&app)?;
  let mut restored = 0;
  for i in 0..archive.len() {
    let mut entry = archive.by_index(i).map_err(|e| format!("backup danificado: {e}"))?;
    let Some(name) = entry
      .name()
      .ok()
      .and_then(|n| photo_entry_name(&n).map(str::to_owned))
    else {
      continue;
    };
    let target = dir.join(&name);
    if target.exists() || entry.size() > MAX_PHOTO_BYTES {
      continue;
    }
    let mut bytes = Vec::with_capacity(entry.size() as usize);
    if entry.read_to_end(&mut bytes).is_err() {
      continue;
    }
    let tmp = dir.join(format!("{name}.tmp"));
    if fs::write(&tmp, &bytes).is_ok() && fs::rename(&tmp, &target).is_ok() {
      restored += 1;
    } else {
      let _ = fs::remove_file(&tmp);
    }
  }
  Ok(restored)
}

/// Abre o Explorador de Arquivos com o backup selecionado.
#[tauri::command]
pub fn reveal_file(path: String) -> Result<(), String> {
  let path = PathBuf::from(path);
  if !path.is_file() {
    return Err("arquivo não encontrado".into());
  }
  #[cfg(target_os = "windows")]
  {
    use std::os::windows::process::CommandExt;
    std::process::Command::new("explorer")
      .raw_arg(format!("/select,\"{}\"", path.display()))
      .spawn()
      .map_err(|e| format!("não foi possível abrir a pasta: {e}"))?;
  }
  #[cfg(not(target_os = "windows"))]
  {
    let dir = path.parent().unwrap_or(&path);
    std::process::Command::new(if cfg!(target_os = "macos") { "open" } else { "xdg-open" })
      .arg(dir)
      .spawn()
      .map_err(|e| format!("não foi possível abrir a pasta: {e}"))?;
  }
  Ok(())
}
