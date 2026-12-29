"use client";

import React from "react";
import { ArrowUpRight, CalendarClock } from "lucide-react";
import { CATEGORY, DateBlock } from "@/components/kit";
import { primaryBtn, quietBtn } from "@/components/ui";
import { daysUntil, dueLabel } from "@/lib/dates";
import type { CalendarEvent } from "@/types/parivargov";

interface PriorityCardProps {
  event: CalendarEvent;
  onStart: (event: CalendarEvent) => void;
}

export function PriorityCard({ event, onStart }: PriorityCardProps) {
  const days = daysUntil(event.date);
  const isUrgent = days <= 7;
  const cat = CATEGORY[event.category];

  return (
    <section
      aria-label="Next priority deadline"
      className="flex h-full flex-col rounded-xl border border-border-cool bg-surface p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-cool pb-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-muted">
            <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
            Next Priority
          </span>
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${cat.bg} ${cat.text}`}
          >
            {cat.label}
          </span>
        </div>

        <span
          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
            isUrgent
              ? "bg-compliance-bg text-compliance"
              : "bg-canvas-alt text-ink-secondary"
          }`}
        >
          {dueLabel(event.date)}
        </span>
      </div>

      <div className="flex flex-1 flex-col pt-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-5">
          <DateBlock iso={event.date} category={event.category} />

          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-bold leading-snug text-ink sm:text-xl">
              {event.title}
            </h2>
            <p className="mt-1 text-sm font-medium text-ink-secondary">
              For <span className="text-ink">{event.memberName}</span>
            </p>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-secondary">
              {event.description}
            </p>
          </div>
        </div>

        <div className="mt-auto flex flex-wrap items-center gap-2.5 pt-5">
          <button
            type="button"
            onClick={() => onStart(event)}
            className={primaryBtn}
          >
            {event.schemeId ? "Open Checklist" : "View on Calendar"}
          </button>
          {event.sourceUrl && (
            <a
              href={event.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={quietBtn}
            >
              <span>Official Portal</span>
              <ArrowUpRight className="h-4 w-4 text-ink-muted" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
