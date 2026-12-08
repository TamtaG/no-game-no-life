/**
 * Visual themes. Each is a set of CSS tokens in index.css, selected by
 * <html data-theme="…">. The choice is remembered on this device
 * (index.html applies it before the page draws, so there is no flash).
 */
export const THEMES = ['aurora', 'lumen', 'mission'] as const;
export type Theme = (typeof THEMES)[number];

export const DEFAULT_THEME: Theme = 'aurora';
const STORAGE_KEY = 'ngnl.theme';

/** Background color per theme, for the phone's browser bar (<meta name="theme-color">). */
const BAR_COLOR: Record<Theme, string> = { aurora: '#0B0D14', lumen: '#F5F6F8', mission: '#0E0F0F' };

export function isTheme(value: unknown): value is Theme {
  return typeof value === 'string' && (THEMES as readonly string[]).includes(value);
}

export function savedTheme(): Theme {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    if (isTheme(value)) return value;
  } catch {
    /* storage blocked: use the default */
  }
  return DEFAULT_THEME;
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BAR_COLOR[theme]);
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    /* not critical: the theme still applies for this visit */
  }
}
