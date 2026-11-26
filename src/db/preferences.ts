import type { UserPreferences } from '../types/research';

const PREFS_KEY = 'deepresearch_preferences_v1';

export const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'dark',
  fontFamily: 'jakarta',
  compactDensity: false,
  defaultCitationStyle: 'apa',
  preferredDiscoveryProvider: 'crossref',
  aiStyle: 'analytical',
};

export function loadPreferences(): UserPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return {
      theme: parsed.theme === 'light' ? 'light' : 'dark',
      fontFamily:
        parsed.fontFamily === 'dm-sans' ||
        parsed.fontFamily === 'inter' ||
        parsed.fontFamily === 'serif'
          ? parsed.fontFamily
          : 'jakarta',
      compactDensity: Boolean(parsed.compactDensity),
      defaultCitationStyle:
        parsed.defaultCitationStyle === 'mla' || parsed.defaultCitationStyle === 'chicago'
          ? parsed.defaultCitationStyle
          : 'apa',
      preferredDiscoveryProvider:
        parsed.preferredDiscoveryProvider === 'crossref' ||
        parsed.preferredDiscoveryProvider === 'wikipedia' ||
        parsed.preferredDiscoveryProvider === 'serper'
          ? parsed.preferredDiscoveryProvider
          : 'openalex',
      aiStyle:
        parsed.aiStyle === 'concise' || parsed.aiStyle === 'critical'
          ? parsed.aiStyle
          : 'analytical',
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function savePreferences(prefs: UserPreferences): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore quota errors on small settings
  }
}

export function applyPreferencesToDocument(prefs: UserPreferences): void {
  const root = document.documentElement;
  if (prefs.theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  root.setAttribute('data-font', prefs.fontFamily);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', prefs.theme === 'dark' ? '#0B0D12' : '#F8FAFC');
  }
}
