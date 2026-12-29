"use client";

import React, { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";

/** Says what is being worked on while Gemini answers. */
export function StepLoader({
  steps,
  active,
  intervalMs = 4000,
}: {
  steps: string[];
  active: boolean;
  intervalMs?: number;
}) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    setIndex(0);
    if (!active) return;
    const timer = setInterval(() => setIndex((i) => Math.min(i + 1, steps.length - 1)), intervalMs);
    return () => clearInterval(timer);
  }, [active, steps.length, intervalMs]);

  if (!active) return null;
  return (
    <p role="status" className="flex items-center gap-3 py-2 text-ink-secondary">
      <Loader2 className="h-5 w-5 shrink-0 animate-spin text-brand" />
      {steps[index]}
    </p>
  );
}
