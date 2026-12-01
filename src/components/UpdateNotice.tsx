import { useEffect, useState } from 'react';
import { Download, RefreshCw, X } from 'lucide-react';
import type { Update } from '../data/updater';

/** Delay before checking, so startup stays fast. */
const CHECK_DELAY_MS = 5000;

/**
 * Desktop only: checks for a new version shortly after opening and offers to
 * install it. Failures (offline, no release yet) are silent.
 */
export function UpdateNotice() {
  const [update, setUpdate] = useState<Update | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    const timer = window.setTimeout(() => {
      import('../data/updater')
        .then((mod) => mod.checkForUpdate())
        .then((found) => alive && setUpdate(found))
        .catch(() => {
          /* offline or no release published: try again next time */
        });
    }, CHECK_DELAY_MS);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, []);

  if (!update || dismissed) return null;

  const handleInstall = async () => {
    setInstalling(true);
    setError('');
    try {
      const mod = await import('../data/updater');
      await mod.installUpdate(update, setProgress);
    } catch {
      setInstalling(false);
      setError('Não foi possível baixar a atualização. Verifique a internet e tente de novo.');
    }
  };

  return (
    <div className="fixed bottom-4 left-4 z-[60] w-[min(360px,calc(100vw-2rem))] bg-surface border border-blue-200 rounded-xl shadow-xl overflow-hidden">
      <div className="px-4 py-3 bg-blue-50 border-b border-blue-200 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-blue-800">
          <RefreshCw className="w-4 h-4" />
          Nova versão disponível: {update.version}
        </div>
        {!installing && (
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="p-1 text-blue-700/70 hover:text-blue-900 rounded"
            aria-label="Lembrar depois"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="p-4 space-y-3">
        {update.body && (
          <p className="text-xs text-slate-600 whitespace-pre-line max-h-28 overflow-y-auto">
            {update.body}
          </p>
        )}

        {installing ? (
          <div className="space-y-1.5">
            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full bg-blue-600 transition-all ${progress === null ? 'animate-pulse w-full' : ''}`}
                style={progress === null ? undefined : { width: `${progress}%` }}
              />
            </div>
            <p className="text-[11px] text-slate-500">
              {progress === 100
                ? 'Instalando… o programa vai reabrir sozinho.'
                : 'Baixando a atualização… seus dados já foram salvos.'}
            </p>
          </div>
        ) : (
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setDismissed(true)}
              className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Depois
            </button>
            <button
              type="button"
              onClick={handleInstall}
              className="px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Atualizar agora
            </button>
          </div>
        )}

        {error && <p className="text-xs text-red-700">{error}</p>}
      </div>
    </div>
  );
}
