"use client";

import React, { useState } from "react";
import { useFamily } from "@/context/FamilyContext";
import { Field } from "@/components/kit";
import { inputCls, primaryBtn, quietBtn } from "@/components/ui";
import type { CalendarEvent } from "@/types/parivargov";

export function AddDeadline({ onClose }: { onClose: () => void }) {
  const { familyProfile, addCalendarEvent, pushToast } = useFamily();
  const members = familyProfile?.members ?? [];
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [category, setCategory] = useState<CalendarEvent["category"]>("renewal");
  const [memberId, setMemberId] = useState("");

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const member = members.find((m) => m.id === memberId);
    const added = addCalendarEvent({
      title: title.trim(),
      date,
      category,
      memberId: member?.id,
      memberName: member?.name || "Household",
      description: "Added by your family.",
      addedFrom: "manual",
    });
    pushToast(added ? "Date added." : "This is already on the calendar.", added ? "success" : "info");
    if (added) onClose();
  };

  return (
    <form onSubmit={save} className="mb-8 grid gap-5 rounded-lg bg-canvas px-5 py-6 sm:grid-cols-3 sm:px-7">
      <div className="sm:col-span-3">
        <Field label="What is due?">
          <input required maxLength={100} className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Renew driving licence" />
        </Field>
      </div>
      <Field label="Date">
        <input required type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} />
      </Field>
      <Field label="Who is it for?">
        <select className={inputCls} value={memberId} onChange={(e) => setMemberId(e.target.value)}>
          <option value="">Everyone</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>{m.name}</option>
          ))}
        </select>
      </Field>
      <Field label="Type">
        <select className={inputCls} value={category} onChange={(e) => setCategory(e.target.value as CalendarEvent["category"])}>
          <option value="scheme">Scheme</option>
          <option value="renewal">Renewal</option>
          <option value="compliance">Compliance</option>
        </select>
      </Field>
      <div className="flex gap-2 sm:col-span-3">
        <button type="submit" className={primaryBtn}>Save date</button>
        <button type="button" onClick={onClose} className={quietBtn}>Cancel</button>
      </div>
    </form>
  );
}
