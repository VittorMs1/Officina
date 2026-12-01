import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { isDarkActive, setThemePref, subscribeTheme } from '../utils/theme';

/** Quick light/dark switch in the top bar (Configurações also offers "Automático"). */
export function ThemeToggle() {
  const [isDark, setIsDark] = useState(isDarkActive);

  useEffect(() => subscribeTheme(() => setIsDark(isDarkActive())), []);

  const label = isDark ? 'Mudar para tema claro' : 'Mudar para tema escuro';

  return (
    <button
      type="button"
      onClick={() => setThemePref(isDark ? 'light' : 'dark')}
      className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
      title={label}
      aria-label={label}
    >
      {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
    </button>
  );
}
