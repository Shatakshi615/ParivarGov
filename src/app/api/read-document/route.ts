import { commonRules, fileToPart, generateJson, maskDeep, maskIdField, parseLanguage, route } from "@/lib/gemini";
import { isISODate } from "@/lib/dates";
import type { ReadDocumentResult } from "@/types/parivargov";

export const runtime = "nodejs";
export const maxDuration = 60;

const nullable = (description: string) => ({ type: ["string", "null"], description });

const READ_SCHEMA = {
  type: "object",
  properties: {
    readable: { type: "boolean", description: "False if this is not a document or it is too blurred to read." },
    type: {
      type: "string",
      description:
        "Use one of these when it fits: Aadhaar Card, PAN Card, Ration Card / Family ID, Previous Year Marksheet, Income Certificate, Bonafide Student Certificate, Bank Passbook, Latest Electricity Bill, SCSS Passbook, Passport, Driving Licence, Voter ID. Otherwise a short English name.",
    },
    name: nullable("Holder's full name, exactly as printed in English letters."),
    dob: nullable("Date of birth as YYYY-MM-DD. Null if absent or only a year is shown."),
    expiryDate: nullable("Expiry, valid-until or maturity date as YYYY-MM-DD, or null."),
    maskedId: nullable("ID number with all but the last 4 characters replaced by X."),
    issuedBy: nullable("Issuing authority."),
    note: nullable("One short sentence on anything the family should notice, or null."),
  },
  required: ["readable", "type", "name", "dob", "expiryDate", "maskedId", "issuedBy", "note"],
};

export const POST = route(async (req) => {
  const form = await req.formData();
  const part = await fileToPart(form.get("file"), "The document");
  const doc = await generateJson<ReadDocumentResult>(
    "You read one Indian identity, education or finance document. Copy only what is printed. Never guess or correct a spelling. " +
      "Never output a full ID or account number." +
      commonRules(parseLanguage(form.get("language"))),
    [{ type: "text", text: "Read this document." }, part],
    READ_SCHEMA
  );
  return {
    ...maskDeep({ ...doc, maskedId: null }),
    maskedId: maskIdField(doc.maskedId),
    dob: isISODate(doc.dob) ? doc.dob : null,
    expiryDate: isISODate(doc.expiryDate) ? doc.expiryDate : null,
  } satisfies ReadDocumentResult;
});
