export type SurfaceThemeId = 'onyx' | 'midnight' | 'carbon' | 'emerald' | 'porcelain';
export type CornerStyle = 'sharp' | 'balanced' | 'plush';
export type ColorMode = 'dark' | 'light';

export interface ThemeSettings {
  mode: ColorMode;
  surface: SurfaceThemeId;
  lastDarkSurface: Exclude<SurfaceThemeId, 'porcelain'>;
  accentHex: string;
  cornerStyle: CornerStyle;
  ambientGlow: boolean;
}

export const THEME_STORAGE_KEY = 'align_theme_v1';

export const DEFAULT_THEME: ThemeSettings = {
  mode: 'dark',
  surface: 'onyx',
  lastDarkSurface: 'onyx',
  accentHex: '#f4ff2b',
  cornerStyle: 'balanced',
  ambientGlow: true,
};

export interface AccentPreset {
  id: string;
  name: string;
  hex: string;
}

export const ACCENT_PRESETS: AccentPreset[] = [
  { id: 'lemon', name: 'Volt Lemon', hex: '#f4ff2b' },
  { id: 'gold', name: 'Champagne Gold', hex: '#f5c869' },
  { id: 'cyan', name: 'Electric Cyan', hex: '#22e4ff' },
  { id: 'emerald', name: 'Emerald Pulse', hex: '#34d399' },
  { id: 'coral', name: 'Crimson Rose', hex: '#ff5277' },
  { id: 'violet', name: 'Royal Violet', hex: '#a855f7' },
  { id: 'platinum', name: 'Pure Platinum', hex: '#f4f4f5' },
];

export interface SurfacePreset {
  id: SurfaceThemeId;
  name: string;
  tagline: string;
  isLight: boolean;
  previewBg: string;
  previewCard: string;
  vars: Record<string, string>;
}

