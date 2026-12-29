"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  CalendarDays,
  ChevronsUpDown,
  CircleHelp,
  FileText,
  Home,
  Landmark,
  MessageSquareWarning,
  Plus,
  Users,
} from "lucide-react";
import { useFamily } from "@/context/FamilyContext";
import { ChatPanel } from "@/components/ChatPanel";
import { GlobalSearch } from "@/components/GlobalSearch";
import { AccessibilityMenu } from "@/components/AccessibilityMenu";
import { Avatar, Logo } from "@/components/kit";
import type { Language, TabId } from "@/types/parivargov";

const NAV: Array<{ id: TabId; label: string; short: string; icon: typeof Home }> = [
  { id: "dashboard", label: "Home", short: "Home", icon: Home },
  { id: "prepare", label: "Schemes", short: "Schemes", icon: Landmark },
  { id: "scan", label: "Documents", short: "Documents", icon: FileText },
  { id: "track", label: "Calendar", short: "Calendar", icon: CalendarDays },
  { id: "decode", label: "Check a message", short: "Messages", icon: MessageSquareWarning },
];

const LANGUAGES: Array<[Language, string]> = [
  ["en", "English"],
  ["hi", "हिन्दी"],
  ["te", "తెలుగు"],
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { activeTab, setActiveTab, familyProfile, openMember, openMemberId } = useFamily();
  const [chatOpen, setChatOpen] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [activeTab, openMemberId]);

  const navItem = (active: boolean) =>
    `flex w-full items-center gap-3 rounded-md px-3 min-h-10 text-left transition-colors ${
      active ? "bg-white font-semibold text-shell" : "text-shell-text hover:bg-shell-hover hover:text-white"
    }`;

  return (
    <div className="min-h-screen">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-surface focus:px-4 focus:py-2"
      >
        Skip to content
      </a>

      <aside className="on-shell fixed inset-y-0 z-30 hidden w-64 flex-col bg-shell lg:flex">
        <div className="px-5 pb-5 pt-6">
          <Logo onDark />
        </div>
        <nav aria-label="Main" className="flex-1 overflow-y-auto px-2">
          {NAV.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-current={activeTab === id ? "page" : undefined}
              onClick={() => setActiveTab(id)}
              className={navItem(activeTab === id)}
            >
              <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.9} />
              {label}
            </button>
          ))}

          <div className="mt-6 flex items-center justify-between pl-3 pr-1">
            <button
              type="button"
              onClick={() => openMember(null)}
              className="rounded py-1 font-semibold text-white hover:underline underline-offset-2"
            >
              Family
            </button>
            <button
              type="button"
              onClick={() => openMember("new")}
              aria-label="Add people to the family"
              title="Add people"
              className="rounded-md p-1.5 text-shell-text hover:bg-shell-hover hover:text-white"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-1">
            {familyProfile?.members.map((m, i) => {
              const active = activeTab === "onboard" && openMemberId === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-current={active ? "page" : undefined}
                  onClick={() => openMember(m.id)}
                  className={navItem(active)}
                >
                  <Avatar name={m.name} index={i} size={22} />
                  <span className="truncate">{m.name}</span>
                  {m.isPrimary && <span className={`ml-auto text-sm ${active ? "" : "opacity-70"}`}>you</span>}
                </button>
              );
            })}
          </div>
        </nav>
        <div className="space-y-1 p-2">
          <button type="button" aria-expanded={chatOpen} onClick={() => setChatOpen((v) => !v)} className={navItem(false)}>
            <CircleHelp className="h-[18px] w-[18px]" strokeWidth={1.9} />
            Ask a question
          </button>
          <AccountMenu />
        </div>
      </aside>

      <header className="on-shell sticky top-0 z-20 flex h-14 items-center justify-between bg-shell pl-4 pr-1 lg:hidden">
        <Logo onDark />
        <div className="flex items-center gap-0.5">
          <GlobalSearch onDark />
          <AccessibilityMenu onDark />
          <button
            type="button"
            aria-label="Ask a question"
            onClick={() => setChatOpen(true)}
            className="inline-flex h-11 w-11 items-center justify-center text-white"
          >
            <CircleHelp className="h-5 w-5" />
          </button>
          <AccountMenu compact />
        </div>
      </header>

      <div className={`lg:pl-64 ${chatOpen ? "xl:pr-96" : ""}`}>
        {/* Desktop sticky utility header with accessible global search & accessibility menu */}
        <header className="sticky top-0 z-20 hidden h-16 items-center justify-between gap-4 border-b border-border-cool bg-surface/95 px-6 backdrop-blur-md lg:flex xl:px-8 2xl:px-10">
          <GlobalSearch />
          <div className="flex items-center gap-2 shrink-0">
            <AccessibilityMenu />
            <button
              type="button"
              aria-expanded={chatOpen}
              onClick={() => setChatOpen((v) => !v)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-cool bg-surface px-3 text-xs font-semibold text-ink-secondary transition-colors hover:border-border-strong hover:text-ink"
            >
              <CircleHelp className="h-4 w-4" aria-hidden="true" />
              <span>Ask</span>
            </button>
          </div>
        </header>
        <main id="main" className="mx-auto w-full max-w-[112rem] px-4 pb-28 pt-6 sm:px-6 lg:pb-12 lg:pt-8 xl:px-8 2xl:px-10">
          {/* Pages lay themselves out by the space they really have, so an open chat panel counts too */}
          <div className="@container">{children}</div>
        </main>
      </div>

      <nav aria-label="Main" className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-border-cool bg-surface lg:hidden">
        <div className="grid grid-cols-6">
          {[NAV[0], { id: "onboard" as TabId, short: "Family", icon: Users }, ...NAV.slice(1)].map(({ id, short, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => (id === "onboard" ? openMember(null) : setActiveTab(id))}
                className={`flex min-h-14 flex-col items-center justify-center gap-1 text-xs ${
                  active ? "font-semibold text-brand" : "text-ink-secondary"
                }`}
              >
                <Icon className="h-5 w-5" strokeWidth={active ? 2.3 : 1.8} />
                {short}
              </button>
            );
          })}
        </div>
      </nav>

      <ChatPanel open={chatOpen} onClose={() => setChatOpen(false)} />
    </div>
  );
}

