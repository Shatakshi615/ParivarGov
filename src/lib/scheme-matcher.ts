import type { FamilyMember, FamilyProfile, Scheme } from "@/types/parivargov";
import { todayISO } from "@/lib/dates";
import { SCHEMES } from "@/lib/demo-data";

export interface MatchedSchemeResult {
  scheme: Scheme;
  readyDocs: string[];
  missingDocs: string[];
  readinessPercent: number;
}

/** Reduces a document name to one kind, so "Bank Passbook (Aadhaar-seeded)" is a bank passbook, not an Aadhaar card. */
export function docKind(name: string): string {
  const s = name.toLowerCase();
  const kinds: Array<[string, RegExp]> = [
    ["nominee", /nominee|family member/],
    ["mobile", /mobile/],
    ["form121", /form\s*(121|15h|15g)/],
    ["scss", /scss/],
    ["lpg", /lpg/],
    ["land", /land|pattadar/],
    ["bank", /bank|cheque/],
    ["electricity", /electricity/],
    ["ration", /ration|food security/],
    ["marksheet", /mark\s*sheet|marks memo/],
    ["bonafide", /bonafide/],
    ["income", /income certificate/],
    ["admission", /admission/],
    ["roof", /roof|ownership/],
    ["photo", /photo/],
    ["aadhaar", /aadhaar|aadhar/],
    ["pan", /\bpan\b/],
  ];
  return kinds.find(([, re]) => re.test(s))?.[0] ?? s.replace(/[^a-z0-9]/g, "");
}

/** Documents that belong to the whole home, so any member's copy counts. */
const SHARED_KINDS = new Set(["ration", "electricity", "income", "roof", "lpg"]);

export function findDocument(member: FamilyMember, profile: FamilyProfile, requiredDoc: string) {
  const kind = docKind(requiredDoc);
  const has = (m: FamilyMember) => m.documents.find((d) => docKind(d.docType) === kind);
  return has(member) ?? (SHARED_KINDS.has(kind) ? profile.members.map(has).find(Boolean) : undefined);
}

export function matchSchemesForMember(
  member: FamilyMember,
  profile: FamilyProfile
): MatchedSchemeResult[] {
  const memberState = (member.state || profile.state || "All").toLowerCase();
  const role = member.occupationOrRole.toLowerCase();
  const income = profile.annualFamilyIncome;

  return SCHEMES.filter((scheme) => {
    // State filter
    if (
      scheme.state !== "All" &&
      scheme.state.toLowerCase() !== memberState
    ) {
      return false;
    }

    // Gender filter
    if (scheme.genderOnly) {
      if (member.gender && member.gender !== "unspecified") {
        if (member.gender !== scheme.genderOnly) return false;
      } else {
        // Infer loosely from relation for natural language onboarding
        const rel = member.relation.toLowerCase();
        const isFemaleRel = [
          "mother",
          "daughter",
          "wife",
          "sister",
          "grandmother",
          "aunt",
        ].some((k) => rel.includes(k));
        if (!isFemaleRel) return false;
      }
    }

    // Age filter
    if (member.age !== null) {
      if (scheme.minAge !== undefined && member.age < scheme.minAge) return false;
      if (scheme.maxAge !== undefined && member.age > scheme.maxAge) return false;
    }

    // Income filter (if income is known)
    if (
      scheme.maxIncome !== null &&
      scheme.maxIncome !== undefined &&
      income !== null &&
      income > scheme.maxIncome
    ) {
      return false;
    }

    // Ration card homes only (unknown cards are not assumed to qualify)
    if (
      scheme.needsRationCard &&
      !["BPL", "PHH", "AAY"].includes(profile.rationCardType || "")
    ) {
      return false;
    }

    // Schemes for a set age need a known age
    if (member.age === null && scheme.minAge !== undefined && scheme.minAge >= 60) {
      return false;
    }

    // Role match
    const roleMatched = scheme.targetRoles.some((target) => {
      if (target === "any" || role.includes(target)) return true;
      if (target === "senior_citizen" && member.age !== null && member.age >= 60) {
        return true;
      }
      if (target === "student" && role.includes("college")) return true;
      return false;
    });

    return roleMatched;
  }).map((scheme) => {
    const readyDocs: string[] = [];
    const missingDocs: string[] = [];

    for (const req of scheme.requiredDocuments) {
      if (findDocument(member, profile, req)) {
        readyDocs.push(req);
      } else {
        missingDocs.push(req);
      }
    }

    const total = scheme.requiredDocuments.length || 1;
    const readinessPercent = Math.round((readyDocs.length / total) * 100);

    return {
      scheme,
      readyDocs,
      missingDocs,
      readinessPercent,
    };
  });
}

export function formatReadableDate(iso: string): string {
  const parsed = new Date(iso + (iso.length === 10 ? "T00:00:00" : ""));
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** Says what a scheme's date means, so a suggestion never reads like a government deadline. */
export function schemeDateLabel(scheme: Pick<Scheme, "deadline" | "deadlineType">): string {
  const date = scheme.deadline ? formatReadableDate(scheme.deadline) : "";
  if (scheme.deadline && scheme.deadline < todayISO()) return `Date passed (${date}) · check the portal`;
  switch (scheme.deadlineType) {
    case "last_date":
      return `Last date ${date}`;
    case "scheme_end":
      return `Scheme ends ${date}`;
    case "varies":
      return "Last date differs by state";
    case "suggested":
      return `Suggested by ${date}`;
    case "overdue_if_pending":
      return "Last date passed · check status now";
    case "open":
      return "Open all year";
  }
}

export function formatINR(amount: number | null | undefined): string {
  if (amount === null || amount === undefined) return "Not provided";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}
