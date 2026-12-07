import { defaultTheme, themes, type Theme } from "./finance-themes";

export const appearanceStorageKey = "budget-tracker-appearance";
export const appearanceMediaQuery = "(prefers-color-scheme: dark)";
export const appearanceModes = ["system", "light", "dark"] as const;
export type Mode = typeof appearanceModes[number];
export type ResolvedMode = Exclude<Mode, "system">;
export type Preferences = { theme: Theme; mode: Mode; emoji: boolean };

export const defaultAppearance = { theme: defaultTheme, mode: "system", emoji: true } as const satisfies Preferences;
export const appearanceFallbackColor = themes[defaultAppearance.theme].light.canvas;

const themeIds = Object.keys(themes);
const legacyThemes = {
  fern: "forest-ivory",
  coast: "midnight-champagne",
  "peach-plum": "espresso-sand",
  dusk: "graphite-porcelain",
} as const satisfies Record<string, Theme>;

const record = (value: unknown): Partial<Record<keyof Preferences, unknown>> =>
  value && typeof value === "object" ? value : {};

const legacyTheme = (theme: unknown): Theme | undefined => typeof theme === "string" && Object.hasOwn(legacyThemes, theme)
  ? legacyThemes[theme as keyof typeof legacyThemes] : undefined;

export const normalizeAppearance = (value: unknown): Preferences => {
  const { theme, mode, emoji } = record(value);
  return {
    theme: typeof theme === "string" && themeIds.includes(theme) ? theme as Theme : legacyTheme(theme) ?? defaultAppearance.theme,
    mode: mode === "light" || mode === "dark" ? mode : defaultAppearance.mode,
    emoji: typeof emoji === "boolean" ? emoji : defaultAppearance.emoji,
  };
};

export const persistAppearance = (value: Preferences) => {
  try { window.localStorage.setItem(appearanceStorageKey, JSON.stringify(value)); } catch { /* Keep the current tab usable. */ }
};

export const readAppearance = (): Preferences => {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(appearanceStorageKey) ?? "null");
    const normalized = normalizeAppearance(value);
    if (legacyTheme(record(value).theme)) persistAppearance(normalized);
    return normalized;
  } catch {
    return defaultAppearance;
  }
};

export const getAppearanceMedia = () => {
  try { return window.matchMedia(appearanceMediaQuery); } catch { return null; }
};

export const resolveAppearanceMode = (mode: Mode, systemDark: boolean): ResolvedMode =>
  mode === "system" ? (systemDark ? "dark" : "light") : mode;

export const applyAppearance = (value: Preferences, mode: ResolvedMode) => {
  const root = document.documentElement.dataset;
  root.theme = value.theme;
  root.mode = mode;
  root.emoji = value.emoji ? "on" : "off";
};

const bootstrapConfig = JSON.stringify({
  storageKey: appearanceStorageKey, mediaQuery: appearanceMediaQuery, modes: appearanceModes,
  themeIds, legacyThemes, defaults: defaultAppearance,
}).replace(/</g, "\\u003c");

// Only fixed module data is embedded. Saved values are validated before touching the DOM.
export const appearanceBootstrap = `(() => {
  const config = ${bootstrapConfig};
  let saved = {};
  try {
    const parsed = JSON.parse(window.localStorage.getItem(config.storageKey) || "null");
    if (parsed && typeof parsed === "object") saved = parsed;
  } catch {}
  const migrated = typeof saved.theme === "string" && Object.prototype.hasOwnProperty.call(config.legacyThemes, saved.theme)
    ? config.legacyThemes[saved.theme] : null;
  const theme = config.themeIds.includes(saved.theme) ? saved.theme : migrated || config.defaults.theme;
  const mode = config.modes.includes(saved.mode) ? saved.mode : config.defaults.mode;
  const emoji = typeof saved.emoji === "boolean" ? saved.emoji : config.defaults.emoji;
  if (migrated) {
    try { window.localStorage.setItem(config.storageKey, JSON.stringify({ theme, mode, emoji })); } catch {}
  }
  let resolved = mode;
  if (resolved === "system") {
    resolved = "light";
    try { if (window.matchMedia(config.mediaQuery).matches) resolved = "dark"; } catch {}
  }
  const root = document.documentElement.dataset;
  root.theme = theme;
  root.mode = resolved;
  root.emoji = emoji ? "on" : "off";
})();`;