/** Everything about the account sits here, so pages stay about the family. */
function AccountMenu({ compact = false }: { compact?: boolean }) {
  const { authUser, familyProfile, language, setLanguage, loadDemoFamily, clearWorkspace, signOut } = useFamily();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const name = authUser?.fullName || "Account";
  const index = Math.max(0, familyProfile?.members.findIndex((m) => m.isPrimary) ?? 0);
  const item = "block w-full px-4 py-2 text-left hover:bg-canvas";
  const run = (fn: () => void) => () => {
    setOpen(false);
    fn();
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={compact ? "Account" : undefined}
        onClick={() => setOpen((v) => !v)}
        className={
          compact
            ? "inline-flex h-11 w-11 items-center justify-center"
            : "flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-white hover:bg-shell-hover"
        }
      >
        <Avatar name={name} index={index} size={28} />
        {!compact && (
          <>
            <span className="min-w-0 flex-1 truncate">{name}</span>
            <ChevronsUpDown className="h-4 w-4 text-shell-text" />
          </>
        )}
      </button>
      {open && (
        <div
          className={`absolute z-40 w-64 rounded-md border border-border-cool bg-surface py-2 text-ink shadow-lg ${
            compact ? "right-1 top-12" : "bottom-14 left-0"
          }`}
        >
          <p className="truncate px-4 pb-2 text-sm text-ink-muted">{authUser?.email}</p>
          <label className="block border-y border-border-cool px-4 py-3">
            <span className="mb-1 block text-sm text-ink-muted">Language for answers</span>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as Language)}
              className="w-full rounded-md border border-border-strong bg-surface px-2 py-1.5"
            >
              {LANGUAGES.map(([code, label]) => (
                <option key={code} value={code}>{label}</option>
              ))}
            </select>
          </label>
          <div className="pt-2">
            <button type="button" className={item} onClick={run(loadDemoFamily)}>Open the sample family</button>
            <button type="button" className={`${item} text-compliance`} onClick={run(clearWorkspace)}>Delete this family&apos;s data</button>
            <button type="button" className={item} onClick={run(signOut)}>Sign out</button>
          </div>
        </div>
      )}
    </div>
  );
}