export const SURFACE_PRESETS: SurfacePreset[] = [
  {
    id: 'onyx',
    name: 'Black Onyx',
    tagline: 'Signature metallic black lacquer',
    isLight: false,
    previewBg: '#030304',
    previewCard: '#121113',
    vars: {
      '--bg-void': '#030304',
      '--bg-surface': '#0a0a0b',
      '--bg-elevated': '#121113',
      '--bg-card-hover': '#19181b',
      '--border-subtle': 'rgba(255, 250, 235, 0.095)',
      '--border-strong': 'rgba(255, 250, 235, 0.19)',
      '--metal-surface':
        'linear-gradient(148deg, #181719 0%, #0b0b0c 32%, #121113 58%, #050506 100%)',
      '--ink-primary': '#ffffff',
      '--ink-secondary': '#a8a8b5',
      '--ink-muted': '#6e6e7c',
    },
  },
  {
    id: 'midnight',
    name: 'Midnight Navy',
    tagline: 'Deep obsidian sapphire finish',
    isLight: false,
    previewBg: '#040711',
    previewCard: '#111930',
    vars: {
      '--bg-void': '#040711',
      '--bg-surface': '#0a1020',
      '--bg-elevated': '#111930',
      '--bg-card-hover': '#18223f',
      '--border-subtle': 'rgba(186, 210, 255, 0.11)',
      '--border-strong': 'rgba(186, 210, 255, 0.24)',
      '--metal-surface':
        'linear-gradient(148deg, #16203b 0%, #0b1123 36%, #101830 64%, #060914 100%)',
      '--ink-primary': '#f5f8ff',
      '--ink-secondary': '#9fb0d0',
      '--ink-muted': '#68799b',
    },
  },
  {
    id: 'carbon',
    name: 'Carbon Slate',
    tagline: 'Brushed titanium graphite',
    isLight: false,
    previewBg: '#0c0d10',
    previewCard: '#1c1f26',
    vars: {
      '--bg-void': '#0c0d10',
      '--bg-surface': '#14161b',
      '--bg-elevated': '#1c1f26',
      '--bg-card-hover': '#242832',
      '--border-subtle': 'rgba(255, 255, 255, 0.1)',
      '--border-strong': 'rgba(255, 255, 255, 0.22)',
      '--metal-surface':
        'linear-gradient(148deg, #242832 0%, #16181e 36%, #1d2028 64%, #101217 100%)',
      '--ink-primary': '#ffffff',
      '--ink-secondary': '#b4bac6',
      '--ink-muted': '#7a8190',
    },
  },
  {
    id: 'emerald',
    name: 'Obsidian Forest',
    tagline: 'Velvet dark emerald lacquer',
    isLight: false,
    previewBg: '#040a08',
    previewCard: '#10201a',
    vars: {
      '--bg-void': '#040a08',
      '--bg-surface': '#091410',
      '--bg-elevated': '#10201a',
      '--bg-card-hover': '#162b23',
      '--border-subtle': 'rgba(180, 255, 224, 0.1)',
      '--border-strong': 'rgba(180, 255, 224, 0.22)',
      '--metal-surface':
        'linear-gradient(148deg, #152b22 0%, #0a1611 36%, #0f2019 64%, #050c09 100%)',
      '--ink-primary': '#f3fff9',
      '--ink-secondary': '#9bbdb0',
      '--ink-muted': '#648578',
    },
  },
  {
    id: 'porcelain',
    name: 'Porcelain Light',
    tagline: 'Crisp studio alabaster',
    isLight: true,
    previewBg: '#f4f4f0',
    previewCard: '#ffffff',
    vars: {
      '--bg-void': '#f4f4f0',
      '--bg-surface': '#ffffff',
      '--bg-elevated': '#ecece6',
      '--bg-card-hover': '#e5e5dd',
      '--border-subtle': 'rgba(15, 15, 20, 0.1)',
      '--border-strong': 'rgba(15, 15, 20, 0.22)',
      '--metal-surface':
        'linear-gradient(148deg, #ffffff 0%, #f7f7f3 40%, #efefea 100%)',
      '--ink-primary': '#0c0d10',
      '--ink-secondary': '#4b4d57',
      '--ink-muted': '#787a86',
    },
  },
];

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return { r: 244, g: 255, b: 43 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function adjustHex(hex: string, amount: number): string {
  const { r, g, b } = hexToRgb(hex);
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  const nr = clamp(r + amount);
  const ng = clamp(g + amount);
  const nb = clamp(b + amount);
  return `#${[nr, ng, nb].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

function getContrastInk(hex: string): string {
  const { r, g, b } = hexToRgb(hex);
  // Perceptual luminance
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.56 ? '#050507' : '#ffffff';
}

/**
 * Computes a rich, WCAG-AA legible accent text color for Light Mode
 * while preserving the user's exact chosen hue.
 */
function getLightModeAccentText(hex: string): string {
  const { r, g, b } = hexToRgb(hex);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  // Near-achromatic light colors (e.g. Pure Platinum) -> crisp obsidian ink
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  if (maxC - minC < 18 && lum > 0.55) {
    return '#18181b';
  }
  if (lum <= 0.44) {
    return hex;
  }
  // Scale RGB down to target perceptual luminance ~0.36 for crisp contrast on white
  const factor = Math.max(0.32, Math.min(0.62, 0.36 / Math.max(0.01, lum)));
  const nr = Math.round(r * factor);
  const ng = Math.round(g * factor);
  const nb = Math.round(b * factor);
  return `#${[nr, ng, nb].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

export function loadThemeSettings(): ThemeSettings {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ThemeSettings>;
      const validSurface = SURFACE_PRESETS.some((s) => s.id === parsed.surface)
        ? (parsed.surface as SurfaceThemeId)
        : DEFAULT_THEME.surface;
      const validMode: ColorMode =
        parsed.mode === 'light' || parsed.mode === 'dark'
          ? parsed.mode
          : validSurface === 'porcelain'
          ? 'light'
          : 'dark';
      const validLastDark: Exclude<SurfaceThemeId, 'porcelain'> =
        parsed.lastDarkSurface === 'onyx' ||
        parsed.lastDarkSurface === 'midnight' ||
        parsed.lastDarkSurface === 'carbon' ||
        parsed.lastDarkSurface === 'emerald'
          ? parsed.lastDarkSurface
          : validSurface !== 'porcelain'
          ? validSurface
          : 'onyx';
      const validCorner: CornerStyle =
        parsed.cornerStyle === 'sharp' ||
        parsed.cornerStyle === 'balanced' ||
        parsed.cornerStyle === 'plush'
          ? parsed.cornerStyle
          : DEFAULT_THEME.cornerStyle;
      const validHex =
        typeof parsed.accentHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.accentHex)
          ? parsed.accentHex
          : DEFAULT_THEME.accentHex;
      return {
        mode: validMode,
        surface: validMode === 'light' ? 'porcelain' : validLastDark,
        lastDarkSurface: validLastDark,
        accentHex: validHex,
        cornerStyle: validCorner,
        ambientGlow:
          typeof parsed.ambientGlow === 'boolean'
            ? parsed.ambientGlow
            : DEFAULT_THEME.ambientGlow,
      };
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_THEME;
}

export function saveThemeSettings(settings: ThemeSettings): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

export function applyThemeSettings(settings: ThemeSettings): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;

  const surfacePreset =
    SURFACE_PRESETS.find((s) => s.id === settings.surface) || SURFACE_PRESETS[0];

  Object.entries(surfacePreset.vars).forEach(([key, val]) => {
    root.style.setProperty(key, val);
  });

  // Preserve exact selected accent hex on --lemon, while computing smart contrast & light-mode text
  const { r, g, b } = hexToRgb(settings.accentHex);
  const accentText = surfacePreset.isLight
    ? getLightModeAccentText(settings.accentHex)
    : settings.accentHex;
  const { r: tr, g: tg, b: tb } = hexToRgb(accentText);

  root.style.setProperty('--lemon', settings.accentHex);
  root.style.setProperty('--accent-text', accentText);
  root.style.setProperty('--lemon-bright', adjustHex(settings.accentHex, 26));
  root.style.setProperty('--lemon-deep', adjustHex(settings.accentHex, -30));
  root.style.setProperty(
    '--lemon-tint',
    surfacePreset.isLight ? `rgba(${tr}, ${tg}, ${tb}, 0.10)` : `rgba(${r}, ${g}, ${b}, 0.11)`
  );
  root.style.setProperty(
    '--lemon-tint-strong',
    surfacePreset.isLight ? `rgba(${tr}, ${tg}, ${tb}, 0.16)` : `rgba(${r}, ${g}, ${b}, 0.2)`
  );
  root.style.setProperty(
    '--lemon-border',
    surfacePreset.isLight ? `rgba(${tr}, ${tg}, ${tb}, 0.36)` : `rgba(${r}, ${g}, ${b}, 0.44)`
  );
  root.style.setProperty(
    '--lemon-glow',
    surfacePreset.isLight
      ? `0 6px 20px rgba(${tr}, ${tg}, ${tb}, 0.18)`
      : `0 0 26px rgba(${r}, ${g}, ${b}, 0.3)`
  );
  root.style.setProperty('--ink-on-lemon', getContrastInk(settings.accentHex));

  // Semantic glass & elevation tokens for both dark & light surfaces
  root.style.setProperty(
    '--glass-chip-bg',
    surfacePreset.isLight ? 'rgba(15, 18, 28, 0.05)' : 'rgba(0, 0, 0, 0.45)'
  );
  root.style.setProperty(
    '--glass-subtle-bg',
    surfacePreset.isLight ? 'rgba(15, 18, 28, 0.04)' : 'rgba(255, 255, 255, 0.05)'
  );
  root.style.setProperty(
    '--shadow-card',
    surfacePreset.isLight
      ? '0 10px 30px rgba(15, 23, 42, 0.06), 0 1px 2px rgba(15, 23, 42, 0.04)'
      : '0 22px 54px rgba(0, 0, 0, 0.55)'
  );

  // Corner geometry
  if (settings.cornerStyle === 'sharp') {
    root.style.setProperty('--radius-sm', '6px');
    root.style.setProperty('--radius-md', '10px');
    root.style.setProperty('--radius-lg', '14px');
    root.style.setProperty('--radius-xl', '18px');
  } else if (settings.cornerStyle === 'plush') {
    root.style.setProperty('--radius-sm', '14px');
    root.style.setProperty('--radius-md', '20px');
    root.style.setProperty('--radius-lg', '26px');
    root.style.setProperty('--radius-xl', '32px');
  } else {
    root.style.setProperty('--radius-sm', '10px');
    root.style.setProperty('--radius-md', '15px');
    root.style.setProperty('--radius-lg', '20px');
    root.style.setProperty('--radius-xl', '26px');
  }

  root.dataset.surface = settings.surface;
  root.dataset.themeMode = surfacePreset.isLight ? 'light' : 'dark';
  root.dataset.glow = settings.ambientGlow ? 'on' : 'off';

  // Update PWA theme-color meta tag
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute('content', surfacePreset.previewBg);
  }
}
