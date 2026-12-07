import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  ImageOff,
  ImagePlus,
  Loader2,
  Trash2,
  X,
} from 'lucide-react';
import type { OSPhoto, OSPhotoKind } from '../types';
import { isDesktopApp } from '../data/dataStore';
import {
  MAX_PHOTOS_PER_OS,
  PhotoError,
  addPhoto,
  deletePhotoFiles,
  getPhotoUrl,
  imageFilesFrom,
} from '../data/photos';

const KIND_INFO: Record<OSPhotoKind, { title: string; hint: string }> = {
  entrada: {
    title: 'Fotos de entrada',
    hint: 'Estado do veículo ao chegar: riscos, amassados, painel (KM e combustível).',
  },
  servico: {
    title: 'Fotos do serviço',
    hint: 'Peças trocadas, antes e depois, defeitos encontrados.',
  },
};

/* -------------------------------------------------------------------------- */
/*                                Draft (modal)                               */
/* -------------------------------------------------------------------------- */

/**
 * Fotos sendo editadas no modal da OS. Arquivos novos são gravados na hora
 * (para aparecer na tela); se o modal for fechado sem salvar, são apagados.
 * Fotos já salvas que o usuário remover só são apagadas ao salvar a OS.
 */
export function useOSPhotoDraft(initial: OSPhoto[] | undefined) {
  const [fotos, setFotos] = useState<OSPhoto[]>(initial ?? []);
  const [busy, setBusy] = useState(0);
  const [error, setError] = useState('');
  const added = useRef(new Set<string>());
  const removedSaved = useRef(new Set<string>());
  const committed = useRef(false);
  const fotosRef = useRef(fotos);
  fotosRef.current = fotos;

  // Fechou sem salvar: desfaz os arquivos criados nesta edição.
  useEffect(
    () => () => {
      if (!committed.current && added.current.size > 0) {
        void deletePhotoFiles(Array.from(added.current));
        added.current.clear();
      }
    },
    []
  );

  const add = useCallback(async (files: File[], tipo: OSPhotoKind) => {
    if (files.length === 0) return;
    setError('');
    const room = MAX_PHOTOS_PER_OS - fotosRef.current.length;
    if (room <= 0) {
      setError(`Limite de ${MAX_PHOTOS_PER_OS} fotos por OS atingido.`);
      return;
    }
    const accepted = files.slice(0, room);
    if (accepted.length < files.length) {
      setError(`Limite de ${MAX_PHOTOS_PER_OS} fotos por OS: algumas não foram adicionadas.`);
    }
    setBusy((n) => n + accepted.length);
    for (const file of accepted) {
      try {
        const photo = await addPhoto(file, tipo);
        added.current.add(photo.arquivo);
        setFotos((prev) => [...prev, photo]);
      } catch (e) {
        setError(
          e instanceof PhotoError ? e.message : 'Não foi possível salvar a foto. Tente novamente.'
        );
      } finally {
        setBusy((n) => n - 1);
      }
    }
  }, []);

  const remove = useCallback((id: string) => {
    const target = fotosRef.current.find((f) => f.id === id);
    if (!target) return;
    if (added.current.has(target.arquivo)) {
      added.current.delete(target.arquivo);
      void deletePhotoFiles([target.arquivo]);
    } else {
      removedSaved.current.add(target.arquivo);
    }
    setFotos((prev) => prev.filter((f) => f.id !== id));
  }, []);

  const setCaption = useCallback((id: string, legenda: string) => {
    setFotos((prev) => prev.map((f) => (f.id === id ? { ...f, legenda } : f)));
  }, []);

  /** Chame ao salvar a OS. Devolve as fotos prontas para gravar. */
  const commit = useCallback((): OSPhoto[] | undefined => {
    committed.current = true;
    void deletePhotoFiles(Array.from(removedSaved.current));
    removedSaved.current.clear();
    added.current.clear();
    const clean = fotos.map((f) => {
      const legenda = f.legenda?.trim();
      return legenda ? { ...f, legenda } : { ...f, legenda: undefined };
    });
    return clean.length > 0 ? clean : undefined;
  }, [fotos]);

  return { fotos, busy: busy > 0, error, add, remove, setCaption, commit };
}

export type OSPhotoDraft = ReturnType<typeof useOSPhotoDraft>;

