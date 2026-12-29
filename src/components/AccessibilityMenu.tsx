"use client";

import React, { useEffect, useRef, useState } from "react";
import { Accessibility, Check, Type, Eye, ZapOff, RotateCcw } from "lucide-react";

type TextScale = "normal" | "lg" | "xl";

const STORAGE_KEY = "parivargov_a11y_prefs_v1";

interface A11yPrefs {
  textScale: TextScale;
  highContrast: boolean;
  reducedMotion: boolean;
}

const DEFAULT_PREFS: A11yPrefs = {
  textScale: "normal",
  highContrast: false,
  reducedMotion: false,
};

export function AccessibilityMenu({ onDark = false }: { onDark?: boolean }) {
  const [open, setOpen] = useState(false);
  const [prefs, setPrefs] = useState<A11yPrefs>(DEFAULT_PREFS);
  const menuRef = useRef<HTMLDivElement>(null);

  // Hydrate saved accessibility preferences
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<A11yPrefs>;
        setPrefs({
          textScale: parsed.textScale || "normal",
          highContrast: parsed.highContrast === true,
          reducedMotion: parsed.reducedMotion === true,
        });
      }
    } catch {
      // ignore
    }
  }, []);

  // Apply preferences to <html> and persist
  useEffect(() => {
    const root = document.documentElement;
    if (prefs.textScale === "normal") root.removeAttribute("data-text-scale");
    else root.setAttribute("data-text-scale", prefs.textScale);

    root.setAttribute("data-high-contrast", String(prefs.highContrast));
    root.setAttribute("data-reduced-motion", String(prefs.reducedMotion));

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // ignore
    }
  }, [prefs]);

  // Close on outside click or Escape
  useEffect(() => {
    if (!open) return;
    const handleClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  const hasCustom =
    prefs.textScale !== "normal" || prefs.highContrast || prefs.reducedMotion;

  return (
    <div ref={menuRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Accessibility settings"
        aria-expanded={open}
        aria-haspopup="dialog"
        title="Accessibility settings"
        className={`inline-flex items-center justify-center h-9 w-9 rounded-lg transition-colors cursor-pointer ${
          onDark
            ? hasCustom || open
              ? "bg-shell-hover text-white ring-1 ring-white/40"
              : "text-white hover:bg-shell-hover"
            : hasCustom || open
              ? "border bg-scheme-bg border-scheme-border text-brand"
              : "border bg-surface border-border-cool text-ink-secondary hover:text-ink hover:border-border-strong"
        }`}
      >
        <Accessibility className="h-4 w-4" aria-hidden="true" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Accessibility options"
          className="absolute right-0 mt-2 w-72 rounded-2xl border border-border-cool bg-surface shadow-xl p-4 space-y-4 z-50 animate-fade-in"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-ink">
              Accessibility
            </h3>
            {hasCustom && (
              <button
                type="button"
                onClick={() => setPrefs(DEFAULT_PREFS)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-scheme hover:underline cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Reset
              </button>
            )}
          </div>

          {/* Text Size */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-ink-secondary flex items-center gap-1.5">
              <Type className="h-3.5 w-3.5" aria-hidden="true" />
              Text Size
            </p>
            <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Text size">
              {(
                [
                  { id: "normal", label: "A", hint: "Default" },
                  { id: "lg", label: "A+", hint: "Large" },
                  { id: "xl", label: "A++", hint: "Extra Large" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={prefs.textScale === opt.id}
                  onClick={() => setPrefs((p) => ({ ...p, textScale: opt.id }))}
                  className={`py-1.5 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
                    prefs.textScale === opt.id
                      ? "bg-brand text-white border-brand"
                      : "bg-canvas text-ink border-border-cool hover:border-border-strong"
                  }`}
                >
                  <span className="block">{opt.label}</span>
                  <span
                    className={`block text-[9px] font-medium ${
                      prefs.textScale === opt.id ? "text-blue-100" : "text-ink-muted"
                    }`}
                  >
                    {opt.hint}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Toggle Switches */}
          <div className="space-y-2 pt-1 border-t border-border-cool">
            <button
              type="button"
              role="switch"
              aria-checked={prefs.highContrast}
              onClick={() =>
                setPrefs((p) => ({ ...p, highContrast: !p.highContrast }))
              }
              className="w-full flex items-center justify-between gap-3 py-2 px-2.5 rounded-xl hover:bg-canvas transition-colors cursor-pointer text-left"
            >
              <span className="flex items-center gap-2 text-xs font-semibold text-ink">
                <Eye className="h-4 w-4 text-ink-secondary" aria-hidden="true" />
                High Contrast
              </span>
              <span
                className={`h-5 w-9 rounded-full transition-colors flex items-center px-0.5 ${
                  prefs.highContrast ? "bg-brand justify-end" : "bg-border-strong justify-start"
                }`}
              >
                <span className="h-4 w-4 rounded-full bg-white shadow-2xs flex items-center justify-center">
                  {prefs.highContrast && <Check className="h-2.5 w-2.5 text-brand" />}
                </span>
              </span>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={prefs.reducedMotion}
              onClick={() =>
                setPrefs((p) => ({ ...p, reducedMotion: !p.reducedMotion }))
              }
              className="w-full flex items-center justify-between gap-3 py-2 px-2.5 rounded-xl hover:bg-canvas transition-colors cursor-pointer text-left"
            >
              <span className="flex items-center gap-2 text-xs font-semibold text-ink">
                <ZapOff className="h-4 w-4 text-ink-secondary" aria-hidden="true" />
                Reduce Motion
              </span>
              <span
                className={`h-5 w-9 rounded-full transition-colors flex items-center px-0.5 ${
                  prefs.reducedMotion ? "bg-brand justify-end" : "bg-border-strong justify-start"
                }`}
              >
                <span className="h-4 w-4 rounded-full bg-white shadow-2xs flex items-center justify-center">
                  {prefs.reducedMotion && <Check className="h-2.5 w-2.5 text-brand" />}
                </span>
              </span>
            </button>
          </div>

          <p className="text-[10px] text-ink-muted leading-relaxed pt-1 border-t border-border-cool">
            Shortcuts: Press <kbd className="font-mono font-semibold text-ink">/</kbd> or{" "}
            <kbd className="font-mono font-semibold text-ink">Ctrl+K</kbd> to search from anywhere.
          </p>
        </div>
      )}
    </div>
  );
}
