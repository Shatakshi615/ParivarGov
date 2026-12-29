"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Check } from "lucide-react";
import { useFamily } from "@/context/FamilyContext";
import { addDays, todayISO } from "@/lib/dates";
import { shareOnWhatsApp } from "@/lib/share";
import { SCHEMES } from "@/lib/demo-data";
import { findDocument, formatReadableDate, matchSchemesForMember, schemeDateLabel } from "@/lib/scheme-matcher";
import { Avatar, PageHeader, Tabs } from "@/components/kit";
import { inputCls, linkBtn, primaryBtn, quietBtn } from "@/components/ui";

export function PrepareTab() {
  const {
    familyProfile,
    selectedMemberIdForPrepare,
    selectedSchemeIdForPrepare,
    addCalendarEvent,
    saveDocument,
    removeDocument,
    openMember,
    pushToast,
  } = useFamily();

  const [memberId, setMemberId] = useState(selectedMemberIdForPrepare || familyProfile?.members[0]?.id || "");
  const [schemeId, setSchemeId] = useState(selectedSchemeIdForPrepare || "");
  const [activeSubTab, setActiveSubTab] = useState<"online" | "offline" | "specs">("online");

  // Another page asked to open a particular person and scheme
  useEffect(() => {
    if (selectedMemberIdForPrepare) setMemberId(selectedMemberIdForPrepare);
    if (selectedSchemeIdForPrepare) setSchemeId(selectedSchemeIdForPrepare);
  }, [selectedMemberIdForPrepare, selectedSchemeIdForPrepare]);

  const activeMember = useMemo(
    () => familyProfile?.members.find((m) => m.id === memberId) || familyProfile?.members[0] || null,
    [familyProfile, memberId]
  );

  const matchedForMember = useMemo(() => {
    if (!activeMember || !familyProfile) return [];
    return matchSchemesForMember(activeMember, familyProfile);
  }, [activeMember, familyProfile]);

  const selectedMatch = useMemo(() => {
    const exact = matchedForMember.find((m) => m.scheme.id === schemeId);
    if (exact) return exact;
    if (!schemeId && matchedForMember[0]) return matchedForMember[0];
    const fallbackScheme = SCHEMES.find((s) => s.id === schemeId) || SCHEMES[0];
    const readyDocs =
      activeMember && familyProfile
        ? fallbackScheme.requiredDocuments.filter((d) => findDocument(activeMember, familyProfile, d))
        : [];
    return {
      scheme: fallbackScheme,
      readyDocs,
      missingDocs: fallbackScheme.requiredDocuments.filter((d) => !readyDocs.includes(d)),
      readinessPercent: Math.round((readyDocs.length / (fallbackScheme.requiredDocuments.length || 1)) * 100),
    };
  }, [matchedForMember, schemeId, activeMember, familyProfile]);
  
  const { scheme, readyDocs, missingDocs } = selectedMatch;
  const isMatched = matchedForMember.some((m) => m.scheme.id === scheme.id);
  const otherSchemes = SCHEMES.filter((s) => !matchedForMember.some((m) => m.scheme.id === s.id));

  const checklistText = () => {
    const lines = [
      `*${scheme.name}* (${scheme.level})`,
      activeMember ? `For: ${activeMember.name} (${activeMember.relation})` : "",
      schemeDateLabel(scheme),
      `Website: ${scheme.officialUrl}`,
      "",
      `Ready: ${readyDocs.join(", ") || "none yet"}`,
      `Still needed: ${missingDocs.join(", ") || "nothing"}`,
      "",
      "How to apply online:",
      ...scheme.onlineSteps.map((s, i) => `${i + 1}. ${s}`),
      "",
      `Files: ${scheme.fileSpecs.join("; ")}`,
    ].filter((line, i, all) => line !== "" || all[i - 1] !== "");
    return lines.join("\n").trim();
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(checklistText());
      pushToast("Checklist copied.", "success");
    } catch {
      pushToast("Your browser blocked copying. Use Share on WhatsApp instead.", "error");
    }
  };

  const markAsReady = (docType: string) => {
    if (!activeMember) return;
    saveDocument(activeMember.id, {
      docType,
      label: docType,
      maskedNumber: "",
      verifiedViaDigiLocker: false,
      selfDeclared: true,
      nameOnDoc: "",
    });
  };

  const handleSetReminder = () => {
    // Schemes without a fixed date get a nudge in two weeks, marked as our suggestion
    const upcoming = scheme.deadline !== null && scheme.deadline >= todayISO();
    const official = upcoming && (scheme.deadlineType === "last_date" || scheme.deadlineType === "scheme_end");
    const date = upcoming ? scheme.deadline! : addDays(todayISO(), 14);
    const added = addCalendarEvent({
      title: scheme.shortName,
      date,
      dateType: official ? "official" : "suggested",
      memberId: activeMember?.id,
      schemeId: scheme.id,
      category: scheme.category,
      memberName: activeMember?.name || "Household",
      description: scheme.benefitSummary,
      whyItMatters: scheme.deadlineNote,
      requiredDocuments: scheme.requiredDocuments,
      sourceUrl: scheme.officialUrl,
      addedFrom: "prepare",
    });
    if (added) {
      pushToast(`Reminder set for ${formatReadableDate(date)}.`, "success");
    } else {
      pushToast(`"${scheme.shortName}" is already on your Track calendar.`, "info");
    }
  };

  const steps = activeSubTab === "online" ? scheme.onlineSteps : scheme.offlineSteps;

  const schemeRow = (s: (typeof SCHEMES)[number], detail: string) => (
    <li key={s.id}>
      <button
        type="button"
        aria-current={scheme.id === s.id ? "true" : undefined}
        onClick={() => setSchemeId(s.id)}
        className={`block w-full rounded-md px-3 py-2.5 text-left ${scheme.id === s.id ? "bg-verified-bg" : "hover:bg-canvas"}`}
      >
        <span className={`block ${scheme.id === s.id ? "font-semibold" : "font-medium"}`}>{s.shortName}</span>
        <span className="block text-sm text-ink-muted">{detail}</span>
      </button>
    </li>
  );

  return (
    <>
      <PageHeader title="Schemes" intro="See what fits each person, what papers they need and how to apply." />

      {familyProfile && familyProfile.members.length > 0 ? (
        <div role="group" aria-label="Family member" className="-mx-4 mb-8 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          {familyProfile.members.map((m, i) => (
            <button
              key={m.id}
              type="button"
              aria-pressed={activeMember?.id === m.id}
              onClick={() => {
                setMemberId(m.id);
                setSchemeId("");
              }}
              className={`flex min-h-11 shrink-0 items-center gap-2.5 rounded-md border px-2.5 pr-4 ${
                activeMember?.id === m.id ? "border-brand bg-verified-bg font-semibold" : "border-border-cool hover:bg-canvas"
              }`}
            >
              <Avatar name={m.name} index={i} size={26} />
              {m.name.split(" ")[0]}
            </button>
          ))}
        </div>
      ) : (
        <p className="mb-8">
          <button type="button" className={linkBtn} onClick={() => openMember("new")}>Add your family</button> to see which schemes fit.
        </p>
      )}

      <div className="grid gap-x-8 gap-y-8 @2xl:grid-cols-[14rem_minmax(0,1fr)] @4xl:grid-cols-[17rem_minmax(0,1fr)] @7xl:gap-x-12 @7xl:grid-cols-[21rem_minmax(0,1fr)]">
        <label className="@2xl:hidden">
          <span className="mb-1 block font-medium">Scheme</span>
          <select value={scheme.id} onChange={(e) => setSchemeId(e.target.value)} className={inputCls}>
            {matchedForMember.length > 0 && (
              <optgroup label={`May fit ${activeMember?.name.split(" ")[0]}`}>
                {matchedForMember.map((m) => <option key={m.scheme.id} value={m.scheme.id}>{m.scheme.shortName}</option>)}
              </optgroup>
            )}
            <optgroup label="Other schemes">
              {otherSchemes.map((s) => <option key={s.id} value={s.id}>{s.shortName}</option>)}
            </optgroup>
          </select>
        </label>

        <nav aria-label="Schemes" className="hidden @2xl:block">
          {matchedForMember.length > 0 && (
            <>
              <h2 className="px-3 pb-1 font-semibold">May fit {activeMember?.name.split(" ")[0]}</h2>
              <ul className="mb-6">
                {matchedForMember.map((m) =>
                  schemeRow(
                    m.scheme,
                    m.missingDocs.length === 0 ? "Documents ready" : `${m.readyDocs.length} of ${m.scheme.requiredDocuments.length} documents`
                  )
                )}
              </ul>
            </>
          )}
          <h2 className="px-3 pb-1 font-semibold">Other schemes</h2>
          <ul>{otherSchemes.map((s) => schemeRow(s, s.state === "All" ? "All India" : s.state))}</ul>
        </nav>

        <article className="min-w-0">
          <h2 className="text-2xl font-bold leading-tight">{scheme.name}</h2>
          <p className="mt-2 max-w-2xl text-ink-secondary">{scheme.benefitSummary}</p>
          {activeMember && !isMatched && (
            <p className="mt-3 font-medium text-renewal">
              This may not fit {activeMember.name.split(" ")[0]}, going by age, income, state or occupation.
            </p>
          )}

          <div className="mt-5 border-l-4 border-border-strong pl-4">
            <p className="font-semibold">{schemeDateLabel(scheme)}</p>
            <p className="max-w-2xl text-ink-secondary">{scheme.deadlineNote}</p>
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            <a href={scheme.officialUrl} target="_blank" rel="noopener noreferrer" className={primaryBtn}>Go to official website</a>
            <button type="button" onClick={handleSetReminder} className={quietBtn}>Set reminder</button>
            <button type="button" onClick={() => shareOnWhatsApp(checklistText())} className={quietBtn}>Share on WhatsApp</button>
          </div>

          <div className="mt-10 grid items-start gap-x-12 gap-y-10 @5xl:grid-cols-2">
          <section>
            <div className="flex items-baseline justify-between gap-4 border-b border-border-cool pb-2">
              <h3 className="text-lg font-semibold">Documents</h3>
              <p className={missingDocs.length === 0 ? "font-medium text-verified" : "text-ink-muted"}>
                {missingDocs.length === 0 ? "All ready" : `${readyDocs.length} of ${scheme.requiredDocuments.length} ready`}
              </p>
            </div>
            <ul>
              {scheme.requiredDocuments.map((doc) => {
                const saved = activeMember && familyProfile ? findDocument(activeMember, familyProfile, doc) : undefined;
                const own = !!saved?.selfDeclared && !!activeMember?.documents.includes(saved);
                const locked = !activeMember || (!!saved && !own);
                return (
                  <li key={doc} className="border-b border-border-cool last:border-0">
                    <label className={`flex min-h-12 items-center gap-3 py-2 ${locked ? "" : "cursor-pointer"}`}>
                      {saved && !own ? (
                        <span aria-hidden className="flex h-5 w-5 shrink-0 items-center justify-center rounded-[3px] bg-brand text-white">
                          <Check className="h-4 w-4" strokeWidth={3} />
                        </span>
                      ) : (
                        <input
                          type="checkbox"
                          className="h-5 w-5 shrink-0 accent-brand"
                          checked={!!saved}
                          disabled={locked}
                          onChange={() => (saved && activeMember ? removeDocument(activeMember.id, saved.docType) : markAsReady(doc))}
                        />
                      )}
                      <span className="flex-1">{doc}</span>
                      {saved && !own && <span className="text-sm text-ink-muted">Saved</span>}
                    </label>
                  </li>
                );
              })}
            </ul>
            {missingDocs.length > 0 && activeMember && (
              <p className="mt-2 text-sm text-ink-muted">Tick the ones you already have at home.</p>
            )}
          </section>

          <section>
            <h3 className="mb-3 text-lg font-semibold">How to apply</h3>
            <Tabs
              label="How to apply"
              value={activeSubTab}
              onChange={setActiveSubTab}
              options={[["online", "Online"], ["offline", "In person"], ["specs", "File rules"]]}
            />
            {activeSubTab === "specs" ? (
              <ul className="mt-5 list-disc space-y-3 pl-5 marker:text-border-strong">
                {scheme.fileSpecs.map((s) => <li key={s}>{s}</li>)}
                <li className="text-ink-muted">Limits can change. The upload page shows the current ones.</li>
              </ul>
            ) : (
              <ol className="mt-5 list-decimal space-y-3 pl-6 marker:font-semibold marker:text-ink-muted">
                {steps.map((s) => <li key={s} className="pl-1">{s}</li>)}
              </ol>
            )}
          </section>

          </div>

          <p className="mt-10 flex flex-wrap gap-x-5 gap-y-2 border-t border-border-cool pt-4 text-sm text-ink-muted">
            <span>Checked on {formatReadableDate(scheme.lastChecked)}. Confirm on {scheme.portalName} before you apply.</span>
            <button type="button" onClick={handleCopy} className="underline underline-offset-2 hover:text-ink">Copy checklist</button>
          </p>
        </article>
      </div>
    </>
  );
}
