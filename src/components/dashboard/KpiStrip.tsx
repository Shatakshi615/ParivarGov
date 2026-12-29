"use client";

import React from "react";
import { AlertCircle, CheckCircle2, FileText, Landmark } from "lucide-react";

interface KpiStripProps {
  urgentCount: number;
  overdueCount: number;
  avgReadiness: number;
  totalDocs: number;
  verifiedDocs: number;
  schemeCount: number;
  memberCount: number;
  onClickUrgent: () => void;
  onClickSchemes: () => void;
  onClickDocs: () => void;
}

export function KpiStrip({
  urgentCount,
  overdueCount,
  avgReadiness,
  totalDocs,
  verifiedDocs,
  schemeCount,
  memberCount,
  onClickUrgent,
  onClickSchemes,
  onClickDocs,
}: KpiStripProps) {
  const cards = [
    {
      id: "urgent",
      label: "Action Needed",
      value: String(urgentCount),
      sub:
        overdueCount > 0
          ? `${overdueCount} overdue · review now`
          : urgentCount > 0
            ? "Due within 30 days"
            : "All clear this month",
      subClass: overdueCount > 0 ? "text-compliance font-medium" : "text-ink-muted",
      icon: AlertCircle,
      iconWrap:
        overdueCount > 0
          ? "bg-compliance-bg text-compliance"
          : urgentCount > 0
            ? "bg-renewal-bg text-renewal"
            : "bg-verified-bg text-verified",
      barColor:
        overdueCount > 0
          ? "bg-compliance"
          : urgentCount > 0
            ? "bg-renewal"
            : "bg-verified",
      barPct: urgentCount > 0 ? Math.min(100, Math.max(15, urgentCount * 20)) : 100,
      onClick: onClickUrgent,
    },
    {
      id: "readiness",
      label: "Household Readiness",
      value: `${avgReadiness}%`,
      sub:
        schemeCount > 0
          ? `Across ${schemeCount} eligible scheme${schemeCount === 1 ? "" : "s"}`
          : "Add members to match",
      subClass: "text-ink-muted",
      icon: CheckCircle2,
      iconWrap: avgReadiness >= 75 ? "bg-verified-bg text-verified" : "bg-scheme-bg text-scheme",
      barColor:
        avgReadiness >= 75
          ? "bg-verified"
          : avgReadiness >= 40
            ? "bg-scheme"
            : "bg-renewal",
      barPct: Math.min(100, Math.max(0, avgReadiness)),
      onClick: onClickSchemes,
    },
    {
      id: "docs",
      label: "Documents Tracked",
      value: String(totalDocs),
      sub: `${verifiedDocs} verified · metadata only`,
      subClass: verifiedDocs > 0 ? "text-verified font-medium" : "text-ink-muted",
      icon: FileText,
      iconWrap: "bg-canvas-alt text-ink-secondary",
      barColor: "bg-verified",
      barPct: totalDocs > 0 ? Math.round((verifiedDocs / totalDocs) * 100) : 0,
      onClick: onClickDocs,
    },
    {
      id: "schemes",
      label: "Matched Schemes",
      value: String(schemeCount),
      sub: `For ${memberCount} household member${memberCount === 1 ? "" : "s"}`,
      subClass: "text-ink-muted",
      icon: Landmark,
      iconWrap: "bg-scheme-bg text-scheme",
      barColor: "bg-scheme",
      barPct: schemeCount > 0 ? Math.min(100, Math.max(20, schemeCount * 15)) : 0,
      onClick: onClickSchemes,
    },
  ];

  return (
    <section
      aria-label="Household summary metrics"
      className="grid grid-cols-1 gap-4 @md:grid-cols-2 @4xl:grid-cols-4"
    >
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <button
            key={card.id}
            type="button"
            onClick={card.onClick}
            className="flex h-full flex-col justify-between rounded-xl border border-border-cool bg-surface p-5 text-left transition-colors hover:border-border-strong hover:bg-canvas/40"
          >
            {/* Row 1: uniform label & icon alignment */}
            <div className="flex w-full items-center justify-between gap-3">
              <span className="truncate text-xs font-semibold uppercase tracking-wide text-ink-muted">
                {card.label}
              </span>
              <span
                aria-hidden="true"
                className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${card.iconWrap}`}
              >
                <Icon className="h-4 w-4" strokeWidth={2} />
              </span>
            </div>

            {/* Row 2: uniform KPI numeral baseline */}
            <div className="mt-4 w-full">
              <p className="text-[1.75rem] font-bold leading-none tracking-tight text-ink tabular-nums">
                {card.value}
              </p>
              <p className={`mt-2 truncate text-xs leading-snug ${card.subClass}`}>
                {card.sub}
              </p>
              {/* Row 3: uniform bottom indicator bar across all 4 cards */}
              <div
                className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-canvas-alt"
                aria-hidden="true"
              >
                <div
                  className={`h-full rounded-full transition-all duration-300 ${card.barColor}`}
                  style={{ width: `${card.barPct}%` }}
                />
              </div>
            </div>
          </button>
        );
      })}
    </section>
  );
}
