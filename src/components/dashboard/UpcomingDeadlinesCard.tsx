"use client";

import React, { useMemo, useState } from "react";
import { CalendarDays, ChevronRight } from "lucide-react";
import { CATEGORY, DateBlock } from "@/components/kit";
import { linkBtn, quietBtn } from "@/components/ui";
import { daysUntil, dueLabel } from "@/lib/dates";
import type { CalendarEvent } from "@/types/parivargov";

type FilterKey = "all" | CalendarEvent["category"];

interface UpcomingDeadlinesCardProps {
  events: CalendarEvent[];
  onStart: (event: CalendarEvent) => void;
  onOpenCalendar: () => void;
}

export function UpcomingDeadlinesCard({
  events,
  onStart,
  onOpenCalendar,
}: UpcomingDeadlinesCardProps) {
  const [filter, setFilter] = useState<FilterKey>("all");

  const counts = useMemo(
    () => ({
      all: events.length,
      compliance: events.filter((e) => e.category === "compliance").length,
      renewal: events.filter((e) => e.category === "renewal").length,
      scheme: events.filter((e) => e.category === "scheme").length,
    }),
    [events]
  );

  const visible = useMemo(() => {
    const sorted = [...events].sort((a, b) => a.date.localeCompare(b.date));
    const filtered =
      filter === "all" ? sorted : sorted.filter((e) => e.category === filter);
    return filtered.slice(0, 6);
  }, [events, filter]);

  const filterTabs: Array<{ id: FilterKey; label: string }> = [
    { id: "all", label: "All" },
    { id: "compliance", label: "Compliance" },
    { id: "renewal", label: "Renewals" },
    { id: "scheme", label: "Schemes" },
  ];

  return (
    <section
      aria-label="Upcoming deadlines"
      className="flex h-full flex-col overflow-hidden rounded-xl border border-border-cool bg-surface"
    >
      <div className="flex min-h-[4.25rem] items-center justify-between gap-3 border-b border-border-cool px-5 py-3.5">
        <div className="min-w-0">
          <h2 className="text-base font-bold leading-tight text-ink">
            Upcoming Deadlines
          </h2>
          <p className="mt-0.5 truncate text-xs text-ink-muted">
            Sorted by due date across every family member
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenCalendar}
          className={`${linkBtn} shrink-0 text-sm`}
        >
          Open calendar
        </button>
      </div>

      {/* Category Filter Tabs */}
      {events.length > 0 && (
        <div
          role="tablist"
          aria-label="Filter deadlines by type"
          className="flex items-center gap-1.5 overflow-x-auto border-b border-border-cool bg-canvas/60 px-5 py-2.5"
        >
          {filterTabs.map((tab) => {
            const active = filter === tab.id;
            const count = counts[tab.id];
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-brand text-white"
                    : "border border-border-cool bg-surface text-ink-secondary hover:border-border-strong hover:text-ink"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-px text-[10px] tabular-nums ${
                    active ? "bg-white/20 text-white" : "bg-canvas-alt text-ink-muted"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {visible.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center px-6 py-10 text-center">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-canvas-alt text-ink-muted">
            <CalendarDays className="h-5 w-5" aria-hidden="true" />
          </span>
          <p className="mt-3 text-sm font-semibold text-ink">
            {events.length === 0 ? "No dates scheduled yet" : `No ${filter} deadlines`}
          </p>
          <p className="mt-1 max-w-xs text-xs text-ink-muted">
            {events.length === 0
              ? "Add a reminder from any scheme checklist or create a date manually."
              : "Switch tabs above to view other household deadlines."}
          </p>
          {events.length === 0 && (
            <button
              type="button"
              onClick={onOpenCalendar}
              className={`${quietBtn} mt-4 min-h-9 text-sm`}
            >
              Add a date
            </button>
          )}
        </div>
      ) : (
        <ul className="flex-1 divide-y divide-border-cool">
          {visible.map((event) => {
            const days = daysUntil(event.date);
            const cat = CATEGORY[event.category];
            const overdue = days < 0;
            const soon = days >= 0 && days <= 7;

            return (
              <li key={event.id}>
                <button
                  type="button"
                  onClick={() => onStart(event)}
                  className="group flex w-full items-center gap-4 px-5 py-3.5 text-left transition-colors hover:bg-canvas"
                >
                  <DateBlock iso={event.date} category={event.category} />

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-semibold text-ink">
                        {event.title}
                      </span>
                      <span
                        className={`hidden rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide sm:inline-flex ${cat.bg} ${cat.text}`}
                      >
                        {cat.label}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-ink-muted">
                      {event.memberName}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={`text-xs font-semibold tabular-nums ${
                        overdue || soon ? "text-compliance" : "text-ink-muted"
                      }`}
                    >
                      {dueLabel(event.date)}
                    </span>
                    <ChevronRight
                      className="h-4 w-4 text-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:text-ink"
                      aria-hidden="true"
                    />
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
