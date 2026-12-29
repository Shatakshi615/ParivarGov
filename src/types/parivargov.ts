export type TabId = "dashboard" | "onboard" | "scan" | "prepare" | "track" | "decode";

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  mobile?: string;
  signedInAt: string;
}

export interface VerifiedDocMeta {
  docType: string;
  label: string;
  maskedNumber: string; // e.g., XXXX-XXXX-4821 — never store raw ID numbers
  verifiedViaDigiLocker: boolean;
  uploadedLocally?: boolean;
  nameOnDoc: string;
  dobOnDoc?: string | null;
  expiryDate?: string | null;
  issuedBy?: string;
  /** True when the user said "I have this" and no file was read. */
  selfDeclared?: boolean;
}

export type Language = "en" | "hi" | "te";

export interface FamilyMember {
  id: string;
  name: string;
  relation: string; // Self, Mother, Father, Daughter, Son, Grandmother, Grandfather, etc.
  age: number | null;
  occupationOrRole: string; // student, salaried, farmer, homemaker, senior_citizen, self_employed
  state?: string;
  gender?: "female" | "male" | "other" | "unspecified";
  isPrimary?: boolean;
  missingFields: string[];
  documents: VerifiedDocMeta[];
}

export interface FamilyProfile {
  householdName: string;
  state: string;
  annualFamilyIncome: number | null;
  rationCardType?: "BPL" | "APL" | "AAY" | "PHH" | "Unknown";
  members: FamilyMember[];
  followUpQuestion?: string | null;
  lastUpdated: string;
}

export interface Scheme {
  id: string;
  name: string;
  shortName: string;
  category: "scheme" | "renewal" | "compliance";
  level: "Central" | "State";
  state: string; // "All" or state name e.g. "Telangana"
  portalName: string;
  officialUrl: string;
  benefitSummary: string;
  deadline: string | null; // YYYY-MM-DD, or null when there is no fixed date
  /** What the date means, so a suggestion is never shown as a government deadline. */
  deadlineType: "last_date" | "scheme_end" | "varies" | "suggested" | "open" | "overdue_if_pending";
  lastChecked: string;
  needsRationCard?: boolean;
  deadlineNote: string;
  targetRoles: string[];
  minAge?: number;
  maxAge?: number;
  maxIncome?: number | null;
  genderOnly?: "female" | "male";
  requiredDocuments: string[];
  fileSpecs: string[];
  onlineSteps: string[];
  offlineSteps: string[];
}

export interface MismatchFieldItem {
  field: "Name" | "DOB" | "Expiry";
  doc1Value: string;
  doc2Value: string;
  risk: string;
  howToFix: string;
}

export interface MismatchReport {
  id?: string;
  checkedAt?: string;
  memberName?: string;
  doc1: {
    type: string;
    name: string;
    dob: string | null;
    expiryDate: string | null;
    maskedId?: string | null;
  };
  doc2: {
    type: string;
    name: string;
    dob: string | null;
    expiryDate: string | null;
    maskedId?: string | null;
  };
  hasMismatch: boolean;
  severity: "high" | "medium" | "none";
  mismatches: MismatchFieldItem[];
  summary: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  category: "scheme" | "renewal" | "compliance"; // Blue | Amber | Red
  memberName: string;
  memberId?: string;
  schemeId?: string;
  /** "suggested" = a reminder we picked; "official" = a date set by the government or printed on a document. */
  dateType?: "official" | "suggested";
  description: string;
  whyItMatters?: string;
  requiredDocuments?: string[];
  sourceUrl?: string;
  addedFrom?: "scheme" | "prepare" | "decode" | "scan" | "search" | "manual" | "demo";
}

export interface LinkCheck {
  host: string;
  status: "official" | "bank" | "not_official";
}

export interface ReadDocumentResult {
  readable: boolean;
  type: string;
  name: string | null;
  dob: string | null;
  expiryDate: string | null;
  maskedId: string | null;
  issuedBy: string | null;
  note: string | null;
}

export interface SourceLink {
  title: string;
  url: string;
}

export interface LiveScheme {
  name: string;
  whyItFits: string;
  benefit: string;
  officialUrl: string;
  deadline: string | null;
  documents: string[];
}

export interface AgentReport {
  agent: "Schemes" | "Deadlines" | "Documents" | "Orchestrator";
  status: "done" | "failed";
  note: string;
}

export interface DiscoverResponse {
  summary: string;
  schemes: LiveScheme[];
  deadlines: Array<{ schemeName: string; date: string | null; note: string; officialUrl: string }>;
  agents: AgentReport[];
  sources: SourceLink[];
  droppedUnofficial: number;
}

export interface ChatTurn {
  role: "user" | "assistant";
  text: string;
  sources?: SourceLink[];
}

export interface DecodeReport {
  linkChecks?: LinkCheck[];
  verdict: "Official" | "Likely Scam" | "Unverified";
  confidence: "High" | "Medium" | "Low";
  plainEnglishExplanation: string;
  redFlagsOrProof: string[];
  recommendedAction: string;
  calendarEvent: {
    shouldAdd: boolean;
    title: string | null;
    date: string | null;
    category: "scheme" | "renewal" | "compliance";
  };
}

export interface OnboardApiResponse {
  state: string;
  annualFamilyIncome: number | null;
  householdName: string;
  members: Array<{
    name: string;
    relation: string;
    age: number | null;
    occupationOrRole: string;
    state?: string;
    gender?: "female" | "male" | "other" | "unspecified";
    missingFields: string[];
  }>;
  followUpQuestion: string | null;
}

export interface ToastMessage {
  id: string;
  message: string;
  type: "success" | "error" | "info";
}
