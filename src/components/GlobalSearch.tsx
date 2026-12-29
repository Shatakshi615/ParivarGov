"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  ClipboardCheck,
  FileSearch,
  LayoutDashboard,
  Search,
  ShieldAlert,
  Users,
  X,
} from "lucide-react";
import { useFamily } from "@/context/FamilyContext";
import { SCHEMES } from "@/lib/demo-data";
import { formatReadableDate } from "@/lib/scheme-matcher";
import type { TabId } from "@/types/parivargov";

interface SearchResultItem {
  id: string;
  group: "Schemes" | "Family" | "Deadlines" | "Pages";
  title: string;
  subtitle: string;
  badge?: string;
  icon: "scheme" | "family" | "deadline" | "page";
  onSelect: () => void;
}

const PAGE_ITEMS: Array<{ id: TabId; title: string; subtitle: string }> = [
  { id: "dashboard", title: "Dashboard", subtitle: "Overview, alerts & scheme readiness" },
  { id: "onboard", title: "Family Members", subtitle: "Add members & match schemes" },
  { id: "scan", title: "Scan Mismatch", subtitle: "Compare two documents for typos & DOB" },
  { id: "prepare", title: "Prepare Checklists", subtitle: "Online/offline steps & file size rules" },
  { id: "track", title: "Track Calendar", subtitle: "Agenda & Month Grid deadlines" },
  { id: "decode", title: "Decode Scam / Circular", subtitle: "Check SMS, WhatsApp & circulars" },
];

