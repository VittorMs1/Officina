/** Same key read by the inline script in index.html (applies the theme before React loads). */
export const THEME_STORAGE_KEY = 'gestorauto_pref_theme_v1';
const THEME_EVENT = 'gestorauto:theme';

/** 'system' follows the operating system's light/dark setting. */
export type ThemePref = 'light' | 'dark' | 'system';

const systemPrefersDark = () =>
  window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;

export function getThemePref(): ThemePref {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
  } catch {
    /* storage unavailable */
  }
  return 'system';
}

export function isDarkActive(): boolean {
  return document.documentElement.classList.contains('dark');
}

function apply(pref: ThemePref) {
  const dark = pref === 'dark' || (pref === 'system' && systemPrefersDark());
  document.documentElement.classList.toggle('dark', dark);
}

/** Saves the choice, applies it and notifies every listener (toggle, settings). */
export function setThemePref(pref: ThemePref) {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, pref);
  } catch {
    /* preference is optional */
  }
  apply(pref);
  window.dispatchEvent(new CustomEvent(THEME_EVENT));
}

/** Calls `onChange` when the theme changes here or the OS theme flips under 'system'. */
export function subscribeTheme(onChange: () => void): () => void {
  const media = window.matchMedia?.('(prefers-color-scheme: dark)');
  const onSystem = () => {
    if (getThemePref() === 'system') {
      apply('system');
      onChange();
    }
  };
  window.addEventListener(THEME_EVENT, onChange);
  media?.addEventListener?.('change', onSystem);
  return () => {
    window.removeEventListener(THEME_EVENT, onChange);
    media?.removeEventListener?.('change', onSystem);
  };
}
