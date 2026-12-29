"use client";

import React, { useRef, useState } from "react";
import { useFamily } from "@/context/FamilyContext";
import { StepLoader } from "@/components/StepLoader";
import { SAMPLE_MISMATCH_REPORT } from "@/lib/demo-data";
import { SingleScan } from "@/components/SingleScan";
import { callApi, errorText } from "@/lib/api";
import { diffChars } from "@/lib/doc-compare";
import { Avatar, ErrorText, Field, Notice, PageHeader, SectionTitle, Tabs } from "@/components/kit";
import { inputCls, linkBtn, primaryBtn, quietBtn } from "@/components/ui";
import { formatReadableDate } from "@/lib/scheme-matcher";
import type { MismatchReport, VerifiedDocMeta } from "@/types/parivargov";

const SCAN_STEPS = ["Reading both documents…", "Comparing names and birth dates letter by letter…"];

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
const MAX_FILE_BYTES = 8 * 1024 * 1024; // 8 MB

function highlightDiff(a: string, b: string) {
  const marks = diffChars(a, b);
  const render = (text: string, flags: boolean[]) =>
    [...text].map((ch, i) => (
      <span
        key={i}
        className={
          flags[i]
            ? "bg-compliance-bg text-compliance font-bold underline decoration-2 underline-offset-4"
            : ""
        }
      >
        {ch}
      </span>
    ));
  return { partsA: render(a, marks.a), partsB: render(b, marks.b) };
}

