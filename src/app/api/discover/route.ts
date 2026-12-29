import { commonRules, generateJson, generateWithSearch, parseLanguage, route, UserError } from "@/lib/gemini";
import { isISODate, todayInIndia } from "@/lib/dates";
import { isOfficialUrl } from "@/lib/link-check";
import type { AgentReport, DiscoverResponse } from "@/types/parivargov";

export const runtime = "nodejs";
export const maxDuration = 120;

const RESULT_SCHEMA = {
  type: "object",
  properties: {
    summary: { type: "string", description: "One or two sentences for the family." },
    schemes: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          whyItFits: { type: "string" },
          benefit: { type: "string" },
          officialUrl: { type: "string", description: "Full https address of the government page." },
          deadline: { type: ["string", "null"], description: "YYYY-MM-DD only if a report states it, else null." },
          documents: { type: "array", items: { type: "string" } },
        },
        required: ["name", "whyItFits", "benefit", "officialUrl", "deadline", "documents"],
      },
    },
    deadlines: {
      type: "array",
      items: {
        type: "object",
        properties: {
          schemeName: { type: "string" },
          date: { type: ["string", "null"], description: "YYYY-MM-DD only if a report states it, else null." },
          note: { type: "string" },
          officialUrl: { type: "string" },
        },
        required: ["schemeName", "date", "note", "officialUrl"],
      },
    },
  },
  required: ["summary", "schemes", "deadlines"],
};

interface DiscoverRequest {
  language?: string;
  /** No name or ID number is accepted: only what eligibility needs. */
  person?: { age?: number | null; role?: string; gender?: string; state?: string; income?: number | null; rationCard?: string };
  knownSchemes?: string[];
  savedDocuments?: string[];
}

const clean = (v: unknown, max = 60) => String(v ?? "").replace(/\s+/g, " ").slice(0, max);

export const POST = route(async (req) => {
  const body = (await req.json().catch(() => ({}))) as DiscoverRequest;
  if (!body.person) throw new UserError("Pick a family member first.");
  const p = body.person;
  const profile = [
    `Age: ${typeof p.age === "number" ? p.age : "not given"}`,
    `Role: ${clean(p.role) || "not given"}`,
    `Gender: ${clean(p.gender) || "not given"}`,
    `State: ${clean(p.state) || "not given"}`,
    `Yearly family income: ${typeof p.income === "number" ? `INR ${p.income}` : "not given"}`,
    `Ration card: ${clean(p.rationCard) || "not given"}`,
  ].join("\n");
  const known = (body.knownSchemes || []).slice(0, 12).map((s) => clean(s, 100));
  const docs = (body.savedDocuments || []).slice(0, 30).map((s) => clean(s, 60));
  const rules = commonRules("en");

  // Two subagents search at the same time. If one fails, the other's work is still used.
  const [schemes, deadlines] = await Promise.allSettled([
    generateWithSearch(
      "You are the Schemes agent. Search Indian government websites (.gov.in, .nic.in, myscheme.gov.in) for central and state schemes this person may qualify for now. " +
        "Report up to 5 with name, benefit, the eligibility rule that fits, documents needed, last date if one is published, and the official web address. Skip anything you cannot confirm from an official page." + rules,
      `${profile}\nAlready known, look for others: ${known.join("; ") || "none"}`
    ),
    known.length
      ? generateWithSearch(
          "You are the Deadlines agent. For each scheme, search official notices for the current application or renewal last date. " +
            "Report the date, the notice it comes from and the official web address. If no date is published, say so. Never estimate a date." + rules,
          known.slice(0, 6).join("\n")
        )
      : Promise.resolve({ text: "No saved schemes to check.", sources: [] }),
  ]);

  const agents: AgentReport[] = [
    schemes.status === "fulfilled"
      ? { agent: "Schemes", status: "done", note: `Searched the web and used ${schemes.value.sources.length} sources` }
      : { agent: "Schemes", status: "failed", note: "Could not search right now" },
    deadlines.status === "fulfilled"
      ? { agent: "Deadlines", status: "done", note: known.length ? `Looked up ${Math.min(known.length, 6)} schemes` : "Nothing to look up" }
      : { agent: "Deadlines", status: "failed", note: "Could not search right now" },
    { agent: "Documents", status: "done", note: `Used ${docs.length} saved document${docs.length === 1 ? "" : "s"}` },
  ];
  if (schemes.status === "rejected" && deadlines.status === "rejected") throw schemes.reason;

  const merged = await generateJson<Pick<DiscoverResponse, "summary" | "schemes" | "deadlines">>(
    "You are the Orchestrator. Turn the agents' reports into one clear result. Use only facts in the reports. " +
      "Remove duplicates, anything the person does not qualify for, and anything without an official web address. " +
      "Keep scheme names in English." + commonRules(parseLanguage(body.language)),
    [
      `PERSON\n${profile}`,
      `SAVED DOCUMENTS\n${docs.join(", ") || "none"}`,
      `SCHEMES AGENT\n${schemes.status === "fulfilled" ? schemes.value.text : "failed"}`,
      `DEADLINES AGENT\n${deadlines.status === "fulfilled" ? deadlines.value.text : "failed"}`,
    ].join("\n\n"),
    RESULT_SCHEMA
  );

  // Final check in code: only government addresses and real, upcoming dates get through.
  const today = todayInIndia();
  const goodDate = (d: string | null) => (isISODate(d) && d >= today ? d : null);
  const kept = merged.schemes.filter((s) => isOfficialUrl(s.officialUrl));
  const keptDeadlines = merged.deadlines.filter((d) => isOfficialUrl(d.officialUrl));
  const droppedUnofficial = merged.schemes.length - kept.length + merged.deadlines.length - keptDeadlines.length;
  agents.push({
    agent: "Orchestrator",
    status: "done",
    note: droppedUnofficial ? `Removed ${droppedUnofficial} without a government link` : "Checked every link",
  });
  const sources = [schemes, deadlines].flatMap((r) => (r.status === "fulfilled" ? r.value.sources : []));
  return {
    summary: merged.summary,
    schemes: kept.map((s) => ({ ...s, deadline: goodDate(s.deadline) })),
    deadlines: keptDeadlines.map((d) => ({ ...d, date: goodDate(d.date) })),
    agents,
    sources: [...new Map(sources.map((s) => [s.title, s])).values()].slice(0, 8),
    droppedUnofficial,
  } satisfies DiscoverResponse;
});
