"use client";

import React from "react";
import { ChevronRight, Plus } from "lucide-react";
import { Avatar } from "@/components/kit";
import { linkBtn } from "@/components/ui";
import type { FamilyMember } from "@/types/parivargov";

interface FamilyOverviewCardProps {
  members: FamilyMember[];
  onOpenMember: (id: string) => void;
  onAddMember: () => void;
}

export function FamilyOverviewCard({
  members,
  onOpenMember,
  onAddMember,
}: FamilyOverviewCardProps) {
  return (
    <section
      aria-label="Household members"
      className="flex h-full flex-col overflow-hidden rounded-xl border border-border-cool bg-surface"
    >
      <div className="flex min-h-[4.25rem] items-center justify-between gap-3 border-b border-border-cool px-5 py-3.5">
        <div className="min-w-0">
          <h2 className="text-base font-bold leading-tight text-ink">
            Family Roster
          </h2>
          <p className="mt-0.5 truncate text-xs text-ink-muted">
            {members.length} member{members.length === 1 ? "" : "s"} registered
          </p>
        </div>
        <button
          type="button"
          onClick={onAddMember}
          className={`${linkBtn} shrink-0 text-sm`}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add
        </button>
      </div>

      {members.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center px-5 py-10 text-center">
          <p className="text-sm font-semibold text-ink">No members yet</p>
          <p className="mt-1 text-xs text-ink-muted">
            Add family members to match schemes and track everyone&apos;s deadlines.
          </p>
        </div>
      ) : (
        <ul className="flex-1 divide-y divide-border-cool">
          {members.map((m, i) => {
            const verifiedCount = m.documents.filter((d) => d.verifiedViaDigiLocker).length;
            return (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => onOpenMember(m.id)}
                  className="group flex w-full items-center gap-3 px-5 py-3.5 text-left transition-colors hover:bg-canvas"
                >
                  <Avatar name={m.name} index={i} size={36} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-semibold text-ink">
                        {m.name}
                      </span>
                      {m.isPrimary && (
                        <span className="shrink-0 rounded bg-canvas-alt px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-muted">
                          Primary
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-ink-muted">
                      {m.relation} ·{" "}
                      {m.documents.length === 0
                        ? "No docs yet"
                        : `${m.documents.length} doc${m.documents.length === 1 ? "" : "s"}${
                            verifiedCount > 0 ? ` (${verifiedCount} verified)` : ""
                          }`}
                    </p>
                  </div>
                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:text-ink"
                    aria-hidden="true"
                  />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
