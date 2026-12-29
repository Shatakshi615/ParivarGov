import {
  commonRules,
  fileToPart,
  generateJson,
  maskDeep,
  maskPossibleIdNumbers,
  parseLanguage,
  route,
  UserError,
  type InputPart,
} from "@/lib/gemini";
import { isISODate, todayInIndia } from "@/lib/dates";
import { checkLinks } from "@/lib/link-check";
import type { DecodeReport } from "@/types/parivargov";

export const runtime = "nodejs";
export const maxDuration = 60;

const DECODE_SCHEMA = {
  type: "object",
  properties: {
    verdict: {
      type: "string",
      enum: ["Official", "Likely Scam", "Unverified"],
    },
    confidence: {
      type: "string",
      enum: ["High", "Medium", "Low"],
    },
    plainEnglishExplanation: { type: "string" },
    redFlagsOrProof: {
      type: "array",
      items: { type: "string" },
    },
    recommendedAction: { type: "string" },
    linksSeen: {
      type: "array",
      items: { type: "string" },
      description: "Every web address visible in the message, image or PDF, copied exactly.",
    },
    calendarEvent: {
      type: "object",
      properties: {
        shouldAdd: { type: "boolean" },
        title: { type: ["string", "null"] },
        date: {
          type: ["string", "null"],
          description: "ISO date YYYY-MM-DD if a legitimate official deadline is present, else null.",
        },
        category: {
          type: "string",
          enum: ["scheme", "renewal", "compliance"],
        },
      },
      required: ["shouldAdd", "title", "date", "category"],
    },
  },
  required: [
    "verdict",
    "confidence",
    "plainEnglishExplanation",
    "redFlagsOrProof",
    "recommendedAction",
    "linksSeen",
    "calendarEvent",
  ],
};

export const POST = route(async (req) => {
  const form = await req.formData();
  const text = String(form.get("text") || "").trim();
  const file = form.get("file");
  if (!text && !file) throw new UserError("Paste a message or attach a circular first.");
  if (text.length > 8000) throw new UserError("That message is too long. Please keep it under 8,000 characters.");

  const input: InputPart[] = [
    { type: "text", text: text ? `Check this message:\n\n${maskPossibleIdNumbers(text)}` : "Check the attached circular." },
  ];
  if (file) input.push(await fileToPart(file, "The circular"));

  const { linksSeen, ...parsed } = await generateJson<DecodeReport & { linksSeen: string[] }>(
    "You check whether an Indian SMS, WhatsApp forward or circular looks official or like a scam. " +
      "Most government portals end in .gov.in or .nic.in; a few real ones do not, such as jansamarth.in and pmvidyalaxmi.co.in. " +
      "Signs of a scam: look-alike or shortened links, personal mobile numbers, threats of same-day blocking, and requests for payment, OTP or PIN. " +
      "You cannot confirm who sent a message, so use 'Official' only when nothing is suspicious and it points to an official portal; otherwise use 'Unverified'. " +
      "Explain it so parents and elders can follow. " +
      "Set calendarEvent.shouldAdd to true only for an 'Official' notice with a clear date that is today or later." +
      commonRules(parseLanguage(form.get("language"))),
    input,
    DECODE_SCHEMA
  );

  // Web addresses are checked in code, not by the model.
  const linkChecks = checkLinks([text, ...(linksSeen || [])].join(" \n "));
  const badLinks = linkChecks.filter((l) => l.status === "not_official");
  const report: DecodeReport = { ...maskDeep(parsed), linkChecks };
  if (report.verdict === "Official" && badLinks.length > 0) {
    report.verdict = "Unverified";
    report.confidence = "Medium";
    report.redFlagsOrProof = [`${badLinks.map((l) => l.host).join(", ")}: not a government address`, ...report.redFlagsOrProof];
  }
  const { date } = report.calendarEvent;
  if (report.verdict !== "Official" || !isISODate(date) || date < todayInIndia()) report.calendarEvent.shouldAdd = false;
  return report;
});
