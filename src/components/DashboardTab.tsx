"use client";

import React, { useMemo } from "react";
import { AlertTriangle, ChevronRight, FileSearch, Plus } from "lucide-react";
import { useFamily } from "@/context/FamilyContext";
import { daysUntil } from "@/lib/dates";
import { matchSchemesForMember } from "@/lib/scheme-matcher";
import { KpiStrip } from "@/components/dashboard/KpiStrip";
import { PriorityCard } from "@/components/dashboard/PriorityCard";
import { UpcomingDeadlinesCard } from "@/components/dashboard/UpcomingDeadlinesCard";
import {
  SchemeProgressCard,
  type DashboardSchemeItem,
} from "@/components/dashboard/SchemeProgressCard";
import { FamilyOverviewCard } from "@/components/dashboard/FamilyOverviewCard";
import { QuickActionsCard } from "@/components/dashboard/QuickActionsCard";
import { primaryBtn, quietBtn } from "@/components/ui";
import type { CalendarEvent } from "@/types/parivargov";

export function DashboardTab() {
  const {
    authUser,
    familyProfile,
    calendarEvents,
    scanReports,
    setActiveTab,
    openPrepareFor,
    openMember,
  } = useFamily();

  const members = useMemo(() => familyProfile?.members ?? [], [familyProfile]);
  const primary = members.find((m) => m.isPrimary);
  const firstName = (primary?.name || authUser?.fullName || "").split(" ")[0];

  const todayLabel = useMemo(
    () =>
      new Date().toLocaleDateString("en-IN", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }),
    []
  );

  const { sortedEvents, overdue, soon } = useMemo(() => {
    const sorted = [...calendarEvents].sort((a, b) => a.date.localeCompare(b.date));
    return {
      sortedEvents: sorted,
      overdue: sorted.filter((e) => daysUntil(e.date) < 0),
      soon: sorted.filter((e) => {
        const d = daysUntil(e.date);
        return d >= 0 && d <= 30;
      }),
    };
  }, [calendarEvents]);

  const priorityEvent = overdue[0] ?? soon[0] ?? sortedEvents[0] ?? null;
  const mismatch = scanReports.find((r) => r.hasMismatch) ?? null;

  // Deduplicated matched schemes across household
  const uniqueSchemes = useMemo<DashboardSchemeItem[]>(() => {
    if (!familyProfile) return [];
    const all = members.flatMap((m) =>
      matchSchemesForMember(m, familyProfile).map((s) => ({ ...s, member: m }))
    );
    const seen = new Set<string>();
    const deduped: DashboardSchemeItem[] = [];
    for (const item of all) {
      if (seen.has(item.scheme.id)) continue;
      seen.add(item.scheme.id);
      deduped.push(item);
    }
    return deduped.sort((a, b) => b.readinessPercent - a.readinessPercent);
  }, [familyProfile, members]);

  const avgReadiness = useMemo(() => {
    if (uniqueSchemes.length === 0) return 0;
    const sum = uniqueSchemes.reduce((acc, s) => acc + s.readinessPercent, 0);
    return Math.round(sum / uniqueSchemes.length);
  }, [uniqueSchemes]);

  const totalDocs = useMemo(
    () => members.reduce((sum, m) => sum + m.documents.length, 0),
    [members]
  );

  const verifiedDocs = useMemo(
    () =>
      members.reduce(
        (sum, m) => sum + m.documents.filter((d) => d.verifiedViaDigiLocker).length,
        0
      ),
    [members]
  );

  const startEvent = (e: CalendarEvent) =>
    e.schemeId && e.memberId
      ? openPrepareFor(e.memberId, e.schemeId)
      : setActiveTab("track");

  const remainingEvents = useMemo(
    () =>
      priorityEvent
        ? sortedEvents.filter((e) => e.id !== priorityEvent.id)
        : sortedEvents,
    [sortedEvents, priorityEvent]
  );

  return (
    <div className="space-y-6">
      {/* Executive Header */}
      <header className="flex flex-col gap-4 border-b border-border-cool pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-ink-muted">
            <span>{todayLabel}</span>
            {familyProfile?.state && (
              <>
                <span aria-hidden="true">·</span>
                <span className="rounded-full bg-canvas-alt px-2 py-0.5 font-semibold text-ink-secondary">
                  {familyProfile.householdName || "Household"} · {familyProfile.state}
                </span>
              </>
            )}
          </div>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            {firstName ? `Welcome back, ${firstName}` : "Household Dashboard"}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            {overdue.length + soon.length > 0
              ? `${overdue.length + soon.length} ${
                  overdue.length + soon.length === 1 ? "deadline needs" : "deadlines need"
                } attention over the next 30 days.`
              : "No urgent deadlines due in the next 30 days."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab("scan")}
            className={quietBtn}
          >
            <FileSearch className="h-4 w-4 text-ink-secondary" aria-hidden="true" />
            <span>Scan docs</span>
          </button>
          <button
            type="button"
            onClick={() => openMember("new")}
            className={primaryBtn}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add member</span>
          </button>
        </div>
      </header>

      {/* High-visibility Mismatch Alert Banner */}
      {mismatch && (
        <button
          type="button"
          onClick={() => setActiveTab("scan")}
          className="group flex w-full items-center gap-3.5 rounded-xl border border-compliance-border bg-compliance-bg px-4 py-3.5 text-left transition-colors hover:border-compliance sm:px-5"
        >
          <span
            aria-hidden="true"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-compliance text-white"
          >
            <AlertTriangle className="h-4 w-4" strokeWidth={2.2} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-ink">
              Document mismatch flagged for {mismatch.memberName || "a family member"}
            </p>
            <p className="mt-0.5 truncate text-xs text-ink-secondary">
              {mismatch.doc1.type} vs {mismatch.doc2.type} — {mismatch.summary}
            </p>
          </div>
          <span className="hidden shrink-0 items-center gap-1 text-xs font-semibold text-compliance sm:inline-flex">
            Review fix
            <ChevronRight
              className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </span>
        </button>
      )}

      {/* Row 1: Symmetrical 4-Card KPI Strip */}
      <KpiStrip
        urgentCount={overdue.length + soon.length}
        overdueCount={overdue.length}
        avgReadiness={avgReadiness}
        totalDocs={totalDocs}
        verifiedDocs={verifiedDocs}
        schemeCount={uniqueSchemes.length}
        memberCount={members.length}
        onClickUrgent={() => setActiveTab("track")}
        onClickSchemes={() => setActiveTab("prepare")}
        onClickDocs={() => setActiveTab("scan")}
      />

      {/* Row 2: Balanced Priority + Quick Actions Row (equal height) */}
      <div className="grid grid-cols-1 items-stretch gap-5 @4xl:grid-cols-12">
        <div className={priorityEvent ? "@4xl:col-span-8" : "@4xl:col-span-12"}>
          {priorityEvent ? (
            <PriorityCard event={priorityEvent} onStart={startEvent} />
          ) : (
            <QuickActionsCard onNavigate={setActiveTab} />
          )}
        </div>
        {priorityEvent && (
          <div className="@4xl:col-span-4">
            <QuickActionsCard onNavigate={setActiveTab} />
          </div>
        )}
      </div>

      {/* Row 3: Balanced Deadlines + Family Roster Row (equal height & aligned headers) */}
      <div className="grid grid-cols-1 items-stretch gap-5 @4xl:grid-cols-12">
        <div className="@4xl:col-span-8">
          <UpcomingDeadlinesCard
            events={remainingEvents.length > 0 ? remainingEvents : sortedEvents}
            onStart={startEvent}
            onOpenCalendar={() => setActiveTab("track")}
          />
        </div>
        <div className="@4xl:col-span-4">
          <FamilyOverviewCard
            members={members}
            onOpenMember={(id) => openMember(id)}
            onAddMember={() => openMember("new")}
          />
        </div>
      </div>

      {/* Row 4: Full-Width Symmetrical Scheme Readiness Grid */}
      <SchemeProgressCard
        items={uniqueSchemes.slice(0, 6)}
        onOpenScheme={openPrepareFor}
        onBrowseAll={() => setActiveTab("prepare")}
      />
    </div>
  );
}