export function GlobalSearch({ onDark = false }: { onDark?: boolean }) {
  const {
    familyProfile,
    calendarEvents,
    setActiveTab,
    openPrepareFor,
    openMember,
  } = useFamily();

  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);

  const inputId = useId();
  const mobileInputId = useId();
  const listboxId = useId();
  const mobileListboxId = useId();

  // Build searchable catalog
  const allResults = useMemo<SearchResultItem[]>(() => {
    const q = query.trim().toLowerCase();

    const schemeItems: SearchResultItem[] = SCHEMES.filter((s) => {
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.shortName.toLowerCase().includes(q) ||
        s.level.toLowerCase().includes(q) ||
        s.state.toLowerCase().includes(q) ||
        s.benefitSummary.toLowerCase().includes(q)
      );
    }).map((s) => ({
      id: `scheme-${s.id}`,
      group: "Schemes",
      title: s.shortName,
      subtitle: `${s.level} · ${s.state} · ${s.deadline ? `Due ${formatReadableDate(s.deadline)}` : "Open year-round"}`,
      badge: s.category === "compliance" ? "Compliance" : s.category === "renewal" ? "Renewal" : "Scheme",
      icon: "scheme",
      onSelect: () => {
        const defaultMember = familyProfile?.members[0]?.id || "";
        openPrepareFor(defaultMember, s.id);
      },
    }));

    const memberItems: SearchResultItem[] = (familyProfile?.members || [])
      .filter((m) => {
        if (!q) return false; // show members on active search
        return (
          m.name.toLowerCase().includes(q) ||
          m.relation.toLowerCase().includes(q) ||
          m.occupationOrRole.toLowerCase().includes(q)
        );
      })
      .map((m) => ({
        id: `member-${m.id}`,
        group: "Family",
        title: m.name,
        subtitle: `${m.relation} · ${m.occupationOrRole.replace(/_/g, " ")}${m.age ? ` · ${m.age} yrs` : ""}`,
        badge: m.isPrimary ? "Primary" : "Member",
        icon: "family",
        onSelect: () => {
          openMember(m.id);
        },
      }));

    const deadlineItems: SearchResultItem[] = calendarEvents
      .filter((e) => {
        if (!q) return false;
        return (
          e.title.toLowerCase().includes(q) ||
          e.memberName.toLowerCase().includes(q) ||
          e.category.toLowerCase().includes(q) ||
          e.description.toLowerCase().includes(q)
        );
      })
      .map((e) => ({
        id: `deadline-${e.id}`,
        group: "Deadlines",
        title: e.title,
        subtitle: `${e.memberName} · Due ${formatReadableDate(e.date)}`,
        badge: e.category,
        icon: "deadline",
        onSelect: () => {
          setActiveTab("track");
        },
      }));

    const pageItems: SearchResultItem[] = PAGE_ITEMS.filter((p) => {
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.subtitle.toLowerCase().includes(q)
      );
    }).map((p) => ({
      id: `page-${p.id}`,
      group: "Pages",
      title: p.title,
      subtitle: p.subtitle,
      icon: "page",
      onSelect: () => {
        setActiveTab(p.id);
      },
    }));

    if (!q) {
      return [...pageItems.slice(0, 4), ...schemeItems.slice(0, 4)];
    }

    return [...memberItems, ...deadlineItems, ...schemeItems, ...pageItems].slice(0, 12);
  }, [query, familyProfile, calendarEvents, openPrepareFor, setActiveTab, openMember]);

  // Reset active highlight when results change
  useEffect(() => {
    setActiveIndex(allResults.length > 0 ? 0 : -1);
  }, [query, allResults.length]);

  // Global keyboard shortcut: Ctrl+K / Cmd+K or "/" (when not typing in an input)
  useEffect(() => {
    const handleGlobalKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (window.innerWidth < 768) {
          setMobileOpen(true);
          setTimeout(() => mobileInputRef.current?.focus(), 40);
        } else {
          inputRef.current?.focus();
          setIsOpen(true);
        }
      } else if (
        e.key === "/" &&
        !["INPUT", "TEXTAREA", "SELECT"].includes(
          (document.activeElement?.tagName || "").toUpperCase()
        )
      ) {
        e.preventDefault();
        if (window.innerWidth < 768) {
          setMobileOpen(true);
          setTimeout(() => mobileInputRef.current?.focus(), 40);
        } else {
          inputRef.current?.focus();
          setIsOpen(true);
        }
      }
    };
    window.addEventListener("keydown", handleGlobalKey);
    return () => window.removeEventListener("keydown", handleGlobalKey);
  }, []);

  // Close desktop dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const selectResult = (item: SearchResultItem) => {
    item.onSelect();
    setIsOpen(false);
    setMobileOpen(false);
    setQuery("");
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!isOpen && !mobileOpen) setIsOpen(true);
      setActiveIndex((prev) => (prev + 1) % Math.max(allResults.length, 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) =>
        prev <= 0 ? Math.max(allResults.length - 1, 0) : prev - 1
      );
    } else if (e.key === "Home" && allResults.length > 0) {
      e.preventDefault();
      setActiveIndex(0);
    } else if (e.key === "End" && allResults.length > 0) {
      e.preventDefault();
      setActiveIndex(allResults.length - 1);
    } else if (e.key === "Enter" && activeIndex >= 0 && allResults[activeIndex]) {
      e.preventDefault();
      selectResult(allResults[activeIndex]);
    } else if (e.key === "Escape") {
      setIsOpen(false);
      setMobileOpen(false);
      inputRef.current?.blur();
    }
  };

  const renderIcon = (item: SearchResultItem) => {
    switch (item.icon) {
      case "family":
        return <Users className="h-4 w-4 text-verified shrink-0" />;
      case "deadline":
        return <CalendarDays className="h-4 w-4 text-compliance shrink-0" />;
      case "scheme":
        return <ClipboardCheck className="h-4 w-4 text-scheme shrink-0" />;
      default:
        if (item.id === "page-scan") return <FileSearch className="h-4 w-4 text-ink-secondary shrink-0" />;
        if (item.id === "page-decode") return <ShieldAlert className="h-4 w-4 text-ink-secondary shrink-0" />;
        return <LayoutDashboard className="h-4 w-4 text-ink-secondary shrink-0" />;
    }
  };

  const liveAnnouncement = query.trim()
    ? allResults.length === 0
      ? `No results found for ${query}`
      : `${allResults.length} result${allResults.length === 1 ? "" : "s"} found for ${query}`
    : isOpen || mobileOpen
      ? `Showing ${allResults.length} quick suggestions`
      : "";

  const renderResultsList = (listId: string) => (
    <ul
      id={listId}
      role="listbox"
      aria-label="Search suggestions"
      className="max-h-80 overflow-y-auto py-1.5 divide-y divide-border-cool/60"
    >
      {allResults.length === 0 ? (
        <li className="px-4 py-6 text-center text-xs text-ink-muted">
          No matching schemes, family members, or deadlines for{" "}
          <span className="font-semibold text-ink">&ldquo;{query}&rdquo;</span>.
        </li>
      ) : (
        allResults.map((item, idx) => {
          const isActive = idx === activeIndex;
          return (
            <li
              key={item.id}
              id={`${listId}-opt-${idx}`}
              role="option"
              aria-selected={isActive}
              onMouseEnter={() => setActiveIndex(idx)}
              onClick={() => selectResult(item)}
              className={`px-3.5 py-2.5 flex items-center gap-3 cursor-pointer transition-colors ${
                isActive ? "bg-scheme-bg" : "bg-surface hover:bg-canvas"
              }`}
            >
              <div className="h-8 w-8 rounded-lg bg-canvas border border-border-cool flex items-center justify-center shrink-0">
                {renderIcon(item)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs sm:text-sm font-semibold text-ink truncate">
                    {item.title}
                  </span>
                  <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-canvas-alt text-ink-muted shrink-0">
                    {item.badge || item.group}
                  </span>
                </div>
                <p className="text-[11px] text-ink-muted truncate mt-0.5">
                  {item.subtitle}
                </p>
              </div>
              <ArrowRight
                className={`h-3.5 w-3.5 shrink-0 ${
                  isActive ? "text-brand" : "text-ink-muted/60"
                }`}
              />
            </li>
          );
        })
      )}
    </ul>
  );

  return (
    <>
      {/* Screen reader live region */}
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {liveAnnouncement}
      </div>

      {/* Desktop / Tablet Inline Search Bar */}
      <div
        ref={containerRef}
        role="search"
        aria-label="Global search"
        className="hidden md:block relative flex-1 max-w-sm lg:max-w-md mx-2"
      >
        <label htmlFor={inputId} className="sr-only">
          Search schemes, family members, deadlines, or pages
        </label>
        <div className="relative flex items-center">
          <Search
            aria-hidden="true"
            className="h-4 w-4 text-ink-muted absolute left-3 pointer-events-none"
          />
          <input
            ref={inputRef}
            id={inputId}
            type="search"
            role="combobox"
            aria-expanded={isOpen}
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-activedescendant={
              isOpen && activeIndex >= 0
                ? `${listboxId}-opt-${activeIndex}`
                : undefined
            }
            value={query}
            onFocus={() => setIsOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setIsOpen(true);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Search schemes, members, deadlines…"
            className="w-full h-9 rounded-lg border border-border-cool bg-canvas pl-9 pr-14 text-xs sm:text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand/25 focus:border-brand focus:bg-surface transition-all"
          />
          {query ? (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="absolute right-2 p-1 rounded-md text-ink-muted hover:text-ink hover:bg-canvas-alt cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : (
            <kbd
              aria-hidden="true"
              className="hidden lg:inline-flex items-center px-1.5 py-0.5 text-[10px] font-semibold text-ink-muted bg-surface border border-border-cool rounded absolute right-2"
            >
              Ctrl K
            </kbd>
          )}
        </div>

        {/* Desktop Results Dropdown */}
        {isOpen && (
          <div className="absolute left-0 right-0 mt-1.5 rounded-xl border border-border-cool bg-surface shadow-lg overflow-hidden z-50 animate-fade-in">
            <div className="px-3.5 py-2 border-b border-border-cool bg-canvas flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
              <span>{query.trim() ? "Search Results" : "Quick Jump"}</span>
              <span>↑↓ navigate · Enter open · Esc close</span>
            </div>
            {renderResultsList(listboxId)}
          </div>
        )}
      </div>

      {/* Mobile Compact Search Trigger */}
      <button
        type="button"
        onClick={() => {
          setMobileOpen(true);
          setTimeout(() => mobileInputRef.current?.focus(), 40);
        }}
        aria-label="Open search"
        aria-expanded={mobileOpen}
        className={`md:hidden inline-flex items-center justify-center h-9 w-9 rounded-lg transition-colors cursor-pointer shrink-0 ${
          onDark
            ? "text-white hover:bg-shell-hover"
            : "border border-border-cool bg-surface text-ink-secondary hover:text-ink hover:border-border-strong"
        }`}
      >
        <Search className="h-4 w-4" aria-hidden="true" />
      </button>

      {/* Mobile Accessible Search Dialog */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Search ParivarGov"
          className="md:hidden fixed inset-0 z-50 bg-ink/45 backdrop-blur-[2px] flex flex-col p-3 animate-fade-in"
          onClick={() => setMobileOpen(false)}
        >
          <div
            className="w-full rounded-2xl border border-border-cool bg-surface shadow-2xl overflow-hidden mt-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-3 border-b border-border-cool flex items-center gap-2">
              <Search className="h-4 w-4 text-ink-muted shrink-0" aria-hidden="true" />
              <label htmlFor={mobileInputId} className="sr-only">
                Search schemes, family members, deadlines, or pages
              </label>
              <input
                ref={mobileInputRef}
                id={mobileInputId}
                type="search"
                role="combobox"
                aria-expanded={true}
                aria-controls={mobileListboxId}
                aria-autocomplete="list"
                aria-activedescendant={
                  activeIndex >= 0 ? `${mobileListboxId}-opt-${activeIndex}` : undefined
                }
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Search schemes, members, deadlines…"
                className="flex-1 bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close search"
                className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-canvas-alt cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderResultsList(mobileListboxId)}
          </div>
        </div>
      )}
    </>
  );
}
