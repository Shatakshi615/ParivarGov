"use client";

import React, { useRef, useState } from "react";
import { ArrowLeft, Mic, Square } from "lucide-react";
import { useFamily } from "@/context/FamilyContext";
import { StepLoader } from "@/components/StepLoader";
import { formatINR, formatReadableDate, matchSchemesForMember, schemeDateLabel } from "@/lib/scheme-matcher";
import { MemberEditor } from "@/components/MemberEditor";
import { AgentSearch } from "@/components/AgentSearch";
import { callApi, errorText } from "@/lib/api";
import { INDIAN_STATES } from "@/lib/options";
import { Avatar, DateBlock, ErrorText, Field, Notice, PageHeader, SectionTitle } from "@/components/kit";
import { inputCls, linkBtn, primaryBtn, quietBtn, rowCls } from "@/components/ui";
import { namesMatch } from "@/lib/doc-compare";
import { daysUntil, dueLabel } from "@/lib/dates";
import type { FamilyMember, FamilyProfile, OnboardApiResponse } from "@/types/parivargov";

const LANGUAGE_CHIPS = [
  {
    code: "en-IN",
    label: "English",
    sample:
      "We live in Telangana. My name is Rajesh (48, salaried, income ₹1.9 lakh/year). My wife Kavita (44) is a homemaker, daughter Anjali (19) is a B.Tech college student, and my father Mohanlal (71) is a senior citizen.",
  },
  {
    code: "hi-IN",
    label: "हिन्दी",
    sample:
      "Hum Telangana mein rehte hain. Mera naam Rajesh hai (48, salaried, annual income 1.9 lakh). Meri patni Kavita (44) homemaker hain, beti Anjali (19) college student hai, aur pitaji Mohanlal (71) senior citizen hain.",
  },
  {
    code: "te-IN",
    label: "తెలుగు",
    sample:
      "Memu Telangana lo untamu. Naa peru Rajesh (48, private job, income 1.9 lakh). Naa bharya Kavita (44) homemaker, kuthuru Anjali (19) college student, naanna Mohanlal (71) senior citizen.",
  },
];

const ONBOARD_STEPS = ["Reading what you wrote…", "Making a card for each person…", "Looking for schemes that fit…"];

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

