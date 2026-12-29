"use client";

import React, { useRef, useState } from "react";
import { Camera } from "lucide-react";
import { useFamily } from "@/context/FamilyContext";
import { StepLoader } from "@/components/StepLoader";
import { callApi, errorText } from "@/lib/api";
import { daysUntil } from "@/lib/dates";
import { compareWithSaved, namesMatch, type DocComparison } from "@/lib/doc-compare";
import { formatReadableDate } from "@/lib/scheme-matcher";
import { ErrorText, Field, Notice } from "@/components/kit";
import { inputCls, primaryBtn, quietBtn } from "@/components/ui";
import type { ReadDocumentResult } from "@/types/parivargov";

const STEPS = ["Reading the document…", "Checking it against saved documents…"];

interface Result {
  memberId: string;
  memberName: string;
  doc: ReadDocumentResult;
  comparedWith: string[];
  differences: DocComparison[];
  profileNameDiffers: boolean;
  saved: boolean;
}

/** One photo or PDF, checked against every document already saved for that person. */
export function SingleScan() {
  const { familyProfile, language, saveDocument, addCalendarEvent, setActiveTab, pushToast } = useFamily();
  const [memberId, setMemberId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);

  if (!familyProfile || familyProfile.members.length === 0) {
    return (
      <div className="space-y-4">
        <p className="text-ink-secondary">Add a person first, so the document can be checked and saved for them.</p>
        <button type="button" className={primaryBtn} onClick={() => setActiveTab("onboard")}>Add people</button>
      </div>
    );
  }
  const member = familyProfile.members.find((m) => m.id === memberId) || familyProfile.members[0];

  const read = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setResult(null);
    if (file.size > 8 * 1024 * 1024) return setError("The file must be under 8 MB.");
    setLoading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("language", language);
      const doc = await callApi<ReadDocumentResult>("/api/read-document", form);
      if (!doc.readable) {
        setError("We could not read this. Try a clear, flat photo with all four corners visible.");
        return;
      }
      setResult({
        memberId: member.id,
        memberName: member.name,
        doc,
        ...compareWithSaved(doc, member),
        profileNameDiffers: !!doc.name && !namesMatch(doc.name, member.name),
        saved: false,
      });
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  };

  const save = () => {
    if (!result) return;
    const { doc } = result;
    saveDocument(result.memberId, {
      docType: doc.type,
      label: doc.type,
      maskedNumber: doc.maskedId || "XXXX-XXXX",
      verifiedViaDigiLocker: false,
      uploadedLocally: true,
      nameOnDoc: doc.name || "",
      dobOnDoc: doc.dob,
      expiryDate: doc.expiryDate,
      issuedBy: doc.issuedBy || undefined,
    });
    setResult({ ...result, saved: true });
    pushToast(`Saved ${doc.type} details for ${result.memberName}. The photo was not kept.`, "success");
  };

  const remindExpiry = () => {
    if (!result?.doc.expiryDate) return;
    const added = addCalendarEvent({
      title: `Renew ${result.doc.type}`,
      date: result.doc.expiryDate,
      category: "renewal",
      memberId: result.memberId,
      memberName: result.memberName,
      dateType: "official",
      description: `The expiry date printed on this document is ${formatReadableDate(result.doc.expiryDate)}.`,
      addedFrom: "scan",
    });
    pushToast(added ? "Expiry date added to the calendar." : "This date is already on the calendar.", added ? "success" : "info");
  };

  const problem = result && (result.differences.length > 0 || result.profileNameDiffers);
  const expired = result?.doc.expiryDate ? daysUntil(result.doc.expiryDate) < 0 : false;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
        <div className="sm:w-72">
          <Field label="Whose document is it?">
            <select
              className={inputCls}
              value={member.id}
              onChange={(e) => {
                setMemberId(e.target.value);
                setResult(null);
              }}
            >
              {familyProfile.members.map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
          </Field>
        </div>
        <input ref={fileRef} type="file" accept=".jpg,.jpeg,.png,.webp,.pdf" className="hidden" onChange={(e) => { read(e.target.files?.[0]); e.target.value = ""; }} />
        <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { read(e.target.files?.[0]); e.target.value = ""; }} />
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={loading} onClick={() => fileRef.current?.click()} className={primaryBtn}>
            Upload photo or PDF
          </button>
          <button type="button" disabled={loading} onClick={() => cameraRef.current?.click()} className={`${quietBtn} lg:hidden`}>
            <Camera className="h-5 w-5" /> Take photo
          </button>
        </div>
      </div>
      <StepLoader active={loading} steps={STEPS} />
      <ErrorText>{error}</ErrorText>

      {result && (
        <div aria-live="polite" className="space-y-5">
          <Notice
            tone={problem ? "bad" : "good"}
            title={
              problem
                ? "These details don't match"
                : result.comparedWith.length
                  ? `Matches ${result.comparedWith.join(" and ")}`
                  : "Read and ready to save"
            }
          >
            {result.profileNameDiffers && (
              <p>This document says {result.doc.name}. The profile says {result.memberName}.</p>
            )}
            {result.differences.map((d) => (
              <p key={`${d.against}-${d.field}`}>
                {d.field === "DOB" ? "The birth date" : "The name"} is <strong className="text-ink">{d.newValue}</strong> here and{" "}
                <strong className="text-ink">{d.savedValue}</strong> on {d.against}.
              </p>
            ))}
            {problem && <p>Get one of them corrected before you apply for anything.</p>}
          </Notice>
          <dl className="grid gap-x-10 gap-y-4 sm:grid-cols-4">
            {[
              ["Document", result.doc.type],
              ["Name", result.doc.name || "Not shown"],
              ["Date of birth", result.doc.dob ? formatReadableDate(result.doc.dob) : "Not shown"],
              ["Valid until", result.doc.expiryDate ? `${formatReadableDate(result.doc.expiryDate)}${expired ? " (expired)" : ""}` : "No date printed"],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-ink-muted">{k}</dt>
                <dd className="font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          {result.doc.note && <p className="text-ink-secondary">{result.doc.note}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={save} disabled={result.saved} className={primaryBtn}>
              {result.saved ? "Saved" : problem ? "Save anyway" : "Save"}
            </button>
            {result.doc.expiryDate && !expired && (
              <button type="button" onClick={remindExpiry} className={quietBtn}>Remind me before it expires</button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