export function ScanTab() {
  const { scanReports, addScanReport, familyProfile, saveDocument, openMember, digiLockerConnected, toggleDigiLocker, language, pushToast } = useFamily();

  const [mode, setMode] = useState<"single" | "compare">("single");
  const [doc1, setDoc1] = useState<File | null>(null);
  const [doc2, setDoc2] = useState<File | null>(null);
  const [doc1Label, setDoc1Label] = useState("Aadhaar Card");
  const [doc2Label, setDoc2Label] = useState("Marksheet");
  const [selectedMember, setSelectedMember] = useState<string>(
    familyProfile?.members[0]?.name || ""
  );
  const [loading, setLoading] = useState(false);
  const [activeReport, setActiveReport] = useState<MismatchReport | null>(
    null
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const input1Ref = useRef<HTMLInputElement>(null);
  const input2Ref = useRef<HTMLInputElement>(null);

  const validateAndSet = (file: File | undefined, slot: 1 | 2) => {
    if (!file) return;
    if (!ACCEPTED_TYPES.includes(file.type)) {
      pushToast("Please upload a JPG, PNG, WebP, or PDF file.", "error");
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      pushToast("The file must be under 8 MB.", "error");
      return;
    }
    setErrorMsg(null);
    if (slot === 1) setDoc1(file);
    else setDoc2(file);
  };

  const handleLoadSample = () => {
    setActiveReport(SAMPLE_MISMATCH_REPORT);
    setMode("compare");
    setErrorMsg(null);
  };

  const handleCompare = async () => {
    if (!doc1 || !doc2) {
      setErrorMsg("Choose both documents first.");
      return;
    }
    setErrorMsg(null);
    setLoading(true);

    try {
      const formData = new FormData();
      formData.append("doc1", doc1);
      formData.append("doc2", doc2);
      formData.append("doc1Hint", doc1Label);
      formData.append("doc2Hint", doc2Label);
      formData.append("language", language);

      const data = await callApi<MismatchReport>("/api/scan-mismatch", formData);

      const report: MismatchReport = {
        ...data,
        memberName: selectedMember,
        id: `scan-${Date.now()}`,
        checkedAt: new Date().toISOString(),
      };
      setActiveReport(report);
      addScanReport(report);
      pushToast(
        report.hasMismatch
          ? "These documents don't match."
          : "These documents match.",
        report.hasMismatch ? "error" : "success"
      );
    } catch (err) {
      const msg = errorText(err);
      setErrorMsg(msg);
      pushToast(msg, "error");
    } finally {
      setLoading(false);
    }
  };

  const reportMember = familyProfile?.members.find((m) => m.name === activeReport?.memberName);
  const isSample = activeReport?.id === SAMPLE_MISMATCH_REPORT.id;

  const handleSaveBoth = () => {
    if (!activeReport || !reportMember) return;
    for (const d of [activeReport.doc1, activeReport.doc2]) {
      const meta: VerifiedDocMeta = {
        docType: d.type,
        label: d.type,
        maskedNumber: d.maskedId || "XXXX-XXXX",
        verifiedViaDigiLocker: false,
        uploadedLocally: true,
        nameOnDoc: d.name,
        dobOnDoc: d.dob,
        expiryDate: d.expiryDate,
      };
      saveDocument(reportMember.id, meta);
    }
    pushToast(`Saved both documents' details for ${reportMember.name}. The files were not kept.`, "success");
  };

  const slots = [
    { slot: 1 as const, file: doc1, label: doc1Label, setLabel: setDoc1Label, clear: () => setDoc1(null), ref: input1Ref },
    { slot: 2 as const, file: doc2, label: doc2Label, setLabel: setDoc2Label, clear: () => setDoc2(null), ref: input2Ref },
  ];
  const holders = familyProfile?.members ?? [];

  return (
    <>
      <PageHeader
        title="Documents"
        intro="A small spelling difference can get a form rejected. Check here before you apply."
      />

      <Tabs
        label="What to check"
        value={mode}
        onChange={setMode}
        options={[["single", "Add a document"], ["compare", "Compare two"]]}
      />

      <section className="py-6">
        {mode === "single" && <SingleScan />}

        {mode === "compare" && (
          <div className="space-y-6">
            <div className="grid gap-5 sm:grid-cols-2">
              {slots.map((s) => (
                <div key={s.slot} className="space-y-3">
                  <Field label={s.slot === 1 ? "First document" : "Second document"}>
                    <input className={inputCls} value={s.label} onChange={(e) => s.setLabel(e.target.value)} />
                  </Field>
                  <input
                    ref={s.ref}
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp,.pdf"
                    className="hidden"
                    onChange={(e) => {
                      validateAndSet(e.target.files?.[0], s.slot);
                      e.target.value = "";
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => s.ref.current?.click()}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      validateAndSet(e.dataTransfer.files?.[0], s.slot);
                    }}
                    className={`flex min-h-24 w-full items-center justify-center rounded-md border px-4 text-center transition-colors ${
                      s.file ? "border-brand bg-verified-bg font-medium" : "border-dashed border-border-strong text-ink-secondary hover:bg-canvas"
                    }`}
                  >
                    <span className="break-all">{s.file ? s.file.name : "Choose a photo or PDF, or drop it here"}</span>
                  </button>
                  {s.file && (
                    <button type="button" onClick={s.clear} className={linkBtn}>Remove file</button>
                  )}
                </div>
              ))}
            </div>
            {holders.length > 0 && (
              <div className="sm:w-72">
                <Field label="Whose documents are they?">
                  <select className={inputCls} value={selectedMember} onChange={(e) => setSelectedMember(e.target.value)}>
                    {holders.map((m) => (
                      <option key={m.id} value={m.name}>{m.name}</option>
                    ))}
                  </select>
                </Field>
              </div>
            )}
            <ErrorText>{errorMsg}</ErrorText>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" disabled={loading} onClick={handleCompare} className={primaryBtn}>Compare documents</button>
              <button type="button" onClick={handleLoadSample} className={quietBtn}>See an example</button>
            </div>
            <StepLoader active={loading} steps={SCAN_STEPS} />

            {activeReport && !loading && (
              <div aria-live="polite" className="space-y-8 pt-2">
                <Notice
                  tone={activeReport.severity === "high" ? "bad" : activeReport.severity === "medium" ? "warn" : "good"}
                  title={
                    activeReport.hasMismatch
                      ? activeReport.severity === "high"
                        ? "These documents don't match"
                        : "One thing to look at"
                      : "These documents match"
                  }
                >
                  {activeReport.summary}
                </Notice>

                {activeReport.mismatches.map((item, idx) => {
                  const diff = highlightDiff(item.doc1Value, item.doc2Value);
                  return (
                    <div key={`${item.field}-${idx}`}>
                      <h2 className="text-lg font-semibold">
                        {item.field === "DOB" ? "Birth date" : item.field === "Expiry" ? "Expiry date" : "Name"}
                      </h2>
                      <dl className="mt-3 grid gap-px overflow-hidden rounded-md border border-border-cool bg-border-cool sm:grid-cols-2">
                        {[
                          [activeReport.doc1.type, diff.partsA],
                          [activeReport.doc2.type, diff.partsB],
                        ].map(([type, parts], i) => (
                          <div key={i} className="bg-surface px-5 py-4">
                            <dt className="text-ink-muted">{type}</dt>
                            <dd className="mt-1 break-words text-2xl font-semibold tracking-wide">{parts}</dd>
                          </div>
                        ))}
                      </dl>
                      <div className="mt-5 grid gap-x-10 gap-y-5 sm:grid-cols-2">
                        <div>
                          <h3 className="font-semibold">Why it matters</h3>
                          <p className="text-ink-secondary">{item.risk}</p>
                        </div>
                        <div>
                          <h3 className="font-semibold">How to fix it</h3>
                          <p className="text-ink-secondary">{item.howToFix}</p>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {isSample ? (
                  <p className="text-ink-muted">This is an example. Nothing was saved.</p>
                ) : (
                  reportMember && (
                    <button type="button" onClick={handleSaveBoth} className={primaryBtn}>
                      Save both for {reportMember.name.split(" ")[0]}
                    </button>
                  )
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {scanReports.length > 0 && (
        <section className="mt-6">
          <SectionTitle>Earlier checks</SectionTitle>
          <ul>
            {scanReports.slice(0, 4).map((rep) => (
              <li key={rep.id} className="flex flex-wrap items-baseline justify-between gap-x-6 border-b border-border-cool py-3 last:border-0">
                <button
                  type="button"
                  className={linkBtn}
                  onClick={() => {
                    setMode("compare");
                    setActiveReport(rep);
                    window.scrollTo(0, 0);
                  }}
                >
                  {rep.memberName}: {rep.doc1.type} and {rep.doc2.type}
                </button>
                <span className={rep.hasMismatch ? "font-medium text-compliance" : "text-ink-muted"}>
                  {rep.hasMismatch ? "Doesn't match" : "Matches"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {holders.some((m) => m.documents.length > 0) && (
        <section className="mt-10">
          <SectionTitle>Saved documents</SectionTitle>
          <p className="pt-2 text-ink-muted">Only details are saved. Photos and full ID numbers are not.</p>
          <div className="grid gap-x-14 @5xl:grid-cols-2">
          {holders.map(
            (m, i) =>
              m.documents.length > 0 && (
                <div key={m.id} className="grid gap-x-8 gap-y-1 border-b border-border-cool py-4 sm:grid-cols-[12rem_minmax(0,1fr)]">
                  <button type="button" onClick={() => openMember(m.id)} className="flex items-center gap-3 self-start text-left font-medium hover:underline underline-offset-2">
                    <Avatar name={m.name} index={i} size={28} />
                    {m.name}
                  </button>
                  <ul>
                    {m.documents.map((d) => (
                      <li key={d.docType} className="flex flex-wrap items-baseline justify-between gap-x-6 py-1">
                        {d.docType}
                        <span className="text-ink-muted">
                          {d.selfDeclared
                            ? "You said you have this"
                            : d.expiryDate
                              ? `Valid until ${formatReadableDate(d.expiryDate)}`
                              : d.maskedNumber}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )
          )}
          </div>
        </section>
      )}

      <section className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-border-cool pt-6">
        <div className="max-w-xl">
          <h2 className="font-semibold">DigiLocker</h2>
          <p className="text-ink-secondary">
            {digiLockerConnected
              ? "Demo is on. It shows how a connection will look and does not fetch real documents."
              : "Not connected yet. For now, add documents by uploading them."}
          </p>
        </div>
        <button type="button" onClick={toggleDigiLocker} className={quietBtn}>
          {digiLockerConnected ? "Turn off demo" : "Try the demo"}
        </button>
      </section>
    </>
  );
}
