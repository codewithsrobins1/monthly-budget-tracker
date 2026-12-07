"use client";

import { useEffect, useId, useRef, useState } from "react";

import { ChevronDown, WalletCards } from "lucide-react";
import {
  applyAppearance, appearanceModes, appearanceStorageKey, defaultAppearance, getAppearanceMedia,
  persistAppearance, readAppearance, resolveAppearanceMode, type Mode, type Preferences, type ResolvedMode,
} from "../../lib/finance-appearance";
import { themes, type Theme } from "../../lib/finance-themes";
import { DecorativeIcon, accountIcons } from "./finance-icon";
import { HelpPopover } from "./help-popover";

export const usePreferences = () => {
  const [value, setValue] = useState<Preferences>(defaultAppearance);
  const [systemDark, setSystemDark] = useState(false);
  const [ready, setReady] = useState(false);
  const resolvedMode = resolveAppearanceMode(value.mode, systemDark);

  useEffect(() => {
    setValue(readAppearance());
    const media = getAppearanceMedia();
    const syncMode = () => setSystemDark(media?.matches ?? false);
    syncMode();
    setReady(true);
    const syncPreferences = (event: StorageEvent) => {
      if (event.key === appearanceStorageKey || event.key === null) setValue(readAppearance());
    };
    media?.addEventListener("change", syncMode);
    window.addEventListener("storage", syncPreferences);
    return () => {
      media?.removeEventListener("change", syncMode);
      window.removeEventListener("storage", syncPreferences);
    };
  }, []);

  useEffect(() => {
    if (ready) applyAppearance(value, resolvedMode);
  }, [ready, value, resolvedMode]);

  const change = (next: Preferences) => {
    setValue(next);
    persistAppearance(next);
  };
  return { value, resolvedMode, change };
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
      {appearanceModes.map((option) => <label className="choice" key={option} ref={mode === option ? selected : undefined}>
        <input type="radio" name="mode" checked={mode === option} onChange={() => onChange(option)} />
        {option.charAt(0).toUpperCase() + option.slice(1)}
      </label>)}
    </div>
  </fieldset>;
};

export const Appearance = ({ value, resolvedMode, change }: {
  value: Preferences; resolvedMode: ResolvedMode; change: (value: Preferences) => void;
}) => {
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
            <span className="theme-swatches" aria-hidden="true">{[theme[resolvedMode].primary, theme[resolvedMode]["primary-soft"]].map((color, index) => <span key={index} style={{ backgroundColor: color }} />)}</span>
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
