/**
 * Fotos das OS. Os arquivos ficam na pasta do programa (Rust, `photos.rs`);
 * a OS guarda só o nome do arquivo. Disponível apenas no programa instalado.
 */

import { invoke } from '@tauri-apps/api/core';
import type { OSPhoto, OSPhotoKind } from '../types';

/** Maior lado da foto depois de comprimida, em pixels. */
const MAX_SIDE = 1600;
const JPEG_QUALITY = 0.82;
/** Fotos por OS (evita encher o disco por engano). */
export const MAX_PHOTOS_PER_OS = 40;

export class PhotoError extends Error {}

/** Reduz a foto (celulares geram 3–5 MB) para ~200–400 KB em JPEG. */
export async function compressImage(file: Blob): Promise<Blob> {
  const name = file instanceof File ? file.name : '';
  if (/heic|heif/i.test(file.type) || /\.(heic|heif)$/i.test(name)) {
    throw new PhotoError(
      'Fotos HEIC (iPhone) não são suportadas. No iPhone, ative Ajustes → Câmera → Formatos → "Mais Compatível", ou envie a foto pelo WhatsApp.'
    );
  }
  if (!file.type.startsWith('image/')) {
    throw new PhotoError('O arquivo escolhido não é uma imagem.');
  }
  let bitmap: ImageBitmap;
  try {
    // Respeita a orientação gravada pela câmera (foto em pé continua em pé).
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new PhotoError(`Não foi possível abrir a imagem${name ? ` "${name}"` : ''}.`);
  }

  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new PhotoError('Não foi possível processar a imagem.');
  // Fundo branco para imagens com transparência (PNG).
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY)
  );
  if (!blob) throw new PhotoError('Não foi possível comprimir a imagem.');
  return blob;
}

function newPhotoFileName(): string {
  const random = Math.random().toString(36).slice(2, 8);
  return `foto-${Date.now()}-${random}.jpg`;
}

/** Comprime, grava no disco e devolve o registro da foto para a OS. */
export async function addPhoto(file: Blob, tipo: OSPhotoKind): Promise<OSPhoto> {
  const compressed = await compressImage(file);
  const arquivo = newPhotoFileName();
  const bytes = new Uint8Array(await compressed.arrayBuffer());
  await invoke('save_photo', bytes, { headers: { 'file-name': arquivo } });
  urlCache.set(arquivo, Promise.resolve(URL.createObjectURL(compressed)));
  return {
    id: arquivo.replace(/\.jpg$/, ''),
    arquivo,
    tipo,
    criadoEm: new Date().toISOString(),
  };
}

const urlCache = new Map<string, Promise<string>>();

/** Endereço para exibir a foto (`<img src>`). Lido do disco uma vez só. */
export function getPhotoUrl(arquivo: string): Promise<string> {
  let cached = urlCache.get(arquivo);
  if (!cached) {
    cached = invoke<ArrayBuffer>('read_photo', { fileName: arquivo }).then((buffer) =>
      URL.createObjectURL(new Blob([buffer], { type: 'image/jpeg' }))
    );
    // Não guarda falhas: a foto pode aparecer depois (ex.: restauração).
    cached.catch(() => urlCache.delete(arquivo));
    urlCache.set(arquivo, cached);
  }
  return cached;
}

/** Apaga os arquivos do disco. Falhas são ignoradas (no pior caso sobra um arquivo). */
export async function deletePhotoFiles(arquivos: string[]): Promise<void> {
  if (arquivos.length === 0) return;
  arquivos.forEach((arquivo) => {
    const cached = urlCache.get(arquivo);
    urlCache.delete(arquivo);
    cached?.then((url) => URL.revokeObjectURL(url)).catch(() => undefined);
  });
  try {
    await invoke('delete_photos', { fileNames: arquivos });
  } catch {
    /* ignorado */
  }
}

/** Imagens coladas (Ctrl+V) ou arrastadas. */
export function imageFilesFrom(list: DataTransferItemList | FileList | null): File[] {
  if (!list) return [];
  const files: File[] = [];
  for (let i = 0; i < list.length; i++) {
    const entry = list[i];
    const file = entry instanceof File ? entry : entry.kind === 'file' ? entry.getAsFile() : null;
    if (file && (file.type.startsWith('image/') || /\.(heic|heif)$/i.test(file.name))) {
      files.push(file);
    }
  }
  return files;
}
