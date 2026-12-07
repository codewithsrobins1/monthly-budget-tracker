"use client";

import { useEffect, useId, useRef, useState } from "react";

import { ChevronDown, WalletCards } from "lucide-react";
import { DecorativeIcon, accountIcons } from "./finance-icon";
import { HelpPopover } from "./help-popover";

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

const ModeOptions = ({ mode, onChange }: { mode: Mode; onChange: (mode: Mode) => void }) => {
  const track = useRef<HTMLDivElement>(null);
  const selected = useRef<HTMLLabelElement>(null);

  useEffect(() => {
    const carousel = track.current;
    const choice = selected.current;
    if (!carousel || !choice) return;
    const center = () => {
      if (carousel.scrollWidth <= carousel.clientWidth) return;
      const offset = choice.getBoundingClientRect().left - carousel.getBoundingClientRect().left;
      carousel.scrollTo({ left: carousel.scrollLeft + offset - (carousel.clientWidth - choice.offsetWidth) / 2 });
    };
    center();
    const resize = new ResizeObserver(center);
    resize.observe(carousel);
    return () => resize.disconnect();
  }, [mode]);

  return <fieldset aria-labelledby="appearance-mode-label">
    <legend className="setting-legend">
      <span id="appearance-mode-label">Mode</span>
      <HelpPopover label="Mode help">
        <span className="mode-touch-help">Swipe to browse. Tap a mode to select it.</span>
        <span className="mode-desktop-help">Choose System to follow your device, or select Light or Dark.</span>
      </HelpPopover>
    </legend>
    <div className="mode-options" ref={track}>
      {modes.map((option) => <label className="choice" key={option} ref={mode === option ? selected : undefined}>
        <input type="radio" name="mode" checked={mode === option} onChange={() => onChange(option)} />
        {option.charAt(0).toUpperCase() + option.slice(1)}
      </label>)}
    </div>
  </fieldset>;
};

export const Appearance = ({ value, change }: { value: Preferences; change: (value: Preferences) => void }) => {
  const [showPreview, setShowPreview] = useState(false);
  const previewId = useId();
  const previewTitleId = useId();

  return <div className="appearance-layout">
    <button type="button" className="button secondary preview-toggle" aria-expanded={showPreview} aria-controls={previewId}
      onClick={() => setShowPreview((open) => !open)}>
      {showPreview ? "Close Preview" : "Open Preview"}<ChevronDown size={18} aria-hidden="true" />
    </button>
    <section className="finance-card appearance-preview" id={previewId} aria-labelledby={previewTitleId} hidden={!showPreview}>
      <h2 id={previewTitleId}>Preview</h2>
      <div className="finance-hero"><DecorativeIcon icon={WalletCards} /><div><p>Net worth</p><strong className="hero-amount">$24,480.00</strong></div></div>
      <div className="finance-row"><span className="row-label"><DecorativeIcon icon={accountIcons.Checking} />Checking</span><strong>$2,680.00</strong></div>
      <div className="finance-row"><span className="row-label"><DecorativeIcon icon={accountIcons.Debt} />Debt</span><strong>$4,200.00</strong></div>
    </section>
    <section className="finance-card appearance-controls" aria-label="Appearance settings">
      <ModeOptions mode={value.mode} onChange={(mode) => change({ ...value, mode })} />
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
      <fieldset aria-labelledby="appearance-icons-label">
        <legend className="setting-legend">
          <span id="appearance-icons-label">Icons</span>
          <HelpPopover label="Icons help">Applies across this device. Navigation, labels, and status indicators stay visible.</HelpPopover>
        </legend>
        <label className="choice">
          <input type="checkbox" checked={value.emoji} onChange={(event) => change({ ...value, emoji: event.target.checked })} />
          Show decorative icons
        </label>
      </fieldset>
    </section>
  </div>;
};
