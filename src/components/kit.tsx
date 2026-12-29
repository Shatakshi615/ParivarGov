"use client";

import React from "react";
import type { CalendarEvent } from "@/types/parivargov";

const AVATAR_COLOURS = ["#6b4c7a", "#2c6470", "#80553a", "#4b5a86", "#7b4257", "#55632f"];

/** Initials on a colour that stays the same for that person everywhere. */
export function Avatar({ name, index, size = 36 }: { name: string; index: number; size?: number }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((w) => [...w][0]).join("").toUpperCase();
  return (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center rounded-md font-semibold text-white leading-none"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.4,
        background: AVATAR_COLOURS[index % AVATAR_COLOURS.length],
      }}
    >
      {initials}
    </span>
  );
}

export function PageHeader({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <header className="mb-8">
      <div className="flex min-h-10 items-center justify-between gap-4">
        <h1 className="text-3xl font-bold leading-tight">{title}</h1>
        {children && <div className="shrink-0">{children}</div>}
      </div>
      {intro && <p className="mt-1 max-w-4xl text-pretty text-ink-secondary">{intro}</p>}
    </header>
  );
}

export function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-1 flex items-baseline justify-between gap-4 border-b border-border-cool pb-2">
      <h2 className="text-lg font-semibold">{children}</h2>
      {action}
    </div>
  );
}

export const CATEGORY: Record<CalendarEvent["category"], { label: string; dot: string; bar: string; text: string; bg: string }> = {
  scheme: { label: "Scheme", dot: "bg-scheme", bar: "border-scheme", text: "text-scheme", bg: "bg-scheme-bg" },
  renewal: { label: "Renewal", dot: "bg-renewal", bar: "border-renewal", text: "text-renewal", bg: "bg-renewal-bg" },
  compliance: { label: "Compliance", dot: "bg-compliance", bar: "border-compliance", text: "text-compliance", bg: "bg-compliance-bg" },
};

export function Dot({ category }: { category: CalendarEvent["category"] }) {
  return <span aria-hidden className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${CATEGORY[category].dot}`} />;
}

/** The date as it would be written on a wall calendar: big day, small month. */
export function DateBlock({ iso, category }: { iso: string; category: CalendarEvent["category"] }) {
  const d = new Date(`${iso}T00:00:00`);
  return (
    <span className={`flex w-14 shrink-0 flex-col border-l-[3px] pl-3 ${CATEGORY[category].bar}`}>
      <span className="text-2xl font-bold leading-none tabular-nums">{d.getDate()}</span>
      <span className="mt-1 text-sm leading-none text-ink-muted">{d.toLocaleDateString("en-IN", { month: "short" })}</span>
    </span>
  );
}

export function Tabs<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  options: ReadonlyArray<readonly [T, string]>;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex gap-6 border-b border-border-cool">
      {options.map(([id, text]) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          onClick={() => onChange(id)}
          className={`-mb-px border-b-2 pb-2 pt-1 text-base transition-colors ${
            value === id
              ? "border-brand font-semibold text-ink"
              : "border-transparent text-ink-secondary hover:text-ink"
          }`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

export function Notice({
  tone,
  title,
  children,
}: {
  tone: "bad" | "warn" | "good";
  title: string;
  children?: React.ReactNode;
}) {
  const cls = {
    bad: "bg-compliance-bg border-compliance",
    warn: "bg-renewal-bg border-renewal",
    good: "bg-verified-bg border-verified",
  }[tone];
  return (
    <div className={`border-l-4 px-5 py-4 ${cls}`}>
      <p className="text-lg font-semibold">{title}</p>
      {children && <div className="mt-1 text-ink-secondary">{children}</div>}
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block font-medium">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-sm text-ink-muted">{hint}</span>}
    </label>
  );
}

export function ErrorText({ children }: { children: React.ReactNode }) {
  return children ? (
    <p role="alert" className="font-medium text-compliance">
      {children}
    </p>
  ) : null;
}

export function Sources({ items }: { items: Array<{ title: string; url: string }> }) {
  if (items.length === 0) return null;
  return (
    <p className="text-sm text-ink-muted">
      From{" "}
      {items.map((s, i) => (
        <React.Fragment key={s.url}>
          {i > 0 && ", "}
          <a href={s.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-ink">
            {s.title}
          </a>
        </React.Fragment>
      ))}
    </p>
  );
}

export function Logo({ onDark = false }: { onDark?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2.5 text-xl font-bold ${onDark ? "text-white" : "text-ink"}`}>
      <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden>
        <rect width="32" height="32" rx="7" fill={onDark ? "#ffffff" : "#123f37"} />
        <path d="M10 25V8h7.500a5.500 5.500 0 0 1 0 11H10" fill="none" stroke={onDark ? "#123f37" : "#ffffff"} strokeWidth="3.2" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx="22.500" cy="24" r="2.300" fill={onDark ? "#b87414" : "#f0b64a"} />
      </svg>
      ParivarGov
    </span>
  );
}
