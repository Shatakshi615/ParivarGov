"use client";

import React, { useRef, useState } from "react";
import { Paperclip, X } from "lucide-react";
import { useFamily } from "@/context/FamilyContext";
import { StepLoader } from "@/components/StepLoader";
import {
  SAMPLE_OFFICIAL_NOTICE,
  SAMPLE_SCAM_SMS,
} from "@/lib/demo-data";
import { formatReadableDate } from "@/lib/scheme-matcher";
import { callApi, errorText } from "@/lib/api";
import { shareOnWhatsApp } from "@/lib/share";
import { ErrorText, Field, Notice, PageHeader } from "@/components/kit";
import { iconBtn, inputCls, linkBtn, primaryBtn, quietBtn } from "@/components/ui";
import type { DecodeReport } from "@/types/parivargov";

const SCAM_SIGNS = [
  "It asks you to pay, or to share an OTP or PIN.",
  "It says something will be blocked today unless you act.",
  "The link does not end in .gov.in or .nic.in. A few real websites are different, so check before you trust it.",
  "It gives a personal mobile number instead of an official helpline.",
];

const DECODE_STEPS = ["Reading the message…", "Checking the links and looking for signs of a scam…"];

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
const MAX_FILE_BYTES = 8 * 1024 * 1024;

export function DecodeTab() {
  const { addCalendarEvent, familyProfile, language, pushToast } = useFamily();

  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<DecodeReport | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [memberId, setMemberId] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFilePick = (picked: File | undefined) => {
    if (!picked) return;
    if (!ACCEPTED_TYPES.includes(picked.type)) {
      pushToast("Upload a JPG, PNG, WebP, or PDF circular.", "error");
      return;
    }
    if (picked.size > MAX_FILE_BYTES) {
      pushToast("File must be under 8 MB.", "error");
      return;
    }
    setFile(picked);
    setErrorMsg(null);
  };

  const handleDecode = async () => {
    if (!text.trim() && !file) {
      setErrorMsg("Paste a message or attach a photo first.");
      return;
    }
    setErrorMsg(null);
    setReport(null);
    setLoading(true);

    try {
      const formData = new FormData();
      if (file) formData.append("file", file);
      if (text.trim()) formData.append("text", text.trim());
      formData.append("language", language);
      const decoded = await callApi<DecodeReport>("/api/decode-circular", formData);
      setReport(decoded);
    } catch (err) {
      const msg = errorText(err);
      setErrorMsg(msg);
      pushToast(msg, "error");
    } finally {
      setLoading(false);
    }
  };

  const handleWarnFamily = () => {
    if (!report) return;
    shareOnWhatsApp(
      [
        `⚠️ *${report.verdict === "Likely Scam" ? "This looks like a scam" : "Be careful with this message"}*`,
        "",
        report.plainEnglishExplanation,
        "",
        ...report.redFlagsOrProof.slice(0, 4).map((r) => `• ${r}`),
        "",
        "Do not click links, pay, or share an OTP.",
        "If money was lost, call 1930 or report at https://cybercrime.gov.in",
      ].join("\n")
    );
  };

  const handleAddDeadline = () => {
    const member = familyProfile?.members.find((m) => m.id === memberId);
    if (!report?.calendarEvent?.title || !report.calendarEvent.date) return;
    const added = addCalendarEvent({
      title: report.calendarEvent.title,
      date: report.calendarEvent.date,
      category: report.calendarEvent.category || "scheme",
      memberId: member?.id,
      memberName: member?.name || "Household",
      dateType: "official",
      description: report.plainEnglishExplanation,
      whyItMatters: report.recommendedAction,
      addedFrom: "decode",
    });
    if (added) {
      pushToast("Date added to the family calendar.", "success");
    } else {
      pushToast("This deadline is already on your Track calendar.", "info");
    }
  };

  const scam = report?.verdict === "Likely Scam";
  const official = report?.verdict === "Official";

  return (
    <>
      <PageHeader
        title="Check a message"
        intro="Got an SMS, a WhatsApp forward or a notice you're not sure about? Paste it here before you tap or pay."
      />

      <div className="grid items-start gap-x-14 gap-y-8 @4xl:grid-cols-2">
      <section>
        <textarea
          aria-label="Message to check"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (errorMsg) setErrorMsg(null);
          }}
          rows={8}
          placeholder="Paste the message here"
          className={inputCls}
        />
        <input
          ref={fileRef}
          type="file"
          accept=".jpg,.jpeg,.png,.webp,.pdf"
          className="hidden"
          onChange={(e) => {
            handleFilePick(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        {file && (
          <p className="mt-2 flex items-center gap-1">
            <Paperclip className="h-4 w-4 shrink-0 text-ink-muted" />
            <span className="truncate">{file.name}</span>
            <button type="button" onClick={() => setFile(null)} aria-label="Remove file" className={iconBtn}>
              <X className="h-4 w-4" />
            </button>
          </p>
        )}
        <div className="mt-2"><ErrorText>{errorMsg}</ErrorText></div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" disabled={loading} onClick={handleDecode} className={primaryBtn}>Check message</button>
          <button type="button" onClick={() => fileRef.current?.click()} className={quietBtn}>Attach photo or PDF</button>
        </div>
        <p className="mt-4 text-ink-secondary">
          Try an example:{" "}
          <button type="button" className={linkBtn} onClick={() => { setText(SAMPLE_SCAM_SMS); setFile(null); setErrorMsg(null); }}>
            a PAN card SMS
          </button>{" "}
          or{" "}
          <button type="button" className={linkBtn} onClick={() => { setText(SAMPLE_OFFICIAL_NOTICE); setFile(null); setErrorMsg(null); }}>
            a government notice
          </button>
        </p>
        <StepLoader active={loading} steps={DECODE_STEPS} />
      </section>

      {report && !loading && (
        <section aria-live="polite" className="space-y-8">
          <Notice
            tone={scam ? "bad" : official ? "good" : "warn"}
            title={scam ? "This looks like a scam" : official ? "This looks official" : "We can't be sure about this one"}
          >
            {report.plainEnglishExplanation}
          </Notice>

          <div>
            <h2 className="text-lg font-semibold">What to do</h2>
            <p className="mt-1 text-ink-secondary">{report.recommendedAction}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {!official && (
                <>
                  <button type="button" onClick={handleWarnFamily} className={primaryBtn}>Warn family on WhatsApp</button>
                  <a href="https://cybercrime.gov.in" target="_blank" rel="noopener noreferrer" className={quietBtn}>Report it</a>
                </>
              )}
            </div>
            {!official && (
              <p className="mt-3 text-ink-secondary">
                Already paid? Call <a href="tel:1930" className="font-semibold text-ink underline underline-offset-2">1930</a> right away.
              </p>
            )}
          </div>

          {report.calendarEvent?.shouldAdd && report.calendarEvent.date && (
            <div className="rounded-lg bg-canvas px-5 py-5">
              <h2 className="font-semibold">{report.calendarEvent.title}, {formatReadableDate(report.calendarEvent.date)}</h2>
              <div className="mt-3 flex flex-wrap items-end gap-2">
                {familyProfile && (
                  <div className="w-full sm:w-60">
                    <Field label="Who is it for?">
                      <select className={inputCls} value={memberId} onChange={(e) => setMemberId(e.target.value)}>
                        <option value="">Everyone</option>
                        {familyProfile.members.map((m) => (
                          <option key={m.id} value={m.id}>{m.name}</option>
                        ))}
                      </select>
                    </Field>
                  </div>
                )}
                <button type="button" onClick={handleAddDeadline} className={primaryBtn}>Add to calendar</button>
              </div>
            </div>
          )}

          {report.redFlagsOrProof.length > 0 && (
            <div>
              <h2 className="text-lg font-semibold">What we noticed</h2>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-ink-secondary marker:text-border-strong">
                {report.redFlagsOrProof.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          {report.linkChecks && report.linkChecks.length > 0 && (
            <div>
              <h2 className="text-lg font-semibold">Links in the message</h2>
              <ul className="mt-1">
                {report.linkChecks.map((l) => (
                  <li key={l.host} className="flex flex-wrap items-baseline justify-between gap-x-6 border-b border-border-cool py-2.5 last:border-0">
                    <span className="break-all font-medium">{l.host}</span>
                    <span className={l.status === "not_official" ? "font-medium text-compliance" : "text-verified"}>
                      {l.status === "official" ? "Government website" : l.status === "bank" ? "Bank website" : "Not a government website"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {!report && !loading && (
        <section>
          <h2 className="border-b border-border-cool pb-2 text-lg font-semibold">Signs of a scam</h2>
          <ul className="divide-y divide-border-cool">
            {SCAM_SIGNS.map((s) => <li key={s} className="py-3 text-ink-secondary">{s}</li>)}
          </ul>
        </section>
      )}
      </div>
    </>
  );
}
