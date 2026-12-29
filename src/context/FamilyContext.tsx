"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import type {
  AuthUser,
  CalendarEvent,
  FamilyMember,
  FamilyProfile,
  Language,
  MismatchReport,
  TabId,
  ToastMessage,
  VerifiedDocMeta,
} from "@/types/parivargov";
import {
  DEMO_CALENDAR_EVENTS,
  DEMO_FAMILY_PROFILE,
} from "@/lib/demo-data";
import { daysUntil } from "@/lib/dates";
import { docKind } from "@/lib/scheme-matcher";

const AUTH_KEY = "parivargov_auth_user_v2";
const LANGUAGE_KEY = "parivargov_language_v1";
const DEMO_EMAIL = "rajesh.sharma@demo.parivargov.in";

/** Everything saved for one account. Each account on this browser has its own. */
interface Workspace {
  setupDone: boolean;
  profile: FamilyProfile | null;
  scans: MismatchReport[];
  events: CalendarEvent[];
  digilocker: boolean;
}

const EMPTY_WORKSPACE: Workspace = {
  setupDone: false,
  profile: null,
  scans: [],
  events: [],
  digilocker: false,
};

const workspaceKey = (email: string) => `parivargov_workspace_v2:${email}`;

const LEGACY_KEYS = {
  setupDone: "parivargov_primary_setup_v2",
  profile: "parivargov_family_profile_v1",
  scans: "parivargov_scan_reports_v1",
  events: "parivargov_calendar_events_v1",
  digilocker: "parivargov_digilocker_v1",
} as const;

function readJSON<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJSON(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be full or blocked; the app still works for this visit.
  }
}

function loadWorkspace(email: string): Workspace {
  return { ...EMPTY_WORKSPACE, ...(readJSON<Workspace>(workspaceKey(email)) ?? {}) };
}

/** Moves data saved by the first version of the app into the signed-in account, once. */
function migrateLegacy(email: string) {
  try {
    if (!localStorage.getItem(LEGACY_KEYS.setupDone)) return;
    if (!localStorage.getItem(workspaceKey(email))) {
      const old: Record<string, unknown> = {};
      for (const [field, key] of Object.entries(LEGACY_KEYS)) {
        const value = readJSON(key);
        if (value !== null) old[field] = value;
      }
      writeJSON(workspaceKey(email), { ...EMPTY_WORKSPACE, ...old });
    }
    Object.values(LEGACY_KEYS).forEach((k) => localStorage.removeItem(k));
  } catch {
    // ignore
  }
}

interface CompletePrimaryPayload {
  fullName: string;
  age: number;
  state: string;
  occupationOrRole: string;
  gender: "female" | "male" | "other" | "unspecified";
  annualFamilyIncome: number | null;
  rationCardType?: FamilyProfile["rationCardType"];
  documents: VerifiedDocMeta[];
  viaDigiLocker: boolean;
}

interface FamilyContextValue {
  authUser: AuthUser | null;
  signIn: (email: string, fullName?: string, mobile?: string) => void;
  signUp: (fullName: string, email: string, mobile?: string) => void;
  signOut: () => void;
  primarySetupComplete: boolean;
  completePrimarySetup: (payload: CompletePrimaryPayload) => void;
  activeTab: TabId;
  setActiveTab: (tab: TabId) => void;
  familyProfile: FamilyProfile | null;
  setFamilyProfile: (profile: FamilyProfile | null) => void;
  updateHousehold: (changes: Partial<Omit<FamilyProfile, "members">>) => void;
  updateMember: (id: string, changes: Partial<FamilyMember>) => void;
  removeMember: (id: string) => void;
  saveDocument: (memberId: string, doc: VerifiedDocMeta) => void;
  removeDocument: (memberId: string, docType: string) => void;
  language: Language;
  setLanguage: (language: Language) => void;
  appendFamilyMembers: (
    members: FamilyMember[],
    state?: string,
    annualFamilyIncome?: number | null,
    followUpQuestion?: string | null
  ) => { added: number; updated: number };
  scanReports: MismatchReport[];
  addScanReport: (report: MismatchReport) => void;
  calendarEvents: CalendarEvent[];
  addCalendarEvent: (event: Omit<CalendarEvent, "id"> & { id?: string }) => boolean;
  removeCalendarEvent: (id: string) => void;
  digiLockerConnected: boolean;
  toggleDigiLocker: () => void;
  loadDemoFamily: () => void;
  clearWorkspace: () => void;
  selectedMemberIdForPrepare: string | null;
  selectedSchemeIdForPrepare: string | null;
  openPrepareFor: (memberId: string, schemeId?: string) => void;
  /** The person whose page is open under Family, or null for the whole list. */
  openMemberId: string | null;
  openMember: (id: string | null) => void;
  toasts: ToastMessage[];
  pushToast: (message: string, type?: ToastMessage["type"]) => void;
  dismissToast: (id: string) => void;
  hydrated: boolean;
}