/* -------------------------------------------------------------------------- */
/*                                  Thumbnail                                 */
/* -------------------------------------------------------------------------- */

function usePhotoUrl(arquivo: string) {
  const [state, setState] = useState<{ url?: string; failed?: boolean }>({});
  useEffect(() => {
    let alive = true;
    setState({});
    getPhotoUrl(arquivo)
      .then((url) => alive && setState({ url }))
      .catch(() => alive && setState({ failed: true }));
    return () => {
      alive = false;
    };
  }, [arquivo]);
  return state;
}

function PhotoImage({
  arquivo,
  alt,
  className,
}: {
  arquivo: string;
  alt: string;
  className: string;
}) {
  const { url, failed } = usePhotoUrl(arquivo);
  if (failed) {
    return (
      <div
        className={`${className} flex flex-col items-center justify-center gap-1 bg-slate-100 text-slate-400 text-[10px] text-center`}
        title="Arquivo da foto não encontrado neste computador"
      >
        <ImageOff className="w-5 h-5" />
        Foto indisponível
      </div>
    );
  }
  if (!url) {
    return (
      <div className={`${className} flex items-center justify-center bg-slate-100`}>
        <Loader2 className="w-4 h-4 text-slate-400 animate-spin" />
      </div>
    );
  }
  return <img src={url} alt={alt} className={`${className} object-cover`} draggable={false} />;
}

/* -------------------------------------------------------------------------- */
/*                                   Lightbox                                 */
/* -------------------------------------------------------------------------- */

function PhotoLightbox({
  photos,
  startIndex,
  onClose,
}: {
  photos: OSPhoto[];
  startIndex: number;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(startIndex);
  const photo = photos[index];
  const { url, failed } = usePhotoUrl(photo?.arquivo ?? '');
  const go = useCallback(
    (delta: number) => setIndex((i) => (i + delta + photos.length) % photos.length),
    [photos.length]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      } else if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [go, onClose]);

  if (!photo) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex flex-col bg-black/90 select-none"
      onClick={onClose}
    >
      <div className="flex items-center justify-between px-5 py-3 text-white/90 text-sm">
        <span>
          {KIND_INFO[photo.tipo].title} · {index + 1} de {photos.length}
        </span>
        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-lg hover:bg-white/10"
          aria-label="Fechar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 flex items-center justify-center gap-3 px-3 min-h-0">
        {photos.length > 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              go(-1);
            }}
            className="p-3 rounded-full text-white/80 hover:bg-white/10"
            aria-label="Foto anterior"
          >
            <ChevronLeft className="w-7 h-7" />
          </button>
        )}
        <div className="flex-1 h-full flex items-center justify-center min-w-0">
          {failed ? (
            <div className="text-white/70 text-sm flex flex-col items-center gap-2">
              <ImageOff className="w-8 h-8" />
              Arquivo da foto não encontrado neste computador.
            </div>
          ) : url ? (
            <img
              src={url}
              alt={photo.legenda || KIND_INFO[photo.tipo].title}
              className="max-h-full max-w-full object-contain rounded"
              onClick={(e) => e.stopPropagation()}
            />
          ) : (
            <Loader2 className="w-6 h-6 text-white/70 animate-spin" />
          )}
        </div>
        {photos.length > 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              go(1);
            }}
            className="p-3 rounded-full text-white/80 hover:bg-white/10"
            aria-label="Próxima foto"
          >
            <ChevronRight className="w-7 h-7" />
          </button>
        )}
      </div>

      <div className="px-5 py-4 text-center text-white text-sm min-h-[3.25rem]">
        {photo.legenda}
        <span className="block text-xs text-white/50 mt-0.5">
          {new Date(photo.criadoEm).toLocaleString('pt-BR', {
            dateStyle: 'short',
            timeStyle: 'short',
          })}
        </span>
      </div>
    </div>,
    document.body
  );
}

/* -------------------------------------------------------------------------- */
/*                                Webcam capture                              */
/* -------------------------------------------------------------------------- */

/** True when the computer has at least one camera (checked once). */
let cameraCheck: Promise<boolean> | null = null;
function hasCamera(): Promise<boolean> {
  if (!cameraCheck) {
    cameraCheck = navigator.mediaDevices?.enumerateDevices
      ? navigator.mediaDevices
          .enumerateDevices()
          .then((list) => list.some((d) => d.kind === 'videoinput'))
          .catch(() => false)
      : Promise.resolve(false);
  }
  return cameraCheck;
}

