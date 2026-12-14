import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { cn } from '../utils';

export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'rc-theme';
export const LIGHT_THEME_COLOR = '#002046';
export const DARK_THEME_COLOR = '#10121B';

export function getStoredTheme(): ThemePreference {
  if (typeof window === 'undefined') return 'light';
  try {
    const val = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (val === 'dark' || val === 'light' || val === 'system') return val;
  } catch {
    // ignore storage errors
  }
  return 'light';
}

export function resolveTheme(pref: ThemePreference): ResolvedTheme {
  if (pref === 'dark') return 'dark';
  if (pref === 'system' && typeof window !== 'undefined') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  }
  return 'light';
}

export function applyTheme(pref: ThemePreference): ResolvedTheme {
  const resolved = resolveTheme(pref);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, pref);
    } catch {
      // ignore storage errors
    }
    const root = document.documentElement;
    root.classList.toggle('dark', resolved === 'dark');
    root.classList.toggle('light', resolved === 'light');
    root.dataset.theme = resolved;

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute(
        'content',
        resolved === 'dark' ? DARK_THEME_COLOR : LIGHT_THEME_COLOR
      );
    }
    window.dispatchEvent(
      new CustomEvent('rc-theme-change', { detail: { preference: pref, resolved } })
    );
  }
  return resolved;
}

export function useTheme() {
  const [preference, setPreferenceState] = React.useState<ThemePreference>(() =>
    getStoredTheme()
  );
  const [resolvedTheme, setResolvedTheme] = React.useState<ResolvedTheme>(() =>
    resolveTheme(getStoredTheme())
  );

  React.useEffect(() => {
    const sync = () => {
      const current = getStoredTheme();
      setPreferenceState(current);
      setResolvedTheme(resolveTheme(current));
    };

    const onThemeEvent = () => sync();
    const onStorage = (e: StorageEvent) => {
      if (e.key === THEME_STORAGE_KEY) {
        const next = getStoredTheme();
        applyTheme(next);
      }
    };
    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    const onMediaChange = () => {
      if (getStoredTheme() === 'system') {
        applyTheme('system');
      }
    };

    window.addEventListener('rc-theme-change', onThemeEvent);
    window.addEventListener('storage', onStorage);
    mql.addEventListener('change', onMediaChange);
    return () => {
      window.removeEventListener('rc-theme-change', onThemeEvent);
      window.removeEventListener('storage', onStorage);
      mql.removeEventListener('change', onMediaChange);
    };
  }, []);

  const setTheme = React.useCallback((next: ThemePreference) => {
    const res = applyTheme(next);
    setPreferenceState(next);
    setResolvedTheme(res);
  }, []);

  const toggleTheme = React.useCallback(() => {
    const next: ThemePreference = resolvedTheme === 'dark' ? 'light' : 'dark';
    setTheme(next);
  }, [resolvedTheme, setTheme]);

  return {
    preference,
    resolvedTheme,
    isDark: resolvedTheme === 'dark',
    setTheme,
    toggleTheme,
  };
}

export interface ThemeToggleProps {
  className?: string;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({ className }) => {
  const { isDark, toggleTheme } = useTheme();
  const label = isDark ? 'Switch to light theme' : 'Switch to dark theme';

  const handleToggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const root = document.documentElement;
    root.style.setProperty('--rc-reveal-x', `${Math.round(rect.left + rect.width / 2)}px`);
    root.style.setProperty('--rc-reveal-y', `${Math.round(rect.top + rect.height / 2)}px`);

    const docWithVT = document as Document & {
      startViewTransition?: (cb: () => void) => { finished: Promise<void> };
    };
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (docWithVT.startViewTransition && !prefersReduced) {
      docWithVT.startViewTransition(() => {
        toggleTheme();
      });
    } else {
      toggleTheme();
    }
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label="Switch theme"
      title={label}
      className={cn(
        'relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-btn border border-outline-variant bg-surface-card text-on-surface hover:bg-surface-container transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container',
        className
      )}
    >
      <Sun
        className={cn(
          'h-5 w-5 text-[#FFC83F] transition-all duration-300',
          isDark
            ? 'rotate-0 scale-100 opacity-100'
            : '-rotate-90 scale-0 opacity-0 absolute'
        )}
        aria-hidden="true"
      />
      <Moon
        className={cn(
          'h-5 w-5 text-primary transition-all duration-300',
          !isDark
            ? 'rotate-0 scale-100 opacity-100'
            : 'rotate-90 scale-0 opacity-0 absolute'
        )}
        aria-hidden="true"
      />
    </button>
  );
};
