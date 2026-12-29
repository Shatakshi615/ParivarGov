"use client";

import React from "react";
import {
  CalendarDays,
  FileSearch,
  Landmark,
  MessageSquareWarning,
} from "lucide-react";
import type { TabId } from "@/types/parivargov";

interface QuickActionsCardProps {
  onNavigate: (tab: TabId) => void;
}

const ACTIONS: Array<{
  id: TabId;
  title: string;
  desc: string;
  icon: typeof FileSearch;
  tone: string;
}> = [
  {
    id: "scan",
    title: "Scan Docs",
    desc: "Compare 2 IDs for typos",
    icon: FileSearch,
    tone: "bg-compliance-bg text-compliance",
  },
  {
    id: "decode",
    title: "Check Message",
    desc: "Spot scam SMS & notices",
    icon: MessageSquareWarning,
    tone: "bg-renewal-bg text-renewal",
  },
  {
    id: "prepare",
    title: "Schemes",
    desc: "Checklists & steps",
    icon: Landmark,
    tone: "bg-scheme-bg text-scheme",
  },
  {
    id: "track",
    title: "Calendar",
    desc: "Agenda & month grid",
    icon: CalendarDays,
    tone: "bg-verified-bg text-verified",
  },
];

export function QuickActionsCard({ onNavigate }: QuickActionsCardProps) {
  return (
    <section
      aria-label="Quick actions"
      className="flex h-full flex-col rounded-xl border border-border-cool bg-surface p-5"
    >
      <div className="border-b border-border-cool pb-4">
        <h2 className="text-base font-bold leading-tight text-ink">Quick Actions</h2>
        <p className="mt-0.5 text-xs text-ink-muted">
          Jump straight into common tasks
        </p>
      </div>

      <div className="mt-4 grid flex-1 grid-cols-2 grid-rows-2 gap-3">
        {ACTIONS.map((action) => {
          const Icon = action.icon;
          return (
            <button
              key={action.id}
              type="button"
              onClick={() => onNavigate(action.id)}
              className="flex h-full flex-col justify-between rounded-xl border border-border-cool bg-canvas/50 p-3.5 text-left transition-colors hover:border-border-strong hover:bg-canvas"
            >
              <span
                aria-hidden="true"
                className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${action.tone}`}
              >
                <Icon className="h-4 w-4" strokeWidth={2} />
              </span>
              <div className="mt-3">
                <span className="block text-xs font-bold leading-tight text-ink">
                  {action.title}
                </span>
                <span className="mt-0.5 block text-[11px] leading-snug text-ink-muted">
                  {action.desc}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