function cameraErrorMessage(err: unknown): string {
  const name = err instanceof DOMException ? err.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'O acesso à câmera foi negado. Feche esta janela e tente de novo, permitindo o uso da câmera.';
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return 'Nenhuma câmera encontrada neste computador.';
  }
  if (name === 'NotReadableError') {
    return 'A câmera está sendo usada por outro programa (ex.: Teams, WhatsApp). Feche-o e tente de novo.';
  }
  return 'Não foi possível abrir a câmera.';
}

function CameraCapture({
  title,
  onCapture,
  onClose,
}: {
  title: string;
  onCapture: (file: File) => void;
  onClose: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  /** Camera asked for (empty = system default). */
  const [deviceId, setDeviceId] = useState('');
  /** Camera actually showing, for the selector. */
  const [currentId, setCurrentId] = useState('');
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [taken, setTaken] = useState(0);
  const [flash, setFlash] = useState(false);

  useEffect(() => {
    let alive = true;
    setReady(false);
    setError('');
    navigator.mediaDevices
      .getUserMedia({
        video: {
          ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      })
      .then(async (stream) => {
        if (!alive) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setReady(true);
        const list = await navigator.mediaDevices.enumerateDevices();
        if (alive) setDevices(list.filter((d) => d.kind === 'videoinput'));
        if (alive) setCurrentId(stream.getVideoTracks()[0]?.getSettings().deviceId ?? '');
      })
      .catch((err) => alive && setError(cameraErrorMessage(err)));
    return () => {
      alive = false;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [deviceId]);

  const capture = useCallback(() => {
    const video = videoRef.current;
    if (!video || !ready || !video.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')?.drawImage(video, 0, 0);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        onCapture(new File([blob], `camera-${Date.now()}.jpg`, { type: 'image/jpeg' }));
        setTaken((n) => n + 1);
        setFlash(true);
        window.setTimeout(() => setFlash(false), 150);
      },
      'image/jpeg',
      0.92
    );
  }, [onCapture, ready]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      } else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        capture();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [capture, onClose]);

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-4">
      <div className="bg-surface rounded-xl shadow-xl w-full max-w-3xl overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <Camera className="w-4 h-4 text-blue-600" />
            {title}
          </div>
          <div className="flex items-center gap-2">
            {devices.length > 1 && (
              <select
                value={currentId}
                onChange={(e) => setDeviceId(e.target.value)}
                className="max-w-[14rem] px-2 py-1 text-xs bg-surface border border-slate-300 rounded-md"
              >
                {devices.map((d, i) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label || `Câmera ${i + 1}`}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
              aria-label="Fechar câmera"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="relative bg-black aspect-video flex items-center justify-center">
          {error ? (
            <div className="text-white/80 text-sm text-center px-8 flex flex-col items-center gap-2">
              <ImageOff className="w-8 h-8" />
              {error}
            </div>
          ) : (
            <>
              <video
                ref={videoRef}
                muted
                playsInline
                className="w-full h-full object-contain"
              />
              {!ready && <Loader2 className="absolute w-6 h-6 text-white/70 animate-spin" />}
              {flash && <div className="absolute inset-0 bg-white/70" />}
            </>
          )}
        </div>

        <div className="px-5 py-3 flex items-center justify-between gap-3">
          <span className="text-xs text-slate-500">
            {taken > 0
              ? `${taken} foto${taken > 1 ? 's' : ''} adicionada${taken > 1 ? 's' : ''} à OS`
              : 'Espaço ou Enter também tiram a foto.'}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-surface border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              {taken > 0 ? 'Concluir' : 'Cancelar'}
            </button>
            <button
              type="button"
              onClick={capture}
              disabled={!ready || Boolean(error)}
              className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 inline-flex items-center gap-1.5"
            >
              <Camera className="w-4 h-4" />
              Tirar foto
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

/* -------------------------------------------------------------------------- */
/*                                Editor (modal)                              */
/* -------------------------------------------------------------------------- */

export function OSPhotoEditor({ draft }: { draft: OSPhotoDraft }) {
  const [pasteTarget, setPasteTarget] = useState<OSPhotoKind>('entrada');
  const [viewing, setViewing] = useState<number | null>(null);
  const [cameraFor, setCameraFor] = useState<OSPhotoKind | null>(null);
  const [cameraAvailable, setCameraAvailable] = useState(false);
  const { add } = draft;

  useEffect(() => {
    let alive = true;
    void hasCamera().then((ok) => alive && setCameraAvailable(ok));
    return () => {
      alive = false;
    };
  }, []);

  // Ctrl+V com uma imagem copiada (ex.: do WhatsApp Web) adiciona a foto.
  useEffect(() => {
    if (!isDesktopApp()) return;
    const onPaste = (e: ClipboardEvent) => {
      const files = imageFilesFrom(e.clipboardData?.items ?? null);
      if (files.length === 0) return;
      e.preventDefault();
      void add(files, pasteTarget);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [add, pasteTarget]);

  if (!isDesktopApp()) {
    return (
      <div className="text-xs text-slate-500 flex items-center gap-2">
        <Camera className="w-4 h-4" />
        Fotos da OS estão disponíveis apenas no programa instalado.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {(['entrada', 'servico'] as OSPhotoKind[]).map((tipo) => (
        <PhotoGroupEditor
          key={tipo}
          tipo={tipo}
          draft={draft}
          isPasteTarget={pasteTarget === tipo}
          onActivate={() => setPasteTarget(tipo)}
          onOpen={(photo) => setViewing(draft.fotos.indexOf(photo))}
          onCamera={cameraAvailable ? () => setCameraFor(tipo) : undefined}
        />
      ))}

      {(draft.busy || draft.error) && (
        <div className="text-xs">
          {draft.busy && (
            <span className="flex items-center gap-1.5 text-slate-600">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Salvando fotos…
            </span>
          )}
          {draft.error && <span className="text-red-600">{draft.error}</span>}
        </div>
      )}

      {cameraFor && (
        <CameraCapture
          title={`${KIND_INFO[cameraFor].title} · câmera`}
          onCapture={(file) => void add([file], cameraFor)}
          onClose={() => setCameraFor(null)}
        />
      )}

      {viewing !== null && viewing >= 0 && (
        <PhotoLightbox
          photos={draft.fotos}
          startIndex={viewing}
          onClose={() => setViewing(null)}
        />
      )}
    </div>
  );
}

function PhotoGroupEditor({
  tipo,
  draft,
  isPasteTarget,
  onActivate,
  onOpen,
  onCamera,
}: {
  tipo: OSPhotoKind;
  draft: OSPhotoDraft;
  isPasteTarget: boolean;
  onActivate: () => void;
  onOpen: (photo: OSPhoto) => void;
  onCamera?: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const photos = draft.fotos.filter((f) => f.tipo === tipo);
  const info = KIND_INFO[tipo];

  return (
    <div
      onMouseDown={onActivate}
      onFocusCapture={onActivate}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        onActivate();
        void draft.add(imageFilesFrom(e.dataTransfer.files), tipo);
      }}
      className={`rounded-lg border p-3 transition-colors ${
        dragging
          ? 'border-blue-500 bg-blue-50'
          : isPasteTarget
            ? 'border-blue-300 bg-surface'
            : 'border-slate-200 bg-surface'
      }`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 mb-2.5">
        <div className="text-xs font-semibold text-slate-800">
          {info.title}
          {photos.length > 0 && (
            <span className="ml-1.5 font-normal text-slate-500">({photos.length})</span>
          )}
        </div>
        <div className="text-[11px] text-slate-500">{info.hint}</div>
      </div>

      <div className="flex flex-wrap gap-3">
        {photos.map((photo) => (
          <div key={photo.id} className="w-28 space-y-1">
            <div className="relative group">
              <button
                type="button"
                onClick={() => onOpen(photo)}
                className="block w-28 h-28 rounded-lg overflow-hidden border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/40"
                title="Ampliar"
              >
                <PhotoImage
                  arquivo={photo.arquivo}
                  alt={photo.legenda || info.title}
                  className="w-full h-full"
                />
              </button>
              <button
                type="button"
                onClick={() => draft.remove(photo.id)}
                className="absolute top-1 right-1 p-1 rounded-md bg-black/60 text-white opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-red-600 transition"
                title="Remover foto"
                aria-label="Remover foto"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
            <input
              type="text"
              value={photo.legenda ?? ''}
              onChange={(e) => draft.setCaption(photo.id, e.target.value)}
              placeholder="Legenda"
              maxLength={80}
              className="w-full px-2 py-1 text-[11px] bg-surface border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>
        ))}

        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="w-28 h-28 rounded-lg border-2 border-dashed border-slate-300 text-slate-500 hover:border-blue-500 hover:text-blue-600 flex flex-col items-center justify-center gap-1.5 text-[11px] transition-colors"
        >
          <ImagePlus className="w-5 h-5" />
          Adicionar fotos
        </button>
        {onCamera && (
          <button
            type="button"
            onClick={onCamera}
            className="w-28 h-28 rounded-lg border-2 border-dashed border-slate-300 text-slate-500 hover:border-blue-500 hover:text-blue-600 flex flex-col items-center justify-center gap-1.5 text-[11px] transition-colors"
          >
            <Camera className="w-5 h-5" />
            Usar câmera
          </button>
        )}
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            void draft.add(imageFilesFrom(e.target.files), tipo);
            e.target.value = '';
          }}
        />
      </div>

      <p className="mt-2 text-[11px] text-slate-400">
        Arraste fotos para cá{isPasteTarget ? ' ou cole com Ctrl+V' : ''}.
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                               Gallery (view only)                          */
/* -------------------------------------------------------------------------- */

export function OSPhotoGallery({ fotos }: { fotos: OSPhoto[] | undefined }) {
  const [viewing, setViewing] = useState<number | null>(null);
  if (!fotos || fotos.length === 0 || !isDesktopApp()) return null;

  return (
    <div className="space-y-2">
      {(['entrada', 'servico'] as OSPhotoKind[]).map((tipo) => {
        const group = fotos.filter((f) => f.tipo === tipo);
        if (group.length === 0) return null;
        return (
          <div key={tipo}>
            <div className="text-xs font-semibold text-slate-800 mb-1.5">
              {KIND_INFO[tipo].title} ({group.length})
            </div>
            <div className="flex flex-wrap gap-2">
              {group.map((photo) => (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => setViewing(fotos.indexOf(photo))}
                  className="w-20 h-20 rounded-lg overflow-hidden border border-slate-200 hover:ring-2 hover:ring-blue-600/40 focus:outline-none focus:ring-2 focus:ring-blue-600/40"
                  title={photo.legenda || 'Ampliar'}
                >
                  <PhotoImage
                    arquivo={photo.arquivo}
                    alt={photo.legenda || KIND_INFO[tipo].title}
                    className="w-full h-full"
                  />
                </button>
              ))}
            </div>
          </div>
        );
      })}
      {viewing !== null && (
        <PhotoLightbox photos={fotos} startIndex={viewing} onClose={() => setViewing(null)} />
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                 Print layout                               */
/* -------------------------------------------------------------------------- */

/** Photos laid out for the printed receipt / entry term (3 per row). */
export function PrintPhotoGrid({ fotos, title }: { fotos: OSPhoto[]; title: string }) {
  if (fotos.length === 0) return null;
  const groups = (['entrada', 'servico'] as OSPhotoKind[])
    .map((tipo) => ({ tipo, items: fotos.filter((f) => f.tipo === tipo) }))
    .filter((g) => g.items.length > 0);
  return (
    <div className="space-y-3">
      <h3 className="text-xs font-semibold text-slate-500">{title}</h3>
      {groups.map(({ tipo, items }) => (
        <div key={tipo} className="space-y-1.5">
          {groups.length > 1 && (
            <div className="text-[11px] font-semibold text-slate-700">{KIND_INFO[tipo].title}</div>
          )}
          <div className="grid grid-cols-3 gap-3">
            {items.map((photo) => (
              <figure key={photo.id} className="break-inside-avoid">
                <PhotoImage
                  arquivo={photo.arquivo}
                  alt={photo.legenda || KIND_INFO[tipo].title}
                  className="w-full aspect-[4/3] rounded border border-slate-200"
                />
                {photo.legenda && (
                  <figcaption className="mt-1 text-[10px] text-slate-600 leading-tight">
                    {photo.legenda}
                  </figcaption>
                )}
              </figure>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
