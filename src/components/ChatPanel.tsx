"use client";

import React, { useEffect, useRef, useState } from "react";
import { SendHorizontal, X } from "lucide-react";
import { useFamily } from "@/context/FamilyContext";
import { callApi, errorText } from "@/lib/api";
import { formatINR } from "@/lib/scheme-matcher";
import { ErrorText, Sources } from "@/components/kit";
import { iconBtn, inputCls, primaryBtn } from "@/components/ui";
import type { ChatTurn, SourceLink } from "@/types/parivargov";

const EXAMPLES = [
  "Which documents should we fix first?",
  "What is Form 121?",
  "How do I correct a name on Aadhaar?",
];

export function ChatPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { familyProfile, calendarEvents, scanReports, language } = useFamily();
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    // Braces matter: newer browsers return a promise here, which React would treat as cleanup
    endRef.current?.scrollIntoView({ block: "end" });
  }, [turns, loading]);

  const household = () => {
    if (!familyProfile) return "";
    return [
      `State: ${familyProfile.state}; income: ${formatINR(familyProfile.annualFamilyIncome)}; ration card: ${familyProfile.rationCardType || "unknown"}`,
      ...familyProfile.members.map(
        (m) => `${m.name}, ${m.relation}, age ${m.age ?? "unknown"}, ${m.occupationOrRole}; documents: ${m.documents.map((d) => d.docType).join(", ") || "none"}`
      ),
      ...calendarEvents.slice(0, 10).map((e) => `Date: ${e.date} ${e.title} (${e.memberName})`),
      ...scanReports.filter((r) => r.hasMismatch).slice(0, 3).map((r) => `Mismatch: ${r.memberName}: ${r.summary}`),
    ].join("\n");
  };

  const send = async (question: string) => {
    const q = question.trim();
    if (!q || loading) return;
    const next: ChatTurn[] = [...turns, { role: "user", text: q }];
    setTurns(next);
    setText("");
    setError(null);
    setLoading(true);
    try {
      const reply = await callApi<{ text: string; sources: SourceLink[] }>("/api/chat", {
        messages: next.map(({ role, text: t }) => ({ role, text: t })),
        household: household(),
        language,
      });
      setTurns([...next, { role: "assistant", ...reply }]);
    } catch (err) {
      setError(errorText(err));
      setTurns(turns);
      setText(q);
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  return (
    <aside
      role="dialog"
      aria-label="Ask a question"
      className="fixed inset-0 z-50 flex flex-col border-l border-border-cool bg-surface sm:left-auto sm:w-96"
    >
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-border-cool pl-5 pr-2">
        <h2 className="text-lg font-semibold">Ask a question</h2>
        <button type="button" onClick={onClose} aria-label="Close" className={iconBtn}>
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="flex-1 space-y-5 overflow-y-auto p-5" aria-live="polite">
        {turns.length === 0 && (
          <>
            <p className="text-ink-secondary">
              Ask about a scheme, a document or a date. Answers use your family&apos;s details and official websites.
            </p>
            <ul className="border-t border-border-cool">
              {EXAMPLES.map((q) => (
                <li key={q} className="border-b border-border-cool">
                  <button type="button" onClick={() => send(q)} className="w-full py-3 text-left text-scheme hover:underline underline-offset-2">
                    {q}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        {turns.map((t, i) => (
          <div key={i} className={t.role === "user" ? "rounded-lg bg-canvas px-4 py-3" : "space-y-2"}>
            <p className="whitespace-pre-wrap break-words">{t.text}</p>
            {t.sources && <Sources items={t.sources} />}
          </div>
        ))}
        {loading && <p className="text-ink-muted">Looking this up. It can take half a minute.</p>}
        <ErrorText>{error}</ErrorText>
        <div ref={endRef} />
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(text);
        }}
        className="flex shrink-0 gap-2 border-t border-border-cool p-4"
      >
        <input
          ref={inputRef}
          aria-label="Your question"
          className={inputCls}
          value={text}
          maxLength={2000}
          onChange={(e) => setText(e.target.value)}
          placeholder="Type your question"
        />
        <button type="submit" disabled={loading || !text.trim()} aria-label="Send" className={`${primaryBtn} px-3`}>
          <SendHorizontal className="h-5 w-5" />
        </button>
      </form>
    </aside>
  );
}
