"use client";

import React from "react";
import { X } from "lucide-react";
import { useFamily } from "@/context/FamilyContext";

/** Shown on every screen, including sign-in and setup. */
export function Toasts() {
  const { toasts, dismissToast } = useFamily();
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 bottom-20 z-[60] flex flex-col items-center gap-2 lg:bottom-6"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="on-shell pointer-events-auto flex max-w-md items-start gap-3 rounded-md bg-ink py-3 pl-4 pr-2 text-white"
        >
          <p className="flex-1">{toast.message}</p>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label="Dismiss"
            className="rounded p-1 text-white/70 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