const FamilyContext = createContext<FamilyContextValue | null>(null);

export function FamilyProvider({ children }: { children: React.ReactNode }) {
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [primarySetupComplete, setPrimarySetupComplete] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>("dashboard");
  const [familyProfile, setFamilyProfileState] = useState<FamilyProfile | null>(null);
  const [scanReports, setScanReports] = useState<MismatchReport[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([]);
  const [digiLockerConnected, setDigiLockerConnected] = useState(false);
  const [selectedMemberIdForPrepare, setSelectedMemberIdForPrepare] = useState<string | null>(null);
  const [selectedSchemeIdForPrepare, setSelectedSchemeIdForPrepare] = useState<string | null>(null);
  const [openMemberId, setOpenMemberId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [language, setLanguageState] = useState<Language>("en");
  // Latest values for callbacks that must answer straight away.
  const eventsRef = useRef(calendarEvents);
  const profileRef = useRef(familyProfile);
  useEffect(() => {
    eventsRef.current = calendarEvents;
    profileRef.current = familyProfile;
  }, [calendarEvents, familyProfile]);

  const pushToast = useCallback(
    (message: string, type: ToastMessage["type"] = "info") => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts([{ id, message, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4000);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const applyWorkspace = useCallback((ws: Workspace) => {
    setPrimarySetupComplete(ws.setupDone);
    setFamilyProfileState(ws.profile);
    setScanReports(ws.scans);
    setCalendarEvents(ws.events);
    setDigiLockerConnected(ws.digilocker);
    setSelectedMemberIdForPrepare(null);
    setSelectedSchemeIdForPrepare(null);
    setOpenMemberId(null);
    setActiveTab("dashboard");
  }, []);

  const enterAccount = useCallback(
    (user: AuthUser, workspace?: Workspace) => {
      setAuthUser(user);
      applyWorkspace(workspace ?? loadWorkspace(user.email));
    },
    [applyWorkspace]
  );

  // Load the last account on this browser
  useEffect(() => {
    const savedLanguage = readJSON<Language>(LANGUAGE_KEY);
    if (savedLanguage) setLanguageState(savedLanguage);
    const savedAuth = readJSON<AuthUser>(AUTH_KEY);
    if (savedAuth?.email) {
      migrateLegacy(savedAuth.email);
      enterAccount(savedAuth);
    }
    setHydrated(true);
  }, [enterAccount]);

  // Save changes to the signed-in account
  useEffect(() => {
    if (!hydrated) return;
    if (!authUser) {
      try {
        localStorage.removeItem(AUTH_KEY);
      } catch {
        // ignore
      }
      return;
    }
    writeJSON(AUTH_KEY, authUser);
    writeJSON(workspaceKey(authUser.email), {
      setupDone: primarySetupComplete,
      profile: familyProfile,
      scans: scanReports,
      events: calendarEvents,
      digilocker: digiLockerConnected,
    } satisfies Workspace);
  }, [hydrated, authUser, primarySetupComplete, familyProfile, scanReports, calendarEvents, digiLockerConnected]);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = useCallback((next: Language) => {
    setLanguageState(next);
    writeJSON(LANGUAGE_KEY, next);
  }, []);

  // While the app is open, show a phone or desktop alert for dates in the next 7 days, once a day each
  useEffect(() => {
    if (!hydrated || !authUser || typeof Notification === "undefined") return;
    if (Notification.permission !== "granted") return;
    const today = new Date().toDateString();
    const key = `parivargov_alerted:${authUser.email}`;
    const saved = readJSON<{ day: string; ids: string[] }>(key);
    const alerted = saved?.day === today ? saved.ids : [];
    const due = calendarEvents.filter((e) => {
      const n = daysUntil(e.date);
      return n >= 0 && n <= 7 && !alerted.includes(e.id);
    });
    if (due.length === 0) return;
    for (const e of due.slice(0, 3)) {
      try {
        new Notification(e.title, { body: `${e.memberName} · ${e.date}`, tag: e.id });
      } catch {
        return; // Some phones only allow this from an installed app
      }
    }
    writeJSON(key, { day: today, ids: [...alerted, ...due.map((e) => e.id)] });
  }, [hydrated, authUser, calendarEvents]);

  const signIn = useCallback(
    (email: string, fullName?: string, mobile?: string) => {
      const derivedName =
        fullName?.trim() ||
        email
          .split("@")[0]
          .replace(/[._-]+/g, " ")
          .replace(/\b\w/g, (c) => c.toUpperCase());
      const user: AuthUser = {
        id: `usr-${Date.now()}`,
        fullName: derivedName || "Primary Member",
        email: email.trim().toLowerCase(),
        mobile: mobile?.trim() || undefined,
        signedInAt: new Date().toISOString(),
      };
      const known = loadWorkspace(user.email);
      const savedName = known.profile?.members.find((m) => m.isPrimary)?.name;
      if (savedName && !fullName) user.fullName = savedName;
      enterAccount(user, known);
      pushToast(`Welcome, ${user.fullName}.`, "success");
    },
    [enterAccount, pushToast]
  );

  const signUp = useCallback(
    (fullName: string, email: string, mobile?: string) => {
      const user: AuthUser = {
        id: `usr-${Date.now()}`,
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        mobile: mobile?.trim() || undefined,
        signedInAt: new Date().toISOString(),
      };
      const existing = loadWorkspace(user.email);
      enterAccount(user, existing);
      pushToast(
        existing.setupDone
          ? `Welcome back, ${user.fullName}. Your saved family is here.`
          : `Welcome, ${user.fullName}. Add your details to continue.`,
        "success"
      );
    },
    [enterAccount, pushToast]
  );

  const signOut = useCallback(() => {
    setAuthUser(null);
    applyWorkspace(EMPTY_WORKSPACE);
    pushToast("Signed out.", "info");
  }, [applyWorkspace, pushToast]);

  const completePrimarySetup = useCallback(
    (payload: CompletePrimaryPayload) => {
      const primaryMember: FamilyMember = {
        id: `mem-primary-${Date.now()}`,
        name: payload.fullName.trim(),
        relation: "Self",
        age: payload.age,
        occupationOrRole: payload.occupationOrRole,
        state: payload.state,
        gender: payload.gender,
        isPrimary: true,
        missingFields: [],
        documents: payload.documents,
      };

      const householdLabel = `${payload.fullName.trim().split(" ")[0]}'s Household`;

      setFamilyProfileState((prev) => {
        if (prev && prev.members.length > 0) {
          const withoutOldPrimary = prev.members.filter((m) => !m.isPrimary);
          return {
            ...prev,
            householdName: prev.householdName || householdLabel,
            state: payload.state,
            annualFamilyIncome: payload.annualFamilyIncome,
            rationCardType: payload.rationCardType || prev.rationCardType,
            members: [primaryMember, ...withoutOldPrimary],
            lastUpdated: new Date().toISOString(),
          };
        }
        return {
          householdName: householdLabel,
          state: payload.state,
          annualFamilyIncome: payload.annualFamilyIncome,
          rationCardType: payload.rationCardType,
          members: [primaryMember],
          followUpQuestion: null,
          lastUpdated: new Date().toISOString(),
        };
      });

      if (payload.viaDigiLocker) {
        setDigiLockerConnected(true);
      }

      setPrimarySetupComplete(true);
      setActiveTab("dashboard");
      pushToast(
        "Your profile is saved. You can add family members anytime.",
        "success"
      );
    },
    [pushToast]
  );

  const setFamilyProfile = useCallback((profile: FamilyProfile | null) => {
    setFamilyProfileState(profile);
  }, []);

  const updateHousehold = useCallback(
    (changes: Partial<Omit<FamilyProfile, "members">>) =>
      setFamilyProfileState((prev) =>
        prev ? { ...prev, ...changes, lastUpdated: new Date().toISOString() } : prev
      ),
    []
  );

  const editMembers = useCallback(
    (edit: (members: FamilyMember[]) => FamilyMember[]) =>
      setFamilyProfileState((prev) =>
        prev ? { ...prev, members: edit(prev.members), lastUpdated: new Date().toISOString() } : prev
      ),
    []
  );

  const updateMember = useCallback(
    (id: string, changes: Partial<FamilyMember>) => {
      editMembers((ms) => ms.map((m) => (m.id === id ? { ...m, ...changes } : m)));
      if (changes.name) {
        const memberName = changes.name;
        setCalendarEvents((prev) => prev.map((e) => (e.memberId === id ? { ...e, memberName } : e)));
      }
    },
    [editMembers]
  );

  const removeMember = useCallback(
    (id: string) => {
      editMembers((ms) => ms.filter((m) => m.id !== id || m.isPrimary));
      setCalendarEvents((prev) => prev.filter((e) => e.memberId !== id));
    },
    [editMembers]
  );

  const saveDocument = useCallback(
    (memberId: string, doc: VerifiedDocMeta) =>
      editMembers((ms) =>
        ms.map((m) =>
          m.id === memberId
            ? {
                ...m,
                documents: [...m.documents.filter((d) => docKind(d.docType) !== docKind(doc.docType)), doc],
                missingFields: m.missingFields.filter((f) => docKind(f) !== docKind(doc.docType)),
              }
            : m
        )
      ),
    [editMembers]
  );

  const removeDocument = useCallback(
    (memberId: string, docType: string) =>
      editMembers((ms) =>
        ms.map((m) =>
          m.id === memberId ? { ...m, documents: m.documents.filter((d) => d.docType !== docType) } : m
        )
      ),
    [editMembers]
  );

  /** Adds new people and updates ones already saved, matched by name (or "Self" for the account holder). */
  const appendFamilyMembers = useCallback(
    (
      newMembers: FamilyMember[],
      state?: string,
      annualFamilyIncome?: number | null,
      followUpQuestion?: string | null
    ) => {
      const prev = profileRef.current;
      const members = [...(prev?.members ?? [])];
      let added = 0;
      let updated = 0;
      for (const m of newMembers) {
        const name = m.name.trim().toLowerCase();
        const isSelf = m.relation.trim().toLowerCase() === "self";
        const i = members.findIndex(
          (x) => x.name.trim().toLowerCase() === name || (isSelf && x.isPrimary)
        );
        if (i < 0) {
          members.push(m);
          added++;
          continue;
        }
        const old = members[i];
        members[i] = {
          ...old,
          relation: old.isPrimary ? old.relation : m.relation || old.relation,
          age: m.age ?? old.age,
          occupationOrRole: m.occupationOrRole && m.occupationOrRole !== "general" ? m.occupationOrRole : old.occupationOrRole,
          state: m.state && m.state !== "All" ? m.state : old.state,
          gender: m.gender && m.gender !== "unspecified" ? m.gender : old.gender,
          missingFields: m.missingFields,
        };
        updated++;
      }
      const next: FamilyProfile = {
        householdName: prev?.householdName ?? "Your Household",
        rationCardType: prev?.rationCardType,
        state: state && state !== "All" ? state : (prev?.state ?? "All"),
        annualFamilyIncome: annualFamilyIncome ?? prev?.annualFamilyIncome ?? null,
        members,
        followUpQuestion: followUpQuestion ?? null,
        lastUpdated: new Date().toISOString(),
      };
      profileRef.current = next;
      setFamilyProfileState(next);
      return { added, updated };
    },
    []
  );

  const addScanReport = useCallback((report: MismatchReport) => {
    const withMeta: MismatchReport = {
      ...report,
      id: report.id || `scan-${Date.now()}`,
      checkedAt: report.checkedAt || new Date().toISOString(),
    };
    setScanReports((prev) => [withMeta, ...prev.filter((r) => r.id !== withMeta.id)].slice(0, 12));
  }, []);

  const addCalendarEvent = useCallback(
    (event: Omit<CalendarEvent, "id"> & { id?: string }) => {
      const title = event.title.trim().toLowerCase();
      const duplicate = eventsRef.current.some(
        (e) =>
          e.title.trim().toLowerCase() === title &&
          e.date === event.date &&
          e.memberName === event.memberName
      );
      if (duplicate) return false;
      const newEvent: CalendarEvent = {
        ...event,
        id: event.id || `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      };
      const next = [...eventsRef.current, newEvent].sort((a, b) => a.date.localeCompare(b.date));
      eventsRef.current = next;
      setCalendarEvents(next);
      return true;
    },
    []
  );

  const removeCalendarEvent = useCallback((id: string) => {
    setCalendarEvents((prev) => prev.filter((e) => e.id !== id));
  }, []);

  /** Opens the sample family in its own account, so a real family's data is never replaced. */
  const loadDemoFamily = useCallback(() => {
    const now = new Date().toISOString();
    enterAccount(
      { id: "usr-demo-rajesh", fullName: "Rajesh Sharma", email: DEMO_EMAIL, signedInAt: now },
      {
        setupDone: true,
        digilocker: true,
        scans: [],
        events: DEMO_CALENDAR_EVENTS,
        profile: {
          ...DEMO_FAMILY_PROFILE,
          lastUpdated: now,
          members: DEMO_FAMILY_PROFILE.members.map((m) => ({
            ...m,
            relation: m.id === "mem-rajesh" ? "Self" : m.relation,
            isPrimary: m.id === "mem-rajesh",
            documents: m.documents.map((d) => ({ ...d, verifiedViaDigiLocker: true })),
          })),
        },
      }
    );
    pushToast("Opened the sample Sharma family. Your own data is kept separately.", "success");
  }, [enterAccount, pushToast]);

  const toggleDigiLocker = useCallback(() => {
    const next = !digiLockerConnected;
    setDigiLockerConnected(next);
    pushToast(
      next
        ? "DigiLocker demo is on. It shows the flow only and does not fetch real documents."
        : "DigiLocker demo is off.",
      "info"
    );
  }, [digiLockerConnected, pushToast]);

  const clearWorkspace = useCallback(() => {
    if (!window.confirm("Delete this family's details, documents and dates from this browser?")) return;
    applyWorkspace(EMPTY_WORKSPACE);
    pushToast("This family's data was deleted from this browser.", "info");
  }, [applyWorkspace, pushToast]);

  const openPrepareFor = useCallback((memberId: string, schemeId?: string) => {
    setSelectedMemberIdForPrepare(memberId);
    setSelectedSchemeIdForPrepare(schemeId ?? null);
    setActiveTab("prepare");
  }, []);

  const openMember = useCallback((id: string | null) => {
    setOpenMemberId(id);
    setActiveTab("onboard");
  }, []);

  return (
    <FamilyContext.Provider
      value={{
        authUser,
        signIn,
        signUp,
        signOut,
        primarySetupComplete,
        completePrimarySetup,
        activeTab,
        setActiveTab,
        familyProfile,
        setFamilyProfile,
        updateHousehold,
        updateMember,
        removeMember,
        saveDocument,
        removeDocument,
        language,
        setLanguage,
        appendFamilyMembers,
        scanReports,
        addScanReport,
        calendarEvents,
        addCalendarEvent,
        removeCalendarEvent,
        digiLockerConnected,
        toggleDigiLocker,
        loadDemoFamily,
        clearWorkspace,
        selectedMemberIdForPrepare,
        selectedSchemeIdForPrepare,
        openPrepareFor,
        openMemberId,
        openMember,
        toasts,
        pushToast,
        dismissToast,
        hydrated,
      }}
    >
      {children}
    </FamilyContext.Provider>
  );
}

export function useFamily() {
  const ctx = useContext(FamilyContext);
  if (!ctx) {
    throw new Error("useFamily must be used inside <FamilyProvider>");
  }
  return ctx;
}