export function OnboardTab() {
  const {
    familyProfile,
    appendFamilyMembers,
    updateHousehold,
    language,
    openMember,
    openMemberId,
    pushToast,
  } = useFamily();

  const [inputText, setInputText] = useState("");
  const [selectedLang, setSelectedLang] = useState(`${language}-IN`);
  const [isListening, setIsListening] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [answer, setAnswer] = useState("");
  const [editingHome, setEditingHome] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const handleVoiceToggle = () => {
    if (typeof window === "undefined") return;
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      pushToast(
        "Voice input isn't supported in this browser. Please type your family description.",
        "info"
      );
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = selectedLang;
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript;
        if (transcript) {
          setInputText((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      };
      rec.onerror = () => {
        setIsListening(false);
        pushToast("Could not capture voice audio. Try typing instead.", "error");
      };
      rec.onend = () => setIsListening(false);
      recognitionRef.current = rec;
      setIsListening(true);
      rec.start();
    } catch {
      setIsListening(false);
      pushToast("Microphone access unavailable.", "error");
    }
  };

  const handleBuildProfile = async (message: string, question?: string | null) => {
    const trimmed = message.trim();
    if (!trimmed) {
      setErrorMsg("Write or say something about your family first.");
      return;
    }
    setErrorMsg(null);
    setLoading(true);

    try {
      const parsed = await callApi<OnboardApiResponse>("/api/onboard", {
        text: trimmed,
        language,
        question: question ?? null,
        existing: familyProfile?.members.map((m) => ({ name: m.name, relation: m.relation })) ?? [],
      });
      const newMembers = (parsed.members || []).map((m, idx) => ({
        id: `mem-${Date.now()}-${idx}`,
        name: m.name || `Member ${idx + 1}`,
        relation: m.relation || "Family Member",
        age: m.age ?? null,
        occupationOrRole: m.occupationOrRole || "general",
        state: m.state || parsed.state || "All",
        gender: m.gender || "unspecified",
        missingFields: m.missingFields || [],
        documents: [],
      }));

      const { added, updated } = appendFamilyMembers(
        newMembers,
        parsed.state,
        parsed.annualFamilyIncome ?? null,
        parsed.followUpQuestion ?? null
      );
      setAnswer("");
      if (!question) openMember(null);
      if (!question) setInputText("");
      pushToast(
        [added && `Added ${added}`, updated && `Updated ${updated}`].filter(Boolean).join(", ") || "Saved your answer.",
        "success"
      );
    } catch (err) {
      const msg = errorText(err);
      setErrorMsg(msg);
      pushToast(msg, "error");
    } finally {
      setLoading(false);
    }
  };

  const member = familyProfile?.members.find((m) => m.id === openMemberId);
  if (member) return <MemberPage key={member.id} member={member} />;

  const adding = openMemberId === "new" || (familyProfile?.members.length ?? 0) <= 1;

  return (
    <>
      <PageHeader title="Family" intro="The people whose papers and dates you look after.">
        {!adding && (
          <button type="button" className={primaryBtn} onClick={() => openMember("new")}>Add people</button>
        )}
      </PageHeader>

      {adding && (
        <section className="mb-10 rounded-lg bg-canvas px-5 py-6 sm:px-7">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
            <h2 className="text-lg font-semibold">Tell us who is in your family</h2>
            <div role="group" aria-label="Language you will use" className="flex gap-4">
              {LANGUAGE_CHIPS.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  aria-pressed={selectedLang === lang.code}
                  onClick={() => setSelectedLang(lang.code)}
                  className={selectedLang === lang.code ? "font-semibold text-ink underline decoration-2 underline-offset-4" : "text-ink-secondary hover:text-ink"}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>
          <p className="mt-1 text-ink-secondary">
            Names, ages, what they do, and your state and income. Write it like a message, or say it.
          </p>
          <textarea
            aria-label="About your family"
            value={inputText}
            onChange={(e) => {
              setInputText(e.target.value);
              if (errorMsg) setErrorMsg(null);
            }}
            rows={4}
            placeholder="My wife Kavita is 44 and a homemaker. Our daughter Anjali is 19 and in college. My father Mohanlal is 71."
            className={`${inputCls} mt-4`}
          />
          <div className="mt-2"><ErrorText>{errorMsg}</ErrorText></div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" disabled={loading} onClick={() => handleBuildProfile(inputText)} className={primaryBtn}>
              Add people
            </button>
            <button type="button" aria-pressed={isListening} onClick={handleVoiceToggle} className={quietBtn}>
              {isListening ? <Square className="h-4 w-4 fill-compliance text-compliance" /> : <Mic className="h-4 w-4" />}
              {isListening ? "Stop" : "Speak"}
            </button>
            <button
              type="button"
              className={`${linkBtn} ml-2`}
              onClick={() => setInputText((LANGUAGE_CHIPS.find((l) => l.code === selectedLang) || LANGUAGE_CHIPS[0]).sample)}
            >
              Show me an example
            </button>
          </div>
          <StepLoader active={loading} steps={ONBOARD_STEPS} />
        </section>
      )}

      {familyProfile?.followUpQuestion && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleBuildProfile(answer, familyProfile.followUpQuestion);
          }}
          className="mb-10 border-l-4 border-brand pl-5"
        >
          <label htmlFor="follow-up" className="block text-lg font-semibold">{familyProfile.followUpQuestion}</label>
          <div className="mt-3 flex max-w-xl flex-wrap gap-2">
            <input id="follow-up" value={answer} onChange={(e) => setAnswer(e.target.value)} className={`${inputCls} flex-1 basis-48`} />
            <button type="submit" disabled={loading || !answer.trim()} className={primaryBtn}>Answer</button>
            <button type="button" onClick={() => updateHousehold({ followUpQuestion: null })} className={quietBtn}>Skip</button>
          </div>
          {!adding && <StepLoader active={loading} steps={ONBOARD_STEPS} />}
          {!adding && <ErrorText>{errorMsg}</ErrorText>}
        </form>
      )}

      {familyProfile && (
        <div className="grid items-start gap-x-14 gap-y-10 @4xl:grid-cols-[minmax(0,1fr)_20rem] @7xl:grid-cols-[minmax(0,1fr)_26rem]">
          <section>
            <SectionTitle>People</SectionTitle>
            <ul>
              {familyProfile.members.map((m, i) => (
                <li key={m.id}>
                  <button type="button" onClick={() => openMember(m.id)} className={rowCls}>
                    <Avatar name={m.name} index={i} size={44} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{m.name}</span>
                      <span className="block text-ink-muted">{describe(m)}</span>
                    </span>
                    <span className="hidden text-right text-ink-secondary sm:block">
                      {matchSchemesForMember(m, familyProfile).length} schemes to check
                      <span className="block text-ink-muted">
                        {m.documents.length} document{m.documents.length === 1 ? "" : "s"} saved
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <SectionTitle
              action={
                !editingHome && (
                  <button type="button" onClick={() => setEditingHome(true)} className={linkBtn}>Edit</button>
                )
              }
            >
              Household
            </SectionTitle>
            {editingHome ? (
              <HouseholdEditor onClose={() => setEditingHome(false)} />
            ) : (
              <dl className="grid gap-x-10 gap-y-4 py-4 sm:grid-cols-3 @4xl:grid-cols-1">
                {[
                  ["State", familyProfile.state === "All" ? "Not given" : familyProfile.state],
                  ["Yearly income", formatINR(familyProfile.annualFamilyIncome)],
                  ["Ration card", !familyProfile.rationCardType || familyProfile.rationCardType === "Unknown" ? "None or not sure" : familyProfile.rationCardType],
                ].map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-ink-muted">{k}</dt>
                    <dd className="font-medium">{v}</dd>
                  </div>
                ))}
              </dl>
            )}
          </section>
        </div>
      )}
    </>
  );
}

