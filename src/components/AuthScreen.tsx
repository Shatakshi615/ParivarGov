"use client";

import React, { useState } from "react";
import { useFamily } from "@/context/FamilyContext";
import { DateBlock, ErrorText, Field, Logo } from "@/components/kit";
import { inputCls, linkBtn, primaryBtn, quietBtn } from "@/components/ui";
import type { CalendarEvent } from "@/types/parivargov";

/** Real entries from the sample family, so the first screen shows what the app is for. */
const PREVIEW: Array<{ date: string; category: CalendarEvent["category"]; title: string; who: string }> = [
  { date: "2026-12-31", category: "scheme", title: "Scholarship form closes", who: "Anjali" },
  { date: "2027-01-20", category: "compliance", title: "Check the name on the PF account", who: "Rajesh" },
  { date: "2027-03-25", category: "renewal", title: "Savings passbook matures", who: "Dadaji" },
];

export function AuthScreen() {
  const { signIn, signUp, loadDemoFamily } = useFamily();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === "signup" && fullName.trim().length < 2) {
      setError("Please enter your full name as it appears on official records.");
      return;
    }
    if (!email.trim() || !email.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    if (mode === "signin") {
      signIn(email, fullName || undefined, mobile || undefined);
    } else {
      signUp(fullName, email, mobile || undefined);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <main className="flex flex-col px-6 py-8 sm:px-12 lg:px-16">
        <Logo />
        <div className="my-auto w-full max-w-sm py-12">
          <h1 className="text-3xl font-bold leading-tight">
            {mode === "signin" ? "Sign in" : "Create your family's account"}
          </h1>
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === "signup" && (
              <Field label="Full name" hint="As it is written on your Aadhaar">
                <input className={inputCls} type="text" autoComplete="name" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
              </Field>
            )}
            <Field label="Email">
              <input className={inputCls} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            {mode === "signup" && (
              <Field label="Mobile number (optional)">
                <input className={inputCls} type="tel" autoComplete="tel" value={mobile} onChange={(e) => setMobile(e.target.value)} />
              </Field>
            )}
            <ErrorText>{error}</ErrorText>
            <button type="submit" className={`${primaryBtn} w-full`}>
              {mode === "signin" ? "Sign in" : "Create account"}
            </button>
          </form>
          <p className="mt-5 text-ink-secondary">
            {mode === "signin" ? "New here? " : "Already have an account? "}
            <button
              type="button"
              className={linkBtn}
              onClick={() => {
                setMode(mode === "signin" ? "signup" : "signin");
                setError(null);
              }}
            >
              {mode === "signin" ? "Create an account" : "Sign in"}
            </button>
          </p>
          <div className="mt-8 border-t border-border-cool pt-6">
            <button type="button" onClick={loadDemoFamily} className={`${quietBtn} w-full`}>
              Look around with a sample family
            </button>
          </div>
        </div>
        <p className="max-w-sm text-sm text-ink-muted">
          Your details stay in this browser. ParivarGov is an independent app, not a government website.
        </p>
      </main>

      <aside className="hidden flex-col justify-center bg-shell px-16 text-white lg:flex">
        <div className="max-w-md">
          <p className="text-4xl font-bold leading-[1.15]">Everyone&apos;s papers, schemes and dates in one place.</p>
          <ul className="mt-10 rounded-lg bg-surface px-6 py-2 text-ink">
            {PREVIEW.map((p) => (
              <li key={p.title} className="flex items-center gap-4 border-b border-border-cool py-4 last:border-0">
                <DateBlock iso={p.date} category={p.category} />
                <span>
                  <span className="block font-medium">{p.title}</span>
                  <span className="block text-ink-muted">{p.who}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}
