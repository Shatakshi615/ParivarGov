import { commonRules, generateWithSearch, maskPossibleIdNumbers, parseLanguage, route, UserError } from "@/lib/gemini";
import type { ChatTurn } from "@/types/parivargov";

export const runtime = "nodejs";
export const maxDuration = 60;

export const POST = route(async (req) => {
  const body = (await req.json().catch(() => ({}))) as {
    messages?: ChatTurn[];
    household?: string;
    language?: string;
  };
  const messages = (body.messages || []).slice(-10);
  const last = messages.at(-1);
  if (!last?.text?.trim() || last.role !== "user") throw new UserError("Type a question first.");
  if (last.text.length > 2000) throw new UserError("Please keep the question under 2,000 characters.");

  const transcript = messages
    .map((m) => `${m.role === "user" ? "Family" : "ParivarGov"}: ${maskPossibleIdNumbers(String(m.text).slice(0, 2000))}`)
    .join("\n\n");
  const { text, sources } = await generateWithSearch(
    "You are ParivarGov, a helper for Indian families with government schemes, documents and deadlines. " +
      "Answer the last question in at most 120 words, as plain text with no markdown. Use the household details when they matter. " +
      "Search for anything that can change, such as dates, amounts, fees and eligibility, and prefer .gov.in and .nic.in pages. " +
      "Say so when you are not sure, and point to the official portal. You are not a government service. " +
      "Never ask for an Aadhaar number, PAN, OTP, password or bank detail." +
      commonRules(parseLanguage(body.language)),
    `HOUSEHOLD\n${maskPossibleIdNumbers(String(body.household || "Not added yet").slice(0, 4000))}\n\nCONVERSATION\n${transcript}`
  );
  return { text: maskPossibleIdNumbers(text), sources };
});
