"use client";

import React, { useRef, useState } from "react";
import { Check } from "lucide-react";
import { ErrorText, Field, Logo } from "@/components/kit";
import { inputCls, linkBtn, primaryBtn, quietBtn } from "@/components/ui";
import { GENDERS } from "@/lib/options";
import { useFamily } from "@/context/FamilyContext";
import { namesMatch } from "@/lib/doc-compare";
import { docKind } from "@/lib/scheme-matcher";
import { INDIAN_STATES, ROLES } from "@/lib/options";
import { callApi, errorText } from "@/lib/api";
import type { FamilyProfile, ReadDocumentResult, VerifiedDocMeta } from "@/types/parivargov";

const REQUIRED_PRIMARY_DOCS = [
  { key: "Aadhaar Card", issuer: "UIDAI" },
  { key: "PAN Card", issuer: "Income Tax Department" },
  { key: "Ration Card / Family ID", issuer: "State Civil Supplies" },
];

export function PrimarySetupFlow() {
  const { authUser, completePrimarySetup, signOut, pushToast, language } =
    useFamily();

  const [step, setStep] = useState<1 | 2>(1);
  const [fullName, setFullName] = useState(authUser?.fullName || "");
  const [age, setAge] = useState("");
  const [state, setState] = useState("");
  const [occupationOrRole, setOccupationOrRole] = useState("");
  const [gender, setGender] = useState<"female" | "male" | "other" | "unspecified">("unspecified");
  const [annualIncome, setAnnualIncome] = useState("");
  const [rationCardType, setRationCardType] =
    useState<FamilyProfile["rationCardType"]>("Unknown");

  const [digiLockerFetched, setDigiLockerFetched] = useState(false);
  const [uploadedDocs, setUploadedDocs] = useState<VerifiedDocMeta[]>([]);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState<string | null>(null);
  const [pendingDocType, setPendingDocType] = useState("Aadhaar Card");

  const handleNextStep = () => {
    setError(null);
    if (fullName.trim().length < 2) {
      setError("Please enter your full name.");
      return;
    }
    const parsedAge = Number(age);
    if (!parsedAge || parsedAge < 1 || parsedAge > 110) {
      setError("Please enter a valid age.");
      return;
    }
    if (!occupationOrRole || !state) {
      setError("Please choose your occupation and state.");
      return;
    }
    if (annualIncome && !(Number(annualIncome) >= 0)) {
      setError("Please enter a valid income, or leave it empty.");
      return;
    }
    setStep(2);
  };

  const handleFetchDigiLocker = () => {
    const cleanName = fullName.trim() || "Primary Member";
    const fetched: VerifiedDocMeta[] = [
      {
        docType: "Aadhaar Card",
        label: "Aadhaar Card (DigiLocker) (sample)",
        maskedNumber: "XXXX-XXXX-4821",
        verifiedViaDigiLocker: true,
        nameOnDoc: cleanName,
        issuedBy: "UIDAI",
      },
      {
        docType: "PAN Card",
        label: "PAN Verification Record (sample)",
        maskedNumber: "ABCPSXXXXK",
        verifiedViaDigiLocker: true,
        nameOnDoc: cleanName,
        issuedBy: "Income Tax Dept",
      },
      {
        docType: "Ration Card / Family ID",
        label: "Ration / Food Security Card (sample)",
        maskedNumber: "FSC-XXXX-5519",
        verifiedViaDigiLocker: true,
        nameOnDoc: cleanName,
        issuedBy: `${state} Civil Supplies`,
      },
    ];
    setUploadedDocs(fetched);
    setDigiLockerFetched(true);
    pushToast("Added 3 sample documents.", "success");
  };

  const handleDocUpload = async (file: File | undefined) => {
    if (!file) return;
    const docType = pendingDocType;
    setError(null);
    if (file.size > 8 * 1024 * 1024) {
      setError("The file must be under 8 MB.");
      return;
    }
    setReading(docType);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("language", language);
      const doc = await callApi<ReadDocumentResult>("/api/read-document", form);
      if (!doc.readable) throw new Error("We could not read this photo. Try a clearer one.");
      if (docKind(doc.type) !== docKind(docType)) {
        throw new Error(`This looks like a ${doc.type}, not a ${docType}. Please choose the right file.`);
      }
      const meta: VerifiedDocMeta = {
        docType,
        label: docType,
        maskedNumber: doc.maskedId || "XXXX-XXXX",
        verifiedViaDigiLocker: false,
        uploadedLocally: true,
        nameOnDoc: doc.name || "",
        dobOnDoc: doc.dob,
        expiryDate: doc.expiryDate,
        issuedBy: doc.issuedBy || undefined,
      };
      setUploadedDocs((prev) => [...prev.filter((d) => d.docType !== docType), meta]);
      if (doc.name && !namesMatch(doc.name, fullName)) {
        pushToast(`The name on this ${docType} is "${doc.name}", not "${fullName.trim()}". Check the spelling.`, "error");
      } else {
        pushToast(`${docType} read. The photo was not saved.`, "success");
      }
    } catch (err) {
      setError(errorText(err));
    } finally {
      setReading(null);
    }
  };

  const handleFinish = () => {
    setError(null);
    completePrimarySetup({
      fullName: fullName.trim(),
      age: Number(age),
      state,
      occupationOrRole,
      gender,
      annualFamilyIncome: annualIncome ? Number(annualIncome) : null,
      rationCardType,
      documents: uploadedDocs,
      viaDigiLocker: digiLockerFetched,
    });
  };

  return (
    <div className="min-h-screen">
      <header className="flex h-16 items-center justify-between border-b border-border-cool px-4 sm:px-8">
        <Logo />
        <button type="button" onClick={signOut} className={linkBtn}>Sign out</button>
      </header>

      <main className="mx-auto max-w-xl px-4 py-10 sm:py-14">
        <p className="mb-2 text-ink-muted">Step {step} of 2</p>
        {step === 1 && (
          <>
            <h1 className="text-3xl font-bold leading-tight">Tell us about you</h1>
            <p className="mt-1 text-ink-secondary">We use this to find schemes that fit. You can change it later.</p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleNextStep();
              }}
              noValidate
              className="mt-8 space-y-5"
            >
              <Field label="Full name" hint="As it is written on your Aadhaar">
                <input className={inputCls} type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} />
              </Field>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Age">
                  <input className={inputCls} type="number" inputMode="numeric" min={1} max={110} value={age} onChange={(e) => setAge(e.target.value)} />
                </Field>
                <Field label="Gender">
                  <select className={inputCls} value={gender} onChange={(e) => setGender(e.target.value as typeof gender)}>
                    {GENDERS.map((g) => (
                      <option key={g.value} value={g.value}>{g.value === "unspecified" ? "Prefer not to say" : g.label}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Occupation">
                  <select className={inputCls} value={occupationOrRole} onChange={(e) => setOccupationOrRole(e.target.value)}>
                    <option value="">Choose one</option>
                    {ROLES.map((r) => (
                      <option key={r.value} value={r.value}>{r.label}</option>
                    ))}
                  </select>
                </Field>
                <Field label="State">
                  <select className={inputCls} value={state} onChange={(e) => setState(e.target.value)}>
                    <option value="">Choose your state</option>
                    {INDIAN_STATES.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </Field>
              </div>
              <Field label="Yearly family income in rupees" hint="Leave it empty if you are not sure">
                <input className={inputCls} type="number" inputMode="numeric" min={0} value={annualIncome} onChange={(e) => setAnnualIncome(e.target.value)} />
              </Field>
              <Field label="Ration card">
                <select className={inputCls} value={rationCardType} onChange={(e) => setRationCardType(e.target.value as FamilyProfile["rationCardType"])}>
                  <option value="Unknown">None or not sure</option>
                  <option value="PHH">PHH or white card</option>
                  <option value="BPL">BPL</option>
                  <option value="AAY">AAY</option>
                  <option value="APL">APL</option>
                </select>
              </Field>
              <ErrorText>{error}</ErrorText>
              <button type="submit" className={primaryBtn}>Continue</button>
            </form>
          </>
        )}

        {step === 2 && (
          <>
            <h1 className="text-3xl font-bold leading-tight">Add your documents</h1>
            <p className="mt-1 text-ink-secondary">
              We read the name, dates and last four digits. The photo itself is not kept.
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp,.pdf"
              className="hidden"
              onChange={(e) => {
                handleDocUpload(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <ul className="mt-8 border-t border-border-cool">
              {REQUIRED_PRIMARY_DOCS.map((req) => {
                const doc = uploadedDocs.find((d) => d.docType === req.key);
                return (
                  <li key={req.key} className="flex items-center justify-between gap-4 border-b border-border-cool py-4">
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 font-medium">
                        {req.key}
                        {doc && <Check className="h-4 w-4 text-verified" strokeWidth={3} aria-label="Added" />}
                      </p>
                      {doc && <p className="text-ink-muted">{doc.nameOnDoc || "Name not shown"}, {doc.maskedNumber}</p>}
                    </div>
                    <div className="flex shrink-0 items-center gap-4">
                      {doc && (
                        <button
                          type="button"
                          className={linkBtn}
                          aria-label={`Remove ${req.key}`}
                          onClick={() => setUploadedDocs((prev) => prev.filter((d) => d.docType !== req.key))}
                        >
                          Remove
                        </button>
                      )}
                      {!doc && (
                        <button
                          type="button"
                          disabled={reading !== null}
                          className={quietBtn}
                          onClick={() => {
                            setPendingDocType(req.key);
                            fileInputRef.current?.click();
                          }}
                        >
                          {reading === req.key ? "Reading…" : "Upload"}
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
            <p className="mt-4 text-ink-secondary">
              Just trying it out?{" "}
              <button type="button" className={linkBtn} onClick={handleFetchDigiLocker}>
                {digiLockerFetched ? "Sample documents added" : "Use sample documents"}
              </button>
            </p>
            <div className="mt-4"><ErrorText>{error}</ErrorText></div>
            <div className="mt-8 flex gap-2">
              <button type="button" className={primaryBtn} onClick={handleFinish} disabled={reading !== null}>
                {uploadedDocs.length ? "Finish" : "Skip for now"}
              </button>
              <button type="button" className={quietBtn} onClick={() => setStep(1)}>Back</button>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
