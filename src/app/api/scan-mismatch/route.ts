import {
  commonRules,
  fileToPart,
  generateJson,
  maskDeep,
  maskIdField,
  maskPossibleIdNumbers,
  parseLanguage,
  route,
} from "@/lib/gemini";
import { namesMatch } from "@/lib/doc-compare";
import type { MismatchReport } from "@/types/parivargov";

export const runtime = "nodejs";
export const maxDuration = 60;

const DOC_TYPE = {
  type: "string",
  description:
    "Always in English. Use one of these when it fits: Aadhaar Card, PAN Card, Ration Card / Family ID, Previous Year Marksheet, Income Certificate, Bonafide Student Certificate, Bank Passbook, Latest Electricity Bill, SCSS Passbook, Passport, Driving Licence, Voter ID.",
};

const MISMATCH_SCHEMA = {
  type: "object",
  properties: {
    doc1: {
      type: "object",
      properties: {
        type: DOC_TYPE,
        name: { type: "string" },
        dob: { type: ["string", "null"] },
        expiryDate: { type: ["string", "null"] },
        maskedId: { type: ["string", "null"] },
      },
      required: ["type", "name", "dob", "expiryDate"],
    },
    doc2: {
      type: "object",
      properties: {
        type: DOC_TYPE,
        name: { type: "string" },
        dob: { type: ["string", "null"] },
        expiryDate: { type: ["string", "null"] },
        maskedId: { type: ["string", "null"] },
      },
      required: ["type", "name", "dob", "expiryDate"],
    },
    hasMismatch: { type: "boolean" },
    severity: { type: "string", enum: ["high", "medium", "none"] },
    mismatches: {
      type: "array",
      items: {
        type: "object",
        properties: {
          field: { type: "string", enum: ["Name", "DOB", "Expiry"] },
          doc1Value: { type: "string" },
          doc2Value: { type: "string" },
          risk: { type: "string" },
          howToFix: { type: "string" },
        },
        required: ["field", "doc1Value", "doc2Value", "risk", "howToFix"],
      },
    },
    summary: { type: "string" },
  },
  required: ["doc1", "doc2", "hasMismatch", "severity", "mismatches", "summary"],
};

export const POST = route(async (req) => {
  const form = await req.formData();
  const [part1, part2] = await Promise.all([
    fileToPart(form.get("doc1"), "Document 1"),
    fileToPart(form.get("doc2"), "Document 2"),
  ]);
  const hint = (key: string, fallback: string) => String(form.get(key) || fallback).slice(0, 80);

  const parsed = await generateJson<MismatchReport>(
    "You compare two Indian documents that belong to the same person. " +
      "For each, extract the document type, full name (EXACT spelling as printed), date of birth and expiry date (YYYY-MM-DD, or null if not printed). " +
      "Compare names letter by letter and compare birth dates. " +
      "Report an Expiry problem only when a document has expired or expires within 90 days. " +
      "Never output a full Aadhaar, PAN, passport or bank number: mask it like 'XXXX-XXXX-1234'. " +
      "For every difference, explain what could go wrong and the steps to fix it before applying. Do not invent fees or processing times." +
      commonRules(parseLanguage(form.get("language"))),
    [
      { type: "text", text: `Document 1 (hint: ${hint("doc1Hint", "Document 1")}) comes first, then Document 2 (hint: ${hint("doc2Hint", "Document 2")}).` },
      part1,
      part2,
    ],
    MISMATCH_SCHEMA
  );

  // The spelling comparison is re-done in code, so the verdict never rests on the model alone.
  const { doc1, doc2 } = parsed;
  const differs = {
    Name: !!doc1.name && !!doc2.name && !namesMatch(doc1.name, doc2.name),
    DOB: !!doc1.dob && !!doc2.dob && doc1.dob !== doc2.dob,
  };
  let mismatches = parsed.mismatches.filter((m) => m.field === "Expiry" || differs[m.field]);
  for (const field of ["Name", "DOB"] as const) {
    if (differs[field] && !mismatches.some((m) => m.field === field)) {
      mismatches = [
        ...mismatches,
        {
          field,
          doc1Value: (field === "Name" ? doc1.name : doc1.dob) || "",
          doc2Value: (field === "Name" ? doc2.name : doc2.dob) || "",
          risk: "An application can be rejected when these details are not the same.",
          howToFix: "Get one of the documents corrected so both show the same details before you apply.",
        },
      ];
    }
  }
  const mask = (doc: MismatchReport["doc1"]) => ({ ...maskDeep({ ...doc, maskedId: null }), maskedId: maskIdField(doc.maskedId) });
  const changed = mismatches.length !== parsed.mismatches.length;
  return {
    ...parsed,
    doc1: mask(doc1),
    doc2: mask(doc2),
    mismatches: maskDeep(mismatches),
    hasMismatch: mismatches.length > 0,
    severity: differs.Name || differs.DOB ? "high" : mismatches.length ? "medium" : "none",
    summary: changed
      ? mismatches.length
        ? `${mismatches.length} difference(s) found between these documents.`
        : "The name and birth date match on both documents."
      : maskPossibleIdNumbers(parsed.summary || ""),
  } satisfies MismatchReport;
});
