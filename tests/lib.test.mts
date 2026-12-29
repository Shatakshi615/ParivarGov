import test from "node:test";
import assert from "node:assert/strict";
import { checkLinks, isOfficialUrl } from "../src/lib/link-check.ts";
import { compareWithSaved, diffChars, namesMatch } from "../src/lib/doc-compare.ts";
import { addDays, daysUntil, isISODate } from "../src/lib/dates.ts";

const status = (text: string) => Object.fromEntries(checkLinks(text).map((l) => [l.host, l.status]));

test("look-alike web addresses are never official", () => {
  assert.deepEqual(status("Pay at http://incometax-pan-verify.xyz/pay-now"), { "incometax-pan-verify.xyz": "not_official" });
  assert.deepEqual(status("https://scholarships.gov.in.claim.top/x"), { "scholarships.gov.in.claim.top": "not_official" });
  assert.deepEqual(status("visit fakegov.in"), { "fakegov.in": "not_official" });
  assert.equal(isOfficialUrl("https://incometax.gov.in@evil.com/"), false);
  assert.equal(isOfficialUrl("javascript:alert(1)//gov.in"), false);
});

test("real portals are recognised", () => {
  assert.deepEqual(status("Go to scholarships.gov.in. Or https://www.jansamarth.in/home"), {
    "www.jansamarth.in": "official",
    "scholarships.gov.in": "official",
  });
  assert.equal(isOfficialUrl("https://pmsuryaghar.gov.in/"), true);
});

test("one extra letter does not mark the rest of the name", () => {
  const { a, b } = diffChars("Anjali Sharma", "Anjalee Sharma");
  assert.equal(a.filter(Boolean).length, 1);
  assert.equal(b.filter(Boolean).length, 2);
});

test("names ignore case, dots and spacing only", () => {
  assert.ok(namesMatch("RAJESH  K. SHARMA", "Rajesh K Sharma"));
  assert.ok(!namesMatch("Anjali", "Anjalee"));
});

test("a new document is checked against the saved ones", () => {
  const doc = { readable: true, type: "Previous Year Marksheet", name: "Anjalee Sharma", dob: "2007-04-14", expiryDate: null, maskedId: null, issuedBy: null, note: null };
  const saved = { docType: "Aadhaar Card", label: "", maskedNumber: "", verifiedViaDigiLocker: false, nameOnDoc: "Anjali Sharma", dobOnDoc: "2007-04-14" };
  const member = { id: "1", name: "Anjali Sharma", relation: "Self", age: 19, occupationOrRole: "student", missingFields: [], documents: [saved] };
  const r = compareWithSaved(doc, member);
  assert.deepEqual(r.comparedWith, ["Aadhaar Card"]);
  assert.deepEqual(r.differences.map((d) => d.field), ["Name"]);
});

test("dates", () => {
  assert.equal(daysUntil("2027-01-15", "2026-12-29"), 17);
  assert.equal(addDays("2026-12-29", 14), "2027-01-12");
  assert.ok(!isISODate("2027-02-30"));
});
