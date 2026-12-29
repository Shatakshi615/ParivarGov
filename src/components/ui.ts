/** Shared control styles. One radius (6px), one border colour, no shadows. */
export const inputCls =
  "w-full rounded-md border border-border-strong bg-surface px-3 py-2 text-base text-ink placeholder:text-ink-muted focus:outline-2 focus:outline-offset-0 focus:outline-scheme disabled:bg-canvas disabled:text-ink-muted";
const btn =
  "inline-flex items-center justify-center gap-2 rounded-md px-4 min-h-10 text-base font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed";
export const primaryBtn = `${btn} bg-brand text-white hover:bg-brand-hover`;
export const quietBtn = `${btn} border border-border-strong bg-surface text-ink hover:bg-canvas`;
export const linkBtn =
  "inline-flex items-center gap-1.5 text-base font-medium text-scheme hover:underline underline-offset-2 text-left";
export const iconBtn =
  "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-ink-secondary hover:bg-canvas-alt hover:text-ink transition-colors";
export const rowCls =
  "flex w-[calc(100%+1.5rem)] items-center gap-4 px-3 -mx-3 py-3 rounded-md text-left hover:bg-canvas transition-colors";
