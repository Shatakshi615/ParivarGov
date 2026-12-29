"use client";

import React from "react";
import { ChevronRight, Landmark } from "lucide-react";
import { linkBtn } from "@/components/ui";
import type { MatchedSchemeResult } from "@/lib/scheme-matcher";
import type { FamilyMember } from "@/types/parivargov";

export interface DashboardSchemeItem extends MatchedSchemeResult {
  member: FamilyMember;
}

interface SchemeProgressCardProps {
  items: DashboardSchemeItem[];
  onOpenScheme: (memberId: string, schemeId: string) => void;
  onBrowseAll: () => void;
}

export function SchemeProgressCard({
  items,
  onOpenScheme,
  onBrowseAll,
}: SchemeProgressCardProps) {
  return (
    <section
      aria-label="Scheme readiness tracker"
      className="overflow-hidden rounded-xl border border-border-cool bg-surface"
    >
      <div className="flex min-h-[4.25rem] items-center justify-between gap-3 border-b border-border-cool px-5 py-3.5">
        <div className="min-w-0">
          <h2 className="text-base font-bold leading-tight text-ink">
            Scheme Readiness
          </h2>
          <p className="mt-0.5 truncate text-xs text-ink-muted">
            Closest matched schemes based on saved documents
          </p>
        </div>
        <button
          type="button"
          onClick={onBrowseAll}
          className={`${linkBtn} shrink-0 text-sm`}
        >
          All schemes
        </button>
      </div>

      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-canvas-alt text-ink-muted">
            <Landmark className="h-5 w-5" aria-hidden="true" />
          </span>
          <p className="mt-3 text-sm font-semibold text-ink">
            No schemes matched yet
          </p>
          <p className="mt-1 max-w-xs text-xs text-ink-muted">
            Add family details and document metadata to see eligible schemes and readiness.
          </p>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-4 p-5 @2xl:grid-cols-2 @5xl:grid-cols-3">
          {items.map((item) => {
            const pct = item.readinessPercent;
            const ready = item.missingDocs.length === 0;
            return (
              <li key={item.scheme.id} className="h-full">
                <button
                  type="button"
                  onClick={() => onOpenScheme(item.member.id, item.scheme.id)}
                  className="group flex h-full w-full flex-col justify-between rounded-xl border border-border-cool bg-canvas/40 p-4 text-left transition-colors hover:border-border-strong hover:bg-canvas"
                >
                  <div className="flex w-full items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-ink">
                        {item.scheme.shortName}
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-ink-muted">
                        For {item.member.name}
                      </span>
                    </div>
                    <span
                      className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        ready
                          ? "bg-verified-bg text-verified"
                          : "bg-scheme-bg text-scheme"
                      }`}
                    >
                      {ready ? "Ready" : `${item.missingDocs.length} missing`}
                    </span>
                  </div>

                  <div className="mt-4 w-full">
                    <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                      <span className="truncate text-ink-muted">
                        {ready
                          ? "All docs saved"
                          : `Needs ${item.missingDocs[0]}`}
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-0.5 font-bold text-ink tabular-nums">
                        {pct}%
                        <ChevronRight
                          className="h-3.5 w-3.5 text-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:text-ink"
                          aria-hidden="true"
                        />
                      </span>
                    </div>
                    <div
                      className="h-1.5 w-full overflow-hidden rounded-full bg-canvas-alt"
                      role="progressbar"
                      aria-valuenow={pct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${item.scheme.shortName} readiness`}
                    >
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          ready ? "bg-verified" : pct >= 50 ? "bg-scheme" : "bg-renewal"
                        }`}
                        style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                      />
                    </div>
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
