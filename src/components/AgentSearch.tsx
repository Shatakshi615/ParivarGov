"use client";

import React, { useState } from "react";
import { useFamily } from "@/context/FamilyContext";
import { StepLoader } from "@/components/StepLoader";
import { callApi, errorText } from "@/lib/api";
import { formatReadableDate, matchSchemesForMember } from "@/lib/scheme-matcher";
import { ErrorText, Sources } from "@/components/kit";
import { linkBtn, quietBtn } from "@/components/ui";
import type { DiscoverResponse, FamilyMember } from "@/types/parivargov";

const STEPS = [
  "Searching government websites for schemes. This takes one to two minutes.",
  "Looking up the latest dates in official notices.",
  "Comparing with the documents you have saved.",
  "Checking that every link is a government website.",
];

export function AgentSearch({ member }: { member: FamilyMember }) {
  const { familyProfile, language, addCalendarEvent, pushToast } = useFamily();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ memberId: string; name: string; data: DiscoverResponse } | null>(null);

  if (!familyProfile) return null;

  const search = async () => {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const data = await callApi<DiscoverResponse>("/api/discover", {
        language,
        person: {
          age: member.age,
          role: member.occupationOrRole,
          gender: member.gender,
          state: member.state && member.state !== "All" ? member.state : familyProfile.state,
          income: familyProfile.annualFamilyIncome,
          rationCard: familyProfile.rationCardType,
        },
        knownSchemes: matchSchemesForMember(member, familyProfile).map((m) => m.scheme.name),
        savedDocuments: member.documents.map((d) => d.docType),
      });
      setResult({ memberId: member.id, name: member.name, data });
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  };

  const remind = (title: string, date: string, description: string, url: string, docs?: string[]) => {
    if (!result) return;
    const added = addCalendarEvent({
      title,
      date,
      category: "scheme",
      memberId: result.memberId,
      memberName: result.name,
      dateType: "official",
      description,
      requiredDocuments: docs,
      sourceUrl: url,
      addedFrom: "search",
    });
    pushToast(added ? "Added to the family calendar." : "This is already on the calendar.", added ? "success" : "info");
  };

  const failed = result?.data.agents.filter((a) => a.status === "failed") ?? [];

  return (
    <div className="space-y-6">
      {!loading && (
        <div>
          <button type="button" onClick={search} className={quietBtn}>
            {result ? "Search again" : "Search government websites for more"}
          </button>
          {!result && (
            <p className="mt-2 text-sm text-ink-muted">
              Uses age, state, income and occupation. Names and ID numbers are not sent.
            </p>
          )}
        </div>
      )}
      <StepLoader active={loading} steps={STEPS} intervalMs={20000} />
      <ErrorText>{error}</ErrorText>

      {result && (
        <div aria-live="polite" className="space-y-6">
          <div>
            <h3 className="text-lg font-semibold">What we found</h3>
            <p className="max-w-2xl text-ink-secondary">{result.data.summary}</p>
            {failed.length > 0 && (
              <p className="mt-2 text-renewal">Part of the search did not finish, so some results may be missing.</p>
            )}
          </div>
          {result.data.schemes.length === 0 && (
            <p className="text-ink-secondary">No other scheme could be confirmed on a government website this time.</p>
          )}
          <ul className="border-t border-border-cool">
            {result.data.schemes.map((s) => (
              <li key={s.name} className="border-b border-border-cool">
                <details className="group">
                  <summary className="flex items-baseline justify-between gap-6 py-3 hover:bg-canvas">
                    <span className="font-medium">{s.name}</span>
                    <span className="shrink-0 text-ink-muted">
                      {s.deadline ? `Last date ${formatReadableDate(s.deadline)}` : "No last date found"}
                    </span>
                  </summary>
                  <div className="max-w-2xl space-y-3 pb-5 text-ink-secondary">
                    <p>{s.benefit}</p>
                    <p>{s.whyItFits}</p>
                    {s.documents.length > 0 && <p>Documents: {s.documents.join(", ")}</p>}
                    <div className="flex flex-wrap gap-2 pt-1">
                      <a href={s.officialUrl} target="_blank" rel="noopener noreferrer" className={quietBtn}>Go to official website</a>
                      {s.deadline && (
                        <button type="button" onClick={() => remind(s.name, s.deadline!, s.benefit, s.officialUrl, s.documents)} className={quietBtn}>
                          Set reminder
                        </button>
                      )}
                    </div>
                  </div>
                </details>
              </li>
            ))}
          </ul>
          {result.data.deadlines.length > 0 && (
            <div>
              <h3 className="text-lg font-semibold">Dates for the schemes above</h3>
              <ul>
                {result.data.deadlines.map((d) => (
                  <li key={d.schemeName} className="border-b border-border-cool py-3">
                    <p className="font-medium">{d.schemeName}</p>
                    <p className="max-w-2xl text-ink-secondary">{d.note}</p>
                    {d.date && (
                      <button type="button" onClick={() => remind(d.schemeName, d.date!, d.note, d.officialUrl)} className={`${linkBtn} mt-1`}>
                        Set reminder for {formatReadableDate(d.date)}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <Sources items={result.data.sources} />
          <p className="text-sm text-ink-muted">Found by AI. Confirm on the official website before you apply.</p>
        </div>
      )}
    </div>
  );
}
