import { commonRules, generateJson, maskPossibleIdNumbers, parseLanguage, route, UserError } from "@/lib/gemini";
import type { OnboardApiResponse } from "@/types/parivargov";

export const runtime = "nodejs";
export const maxDuration = 60;

const ONBOARD_SCHEMA = {
  type: "object",
  properties: {
    householdName: {
      type: "string",
      description: "Short household title e.g. 'Sharma Household'.",
    },
    state: {
      type: "string",
      description: "Indian state name (e.g. 'Telangana', 'Maharashtra') or 'All' if unspecified.",
    },
    annualFamilyIncome: {
      type: ["number", "null"],
      description: "Total annual family income in INR as a plain integer (e.g. 420000), or null if unknown.",
    },
    members: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          relation: {
            type: "string",
            description: "Self, Father, Mother, Daughter, Son, Spouse, Grandfather, Grandmother, etc.",
          },
          age: { type: ["number", "null"] },
          occupationOrRole: {
            type: "string",
            description:
              "Normalized role: one of student, salaried, farmer, homemaker, senior_citizen, self_employed.",
          },
          state: { type: "string" },
          gender: {
            type: "string",
            enum: ["female", "male", "other", "unspecified"],
          },
          missingFields: {
            type: "array",
            items: { type: "string" },
            description:
              "Short list of missing details needed for Indian scheme eligibility (e.g. 'age', 'income certificate', 'state').",
          },
        },
        required: ["name", "relation", "age", "occupationOrRole", "missingFields"],
      },
    },
    followUpQuestion: {
      type: ["string", "null"],
      description: "One short, friendly follow-up question for the most important missing detail, or null.",
    },
  },
  required: ["householdName", "state", "annualFamilyIncome", "members", "followUpQuestion"],
};

export const POST = route(async (req) => {
  const body = (await req.json().catch(() => ({}))) as {
    text?: string;
    language?: string;
    existing?: Array<{ name: string; relation: string }>;
    question?: string | null;
  };
  const text = body.text?.trim();
  if (!text) throw new UserError("Please tell us about your family first.");
  if (text.length > 4000) throw new UserError("That is too long. Please keep it under 4,000 characters.");

  const known = (body.existing || []).slice(0, 20).map((m) => `${m.name} (${m.relation})`).join(", ");
  return generateJson<OnboardApiResponse>(
    "You are ParivarGov's multilingual Indian household onboarding assistant. " +
      "The user may write in English, Hindi, Telugu, or a mix. " +
      "Extract every family member mentioned. Write names in English letters as they would appear on Aadhaar. " +
      "Normalize income ('4.2 lakh' -> 420000, '30k/month' -> 360000) and occupationOrRole to one of: student, salaried, farmer, homemaker, senior_citizen, self_employed. " +
      "Never guess a detail the user did not give: use null, 'unspecified' or 'All', and list it in missingFields. " +
      "The speaker's relation is 'Self'. If a person is already saved, reuse the saved name exactly so the record is updated, not duplicated. " +
      "If the message answers an earlier question, return only the people it changes. " +
      "Ask at most one short follow-up question." +
      commonRules(parseLanguage(body.language)),
    [
      known ? `Already saved: ${known}.` : "",
      body.question ? `Earlier question: ${body.question}` : "",
      `Message: ${maskPossibleIdNumbers(text)}`,
    ]
      .filter(Boolean)
      .join("\n"),
    ONBOARD_SCHEMA
  );
});
