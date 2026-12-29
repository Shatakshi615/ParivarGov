"use client";

import { primaryBtn } from "@/components/ui";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-xl font-bold text-ink">This page stopped working</h1>
      <p className="text-sm text-ink-secondary">Your saved family details are safe. Please try again.</p>
      <button type="button" onClick={reset} className={primaryBtn}>Try again</button>
    </main>
  );
}
