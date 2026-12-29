"use client";

import React, { useState } from "react";
import { useFamily } from "@/context/FamilyContext";
import { GENDERS, INDIAN_STATES, ROLES } from "@/lib/options";
import { ErrorText, Field } from "@/components/kit";
import { inputCls, linkBtn, primaryBtn, quietBtn } from "@/components/ui";
import type { FamilyMember } from "@/types/parivargov";

/** Lets the family fill in or correct anything Gemini missed. */
export function MemberEditor({ member, onClose }: { member: FamilyMember; onClose: () => void }) {
  const { updateMember, removeMember, removeDocument, pushToast } = useFamily();
  const [name, setName] = useState(member.name);
  const [relation, setRelation] = useState(member.relation);
  const [age, setAge] = useState(member.age === null ? "" : String(member.age));
  const [role, setRole] = useState(member.occupationOrRole);
  const [state, setState] = useState(member.state || "All");
  const [gender, setGender] = useState<NonNullable<FamilyMember["gender"]>>(member.gender || "unspecified");
  const [error, setError] = useState<string | null>(null);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const n = age === "" ? null : Number(age);
    if (name.trim().length < 2) return setError("Enter the person's name.");
    if (n !== null && (!Number.isInteger(n) || n < 0 || n > 120)) return setError("Enter an age between 0 and 120.");
    const filled = [
      n !== null && /\bage\b/i,
      state !== "All" && /\bstate\b/i,
      gender !== "unspecified" && /gender/i,
      role && /occupation|role|job/i,
    ].filter(Boolean) as RegExp[];
    updateMember(member.id, {
      name: name.trim(),
      relation: relation.trim() || "Family Member",
      age: n,
      occupationOrRole: role,
      state,
      gender,
      missingFields: member.missingFields.filter((f) => !filled.some((re) => re.test(f))),
    });
    pushToast(`Saved ${name.trim()}'s details.`, "success");
    onClose();
  };

  return (
    <form onSubmit={save} className="mb-10 space-y-5 rounded-lg bg-canvas px-5 py-6 sm:px-7">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Name">
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Relation to you">
          <input className={inputCls} value={member.isPrimary ? "You" : relation} disabled={member.isPrimary} onChange={(e) => setRelation(e.target.value)} />
        </Field>
        <Field label="Age">
          <input className={inputCls} type="number" min={0} max={120} value={age} onChange={(e) => setAge(e.target.value)} />
        </Field>
        <Field label="Gender">
          <select className={inputCls} value={gender} onChange={(e) => setGender(e.target.value as typeof gender)}>
            {GENDERS.map((g) => (
              <option key={g.value} value={g.value}>{g.label}</option>
            ))}
          </select>
        </Field>
        <Field label="Occupation">
          <select className={inputCls} value={role} onChange={(e) => setRole(e.target.value)}>
            {!ROLES.some((r) => r.value === role) && <option value={role}>{role.replace(/_/g, " ")}</option>}
            {ROLES.map((r) => (
              <option key={r.value} value={r.value}>{r.label}</option>
            ))}
          </select>
        </Field>
        <Field label="State">
          <select className={inputCls} value={state} onChange={(e) => setState(e.target.value)}>
            <option value="All">Not given</option>
            {INDIAN_STATES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </Field>
      </div>

      {member.documents.length > 0 && (
        <div>
          <p className="font-medium">Saved documents</p>
          <ul>
            {member.documents.map((d) => (
              <li key={d.docType} className="flex items-center justify-between gap-4 border-b border-border-cool py-2">
                {d.docType}
                <button type="button" className={linkBtn} aria-label={`Remove ${d.docType}`} onClick={() => removeDocument(member.id, d.docType)}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <ErrorText>{error}</ErrorText>
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" className={primaryBtn}>Save</button>
        <button type="button" onClick={onClose} className={quietBtn}>Cancel</button>
        {!member.isPrimary && (
          <button
            type="button"
            className="ml-auto font-medium text-compliance hover:underline underline-offset-2"
            onClick={() => {
              if (window.confirm(`Remove ${member.name} and their dates?`)) {
                removeMember(member.id);
                pushToast(`Removed ${member.name}.`, "info");
              }
            }}
          >
            Remove {member.name.split(" ")[0]} from family
          </button>
        )}
      </div>
    </form>
  );
}
