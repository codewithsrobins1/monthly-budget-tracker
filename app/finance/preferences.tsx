"use client";

import { useEffect, useState, type ReactNode } from "react";

export const themes = {
  "rose-sage": { name: "Rose & Sage", swatches: ["#f0b9ca", "#a9cdb1"] },
  coast: { name: "Coast", swatches: ["#94c5c2", "#a9c5e3"] },
  "peach-plum": { name: "Peach & Plum", swatches: ["#edbaa4", "#ba99bd"] },
  fern: { name: "Fern", swatches: ["#a6b979", "#bce5cf"] },
  dusk: { name: "Dusk", swatches: ["#a4afe6", "#d5d8e5"] },
} as const;

type Theme = keyof typeof themes;
type Mode = "system" | "light" | "dark";
export type Preferences = { theme: Theme; mode: Mode; emoji: boolean };
const defaults: Preferences = { theme: "rose-sage", mode: "system", emoji: true };
const settingsKey = "budget-tracker-appearance";
const modes = ["system", "light", "dark"] as const;

const readPreferences = (): Preferences => {
  try {
    const raw = JSON.parse(localStorage.getItem(settingsKey) ?? "{}") as Partial<Preferences> | null;
    return {
      theme: raw?.theme && Object.hasOwn(themes, raw.theme) ? raw.theme : defaults.theme,
      mode: raw?.mode && modes.includes(raw.mode) ? raw.mode : defaults.mode,
      emoji: raw?.emoji !== false,
    };
  } catch {
    return defaults;
  }
};

export const usePreferences = () => {
  const [value, setValue] = useState(defaults);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setValue(readPreferences());
    setReady(true);
    const sync = (event: StorageEvent) => {
      if (event.key === settingsKey || event.key === null) setValue(readPreferences());
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  useEffect(() => {
    if (!ready) return;
    const match = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => {
      const root = document.documentElement.dataset;
      root.theme = value.theme;
      root.mode = value.mode === "system" ? (match.matches ? "dark" : "light") : value.mode;
      root.emoji = value.emoji ? "on" : "off";
    };
    update();
    match.addEventListener("change", update);
    return () => match.removeEventListener("change", update);
  }, [value, ready]);

  const change = (next: Preferences) => {
    setValue(next);
    try { localStorage.setItem(settingsKey, JSON.stringify(next)); } catch { /* The active tab still applies the choice. */ }
  };
  return { value, change };
};

export const Emoji = ({ children }: { children: ReactNode }) =>
  <span className="emoji-tile" data-emoji-icon aria-hidden="true">{children}</span>;

export const Appearance = ({ value, change }: { value: Preferences; change: (value: Preferences) => void }) => (
  <div className="dashboard-columns appearance-grid">
    <section className="finance-card">
      <fieldset>
        <legend>Mode</legend>
        <div className="mode-options">
          {modes.map((mode) => <label className="choice" key={mode}>
            <input type="radio" name="mode" checked={value.mode === mode} onChange={() => change({ ...value, mode })} /> {mode.charAt(0).toUpperCase() + mode.slice(1)}
          </label>)}
        </div>
      </fieldset>
      <fieldset>
        <legend>Color theme</legend>
        <div className="theme-options">
          {Object.entries(themes).map(([id, theme]) => <label className="choice" key={id}>
            <input type="radio" name="theme" checked={value.theme === id} onChange={() => change({ ...value, theme: id as Theme })} />
            {theme.name}
            <span className="theme-swatches" aria-hidden="true">{theme.swatches.map((color) => <span key={color} style={{ backgroundColor: color }} />)}</span>
          </label>)}
        </div>
      </fieldset>
      <fieldset>
        <legend>Icons</legend>
        <label className="choice">
          <input type="checkbox" checked={value.emoji} onChange={(event) => change({ ...value, emoji: event.target.checked })} aria-describedby="emoji-setting-hint" />
          Show emoji icons
        </label>
        <p id="emoji-setting-hint" className="muted setting-hint">Applies across this device. Labels and status indicators stay visible.</p>
      </fieldset>
    </section>
    <section className="finance-card appearance-preview">
      <h2>Preview</h2>
      <div className="finance-hero"><Emoji>💰</Emoji><div><p>Net worth</p><strong className="hero-amount">$24,480.00</strong></div></div>
      <div className="finance-row"><span className="row-label"><Emoji>🏦</Emoji>Checking</span><strong>$2,680.00</strong></div>
      <div className="finance-row"><span className="row-label"><Emoji>💳</Emoji>Debt</span><strong>$4,200.00</strong></div>
    </section>
  </div>
);