function describe(m: FamilyMember): string {
  return [m.isPrimary ? "You" : m.relation, m.age === null ? "age not given" : `${m.age} years`, m.occupationOrRole.replace(/_/g, " ")].join(", ");
}

function MemberPage({ member }: { member: FamilyMember }) {
  const { familyProfile, calendarEvents, openMember, openPrepareFor, setActiveTab } = useFamily();
  const [editing, setEditing] = useState(false);
  if (!familyProfile) return null;
  const index = familyProfile.members.findIndex((m) => m.id === member.id);
  const schemes = matchSchemesForMember(member, familyProfile);
  const misspelt = member.documents.filter((d) => d.nameOnDoc && !namesMatch(d.nameOnDoc, member.name));
  const dates = calendarEvents
    .filter((e) => e.memberId === member.id || (!e.memberId && e.memberName === member.name))
    .sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div>
      <button type="button" onClick={() => openMember(null)} className={`${linkBtn} mb-5`}>
        <ArrowLeft className="h-4 w-4" /> Family
      </button>
      <header className="mb-8 flex flex-wrap items-center gap-4">
        <Avatar name={member.name} index={index} size={64} />
        <div className="min-w-0 flex-1">
          <h1 className="text-3xl font-bold leading-tight">{member.name}</h1>
          <p className="text-ink-secondary">{describe(member)}</p>
        </div>
        {!editing && (
          <button type="button" onClick={() => setEditing(true)} className={quietBtn}>Edit details</button>
        )}
      </header>

      {editing && <MemberEditor member={member} onClose={() => setEditing(false)} />}

      {misspelt.length > 0 && !editing && (
        <div className="mb-6">
          <Notice tone="bad" title="The name is not the same on every document">
            {misspelt.map((d) => (
              <p key={d.docType}>
                {d.docType} says <strong className="text-ink">{d.nameOnDoc}</strong>. Get one of them corrected before you apply.
              </p>
            ))}
          </Notice>
        </div>
      )}

      {member.missingFields.length > 0 && !editing && (
        <p className="mb-8 text-ink-secondary">
          <span className="font-semibold text-ink">Still needed:</span> {member.missingFields.join(", ")}
        </p>
      )}

      <div className="grid items-start gap-x-14 gap-y-10 @4xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <section>
          <SectionTitle>Schemes that may fit</SectionTitle>
          {schemes.length === 0 ? (
            <p className="py-3 text-ink-secondary">None yet. Add an age, state and occupation to see schemes.</p>
          ) : (
            <ul>
              {schemes.map(({ scheme, readyDocs, missingDocs }) => (
                <li key={scheme.id}>
                  <button type="button" onClick={() => openPrepareFor(member.id, scheme.id)} className={rowCls}>
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{scheme.name}</span>
                      <span className="block text-ink-muted">{schemeDateLabel(scheme)}</span>
                    </span>
                    <span className={`shrink-0 text-right ${missingDocs.length ? "text-ink-secondary" : "font-medium text-verified"}`}>
                      {missingDocs.length ? `${readyDocs.length} of ${scheme.requiredDocuments.length} documents` : "Documents ready"}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4"><AgentSearch member={member} /></div>
        </section>

        <div className="space-y-10">
        <section>
          <SectionTitle
            action={<button type="button" className={linkBtn} onClick={() => setActiveTab("scan")}>Add a document</button>}
          >
            Documents
          </SectionTitle>
          {member.documents.length === 0 ? (
            <p className="py-3 text-ink-secondary">No documents saved yet.</p>
          ) : (
            <ul>
              {member.documents.map((d) => (
                <li key={d.docType} className="flex flex-wrap items-baseline justify-between gap-x-6 border-b border-border-cool py-3 last:border-0">
                  <span className="font-medium">{d.docType}</span>
                  <span className="text-ink-muted">
                    {d.selfDeclared ? "You said you have this" : `${d.nameOnDoc}, ${d.maskedNumber}`}
                    {d.expiryDate && `, valid until ${formatReadableDate(d.expiryDate)}`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {dates.length > 0 && (
          <section>
            <SectionTitle>Dates</SectionTitle>
            <ul>
              {dates.map((e) => (
                <li key={e.id} className="flex items-center gap-4 py-3">
                  <DateBlock iso={e.date} category={e.category} />
                  <span className="flex-1 font-medium">{e.title}</span>
                  <span className={daysUntil(e.date) <= 7 ? "text-compliance" : "text-ink-muted"}>{dueLabel(e.date)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        </div>
      </div>
    </div>
  );
}

function HouseholdEditor({ onClose }: { onClose: () => void }) {
  const { familyProfile, updateHousehold, pushToast } = useFamily();
  const [state, setState] = useState(familyProfile?.state || "All");
  const [income, setIncome] = useState(familyProfile?.annualFamilyIncome?.toString() ?? "");
  const [card, setCard] = useState<FamilyProfile["rationCardType"]>(familyProfile?.rationCardType || "Unknown");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        updateHousehold({ state, annualFamilyIncome: income === "" ? null : Number(income), rationCardType: card });
        pushToast("Household details saved.", "success");
        onClose();
      }}
      className="grid gap-5 py-4 sm:grid-cols-3 @4xl:grid-cols-1"
    >
      <Field label="State">
        <select className={inputCls} value={state} onChange={(e) => setState(e.target.value)}>
          <option value="All">Not given</option>
          {INDIAN_STATES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </Field>
      <Field label="Yearly income in rupees">
        <input className={inputCls} type="number" min={0} value={income} onChange={(e) => setIncome(e.target.value)} />
      </Field>
      <Field label="Ration card">
        <select className={inputCls} value={card} onChange={(e) => setCard(e.target.value as FamilyProfile["rationCardType"])}>
          <option value="Unknown">None or not sure</option>
          <option value="PHH">PHH or white card</option>
          <option value="BPL">BPL</option>
          <option value="AAY">AAY</option>
          <option value="APL">APL</option>
        </select>
      </Field>
      <div className="flex gap-2 sm:col-span-3 @4xl:col-span-1">
        <button type="submit" className={primaryBtn}>Save</button>
        <button type="button" onClick={onClose} className={quietBtn}>Cancel</button>
      </div>
    </form>
  );
}
