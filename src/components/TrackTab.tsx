"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useFamily } from "@/context/FamilyContext";
import { formatReadableDate } from "@/lib/scheme-matcher";
import { AddDeadline } from "@/components/AddDeadline";
import { daysUntil, dueLabel, todayISO } from "@/lib/dates";
import { downloadICS, shareOnWhatsApp } from "@/lib/share";
import { CATEGORY, DateBlock, Dot, PageHeader, SectionTitle } from "@/components/kit";
import { iconBtn, linkBtn, primaryBtn, quietBtn, rowCls } from "@/components/ui";
import type { CalendarEvent } from "@/types/parivargov";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function TrackTab() {
  const {
    calendarEvents,
    removeCalendarEvent,
    setActiveTab,
    openPrepareFor,
    familyProfile,
    pushToast,
  } = useFamily();

  const [viewMode, setViewMode] = useState<"agenda" | "month">("agenda");
  const [filter, setFilter] = useState<"all" | "scheme" | "renewal" | "compliance">("all");
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [adding, setAdding] = useState(false);
  const [selectedDateStr, setSelectedDateStr] = useState<string | null>(null);

  // Start month grid on the month of the earliest event (or current month)
  const initialMonthDate = useMemo(() => {
    if (calendarEvents.length > 0) {
      const sorted = [...calendarEvents].sort((a, b) => a.date.localeCompare(b.date));
      const d = new Date(sorted[0].date + "T00:00:00");
      if (!Number.isNaN(d.getTime())) return new Date(d.getFullYear(), d.getMonth(), 1);
    }
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  }, [calendarEvents]);

  const [gridMonth, setGridMonth] = useState<Date>(initialMonthDate);

  const filteredEvents = useMemo(() => {
    const sorted = [...calendarEvents].sort((a, b) => a.date.localeCompare(b.date));
    if (filter === "all") return sorted;
    return sorted.filter((e) => e.category === filter);
  }, [calendarEvents, filter]);

  const counts = useMemo(
    () => ({
      all: calendarEvents.length,
      scheme: calendarEvents.filter((e) => e.category === "scheme").length,
      renewal: calendarEvents.filter((e) => e.category === "renewal").length,
      compliance: calendarEvents.filter((e) => e.category === "compliance").length,
    }),
    [calendarEvents]
  );

  // Events keyed by YYYY-MM-DD for Month Grid
  const eventsByDate = useMemo(() => {
    const map: Record<string, CalendarEvent[]> = {};
    for (const evt of filteredEvents) {
      if (!map[evt.date]) map[evt.date] = [];
      map[evt.date].push(evt);
    }
    return map;
  }, [filteredEvents]);

  // Month Grid cells
  const calendarCells = useMemo(() => {
    const year = gridMonth.getFullYear();
    const month = gridMonth.getMonth();
    const firstDayIndex = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: Array<{ dateStr: string | null; day: number | null }> = [];
    for (let i = 0; i < firstDayIndex; i++) {
      cells.push({ dateStr: null, day: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(
        d
      ).padStart(2, "0")}`;
      cells.push({ dateStr, day: d });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ dateStr: null, day: null });
    }
    return cells;
  }, [gridMonth]);

  // Group events by Month-Year for Agenda view
  const groupedByMonth = useMemo(() => {
    const groups: Array<{ label: string; items: CalendarEvent[] }> = [];
    for (const evt of filteredEvents) {
      const parsed = new Date(evt.date + "T00:00:00");
      const label = Number.isNaN(parsed.getTime())
        ? "Upcoming"
        : parsed.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
      let group = groups.find((g) => g.label === label);
      if (!group) {
        group = { label, items: [] };
        groups.push(group);
      }
      group.items.push(evt);
    }
    return groups;
  }, [filteredEvents]);

  const monthLabel = gridMonth.toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });

  const selectedDayEvents = selectedDateStr ? eventsByDate[selectedDateStr] || [] : [];

  const shareUpcoming = () => {
    const upcoming = [...calendarEvents]
      .filter((e) => daysUntil(e.date) >= 0)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 10);
    if (upcoming.length === 0) return pushToast("There are no upcoming dates to share.", "info");
    shareOnWhatsApp(
      ["*Our family's upcoming dates*", "", ...upcoming.map((e) => `• ${formatReadableDate(e.date)}: ${e.title} (${e.memberName})`)].join("\n")
    );
  };

  const enableAlerts = async () => {
    if (typeof Notification === "undefined") {
      return pushToast("This browser can't show alerts. Use Add to phone calendar instead.", "info");
    }
    const permission = await Notification.requestPermission();
    pushToast(
      permission === "granted"
        ? "Alerts are on. You will see dates due within 7 days when you open the app."
        : "Alerts are blocked in your browser. Use Add to phone calendar instead.",
      permission === "granted" ? "success" : "info"
    );
  };

  const openTask = (evt: CalendarEvent) => {
    const memberId =
      evt.memberId ||
      familyProfile?.members.find((m) => m.name === evt.memberName)?.id ||
      familyProfile?.members[0]?.id;
    setSelectedEvent(null);
    if (evt.schemeId && memberId) openPrepareFor(memberId, evt.schemeId);
    else setActiveTab("scan");
  };

  const filters = (["scheme", "renewal", "compliance"] as const).filter((c) => counts[c] > 0);

  return (
    <>
      <PageHeader title="Calendar" intro="Every date your family needs to remember.">
        <button type="button" onClick={() => setAdding(true)} className={primaryBtn}>Add date</button>
      </PageHeader>

      {adding && <AddDeadline onClose={() => setAdding(false)} />}

      {calendarEvents.length === 0 ? (
        <p className="border-t border-border-cool py-6 text-ink-secondary">
          No dates yet. Add one here, or open a scheme and set a reminder.
        </p>
      ) : (
        <>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-border-cool pb-3">
            <div role="group" aria-label="Show" className="flex flex-wrap gap-x-5 gap-y-2">
              {(["all", ...filters] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={filter === c}
                  onClick={() => setFilter(c)}
                  className={`inline-flex min-h-8 items-center gap-2 ${filter === c ? "font-semibold text-ink underline decoration-2 underline-offset-[6px]" : "text-ink-secondary hover:text-ink"}`}
                >
                  {c !== "all" && <Dot category={c} />}
                  {c === "all" ? "All" : CATEGORY[c].label}
                </button>
              ))}
            </div>
            <div role="group" aria-label="View" className="flex rounded-md border border-border-strong">
              {(
                [
                  ["agenda", "List"],
                  ["month", "Month"],
                ] as const
              ).map(([id, label], i) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={viewMode === id}
                  onClick={() => setViewMode(id)}
                  className={`min-h-9 px-4 ${i === 0 ? "rounded-l-[5px]" : "rounded-r-[5px] border-l border-border-strong"} ${
                    viewMode === id ? "bg-canvas-alt font-semibold" : "text-ink-secondary hover:bg-canvas"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {viewMode === "month" ? (
            <section>
              <div className="mb-3 flex items-center gap-1">
                <h2 className="mr-auto text-xl font-semibold">{monthLabel}</h2>
                <button type="button" aria-label="Previous month" className={iconBtn} onClick={() => setGridMonth(new Date(gridMonth.getFullYear(), gridMonth.getMonth() - 1, 1))}>
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button type="button" aria-label="Next month" className={iconBtn} onClick={() => setGridMonth(new Date(gridMonth.getFullYear(), gridMonth.getMonth() + 1, 1))}>
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>
              <div className="grid grid-cols-7 gap-px border border-border-cool bg-border-cool">
                {WEEKDAYS.map((day) => (
                  <div key={day} className="bg-surface py-2 text-center text-sm text-ink-muted">{day}</div>
                ))}
                {calendarCells.map((cell, idx) => {
                  if (!cell.dateStr || cell.day === null) {
                    return <div key={`empty-${idx}`} className="min-h-14 bg-canvas sm:min-h-24" />;
                  }
                  const dayEvents = eventsByDate[cell.dateStr] || [];
                  const isToday = cell.dateStr === todayISO();
                  return (
                    <button
                      key={cell.dateStr}
                      type="button"
                      aria-label={`${formatReadableDate(cell.dateStr)}, ${dayEvents.length} dates`}
                      aria-pressed={selectedDateStr === cell.dateStr}
                      disabled={dayEvents.length === 0}
                      onClick={() => (dayEvents.length === 1 ? setSelectedEvent(dayEvents[0]) : setSelectedDateStr(cell.dateStr))}
                      className={`flex min-h-14 flex-col items-stretch gap-1 bg-surface p-1.5 text-left align-top sm:min-h-24 sm:p-2 ${
                        dayEvents.length ? "hover:bg-canvas" : ""
                      } ${selectedDateStr === cell.dateStr ? "outline-2 -outline-offset-2 outline-brand" : ""}`}
                    >
                      <span
                        className={`self-start tabular-nums leading-6 ${
                          isToday ? "min-w-6 rounded bg-brand px-1 text-center font-semibold text-white" : dayEvents.length ? "font-semibold" : "text-ink-muted"
                        }`}
                      >
                        {cell.day}
                      </span>
                      <span className="flex gap-1 sm:hidden">
                        {dayEvents.slice(0, 3).map((e) => <Dot key={e.id} category={e.category} />)}
                      </span>
                      {dayEvents.slice(0, 2).map((e) => (
                        <span key={e.id} className={`hidden rounded-sm px-1.5 py-0.5 text-sm leading-tight sm:line-clamp-2 ${CATEGORY[e.category].bg} ${CATEGORY[e.category].text}`}>
                          {e.title}
                        </span>
                      ))}
                      {dayEvents.length > 2 && <span className="hidden text-sm text-ink-muted sm:block">{dayEvents.length - 2} more</span>}
                    </button>
                  );
                })}
              </div>
              {selectedDateStr && selectedDayEvents.length > 0 && (
                <div className="mt-8">
                  <SectionTitle>{formatReadableDate(selectedDateStr)}</SectionTitle>
                  <EventList events={selectedDayEvents} onOpen={setSelectedEvent} />
                </div>
              )}
            </section>
          ) : (
            <div className="grid items-start gap-x-14 gap-y-10 @4xl:grid-cols-2">
              {groupedByMonth.map((group) => (
                <section key={group.label}>
                  <SectionTitle>{group.label}</SectionTitle>
                  <EventList events={group.items} onOpen={setSelectedEvent} />
                </section>
              ))}
            </div>
          )}

          <section className="mt-12 border-t border-border-cool pt-6">
            <h2 className="font-semibold">Get reminded outside the app</h2>
            <p className="max-w-2xl text-ink-secondary">
              Add these dates to your phone&apos;s calendar and it will remind you a week before and a day before.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" onClick={() => downloadICS(calendarEvents)} className={quietBtn}>Add to phone calendar</button>
              <button type="button" onClick={shareUpcoming} className={quietBtn}>Share on WhatsApp</button>
              <button type="button" onClick={enableAlerts} className={quietBtn}>Turn on browser alerts</button>
            </div>
          </section>
        </>
      )}

      {selectedEvent && (
        <EventPanel
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
          onStart={() => openTask(selectedEvent)}
          onRemove={() => {
            removeCalendarEvent(selectedEvent.id);
            setSelectedEvent(null);
            pushToast("Date removed.", "info");
          }}
        />
      )}
    </>
  );
}

function EventList({ events, onOpen }: { events: CalendarEvent[]; onOpen: (e: CalendarEvent) => void }) {
  return (
    <ul>
      {events.map((e) => (
        <li key={e.id}>
          <button type="button" onClick={() => onOpen(e)} className={rowCls}>
            <DateBlock iso={e.date} category={e.category} />
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{e.title}</span>
              <span className="block text-ink-muted">
                {e.memberName}
                <span className="sm:hidden">, {dueLabel(e.date).toLowerCase()}</span>
              </span>
            </span>
            <span className={`hidden shrink-0 sm:block ${daysUntil(e.date) <= 7 ? "font-medium text-compliance" : "text-ink-muted"}`}>
              {dueLabel(e.date)}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function EventPanel({
  event,
  onClose,
  onStart,
  onRemove,
}: {
  event: CalendarEvent;
  onClose: () => void;
  onStart: () => void;
  onRemove: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  // A native dialog keeps keyboard focus inside and closes on Escape
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={event.title}
      onCancel={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className="fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-none w-full max-w-md bg-surface text-ink backdrop:bg-black/40"
    >
      <div className="flex min-h-full flex-col">
        <div className="flex justify-end p-2">
          <button type="button" onClick={onClose} aria-label="Close" className={iconBtn}>
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 space-y-6 px-6 pb-8">
          <div>
            <h2 className="text-2xl font-bold leading-tight">{event.title}</h2>
            <p className="mt-1 flex items-center gap-2 text-ink-secondary">
              <Dot category={event.category} /> {CATEGORY[event.category].label} for {event.memberName}
            </p>
          </div>
          <div>
            <p className="text-lg font-semibold">{formatReadableDate(event.date)}</p>
            <p className={daysUntil(event.date) <= 7 ? "font-medium text-compliance" : "text-ink-secondary"}>{dueLabel(event.date)}</p>
            {event.dateType === "suggested" && (
              <p className="mt-1 text-ink-muted">This is a date we suggest. It is not an official last date.</p>
            )}
          </div>
          <p>{event.description}</p>
          {event.whyItMatters && <p className="text-ink-secondary">{event.whyItMatters}</p>}
          {event.requiredDocuments && event.requiredDocuments.length > 0 && (
            <div>
              <h3 className="font-semibold">Keep these ready</h3>
              <ul className="mt-1 list-disc pl-5 text-ink-secondary marker:text-border-strong">
                {event.requiredDocuments.map((d) => <li key={d}>{d}</li>)}
              </ul>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={onStart} className={primaryBtn}>
              {event.schemeId ? "Start this" : "Open documents"}
            </button>
            {event.sourceUrl && (
              <a href={event.sourceUrl} target="_blank" rel="noopener noreferrer" className={quietBtn}>Go to official website</a>
            )}
          </div>
        </div>
        <div className="flex justify-between border-t border-border-cool px-6 py-4">
          <button type="button" onClick={() => downloadICS([event], "parivargov-reminder.ics")} className={linkBtn}>Add to phone calendar</button>
          <button type="button" onClick={onRemove} className="font-medium text-compliance hover:underline underline-offset-2">Remove</button>
        </div>
      </div>
    </dialog>
  );
}
