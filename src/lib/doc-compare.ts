import type { FamilyMember, MismatchFieldItem, ReadDocumentResult } from "@/types/parivargov";

/** Case, dots and extra spaces are not real differences. */
export function normalizeName(name: string): string {
  return name
    .normalize("NFC")
    .toLowerCase()
    .replace(/[.,'’]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function namesMatch(a: string, b: string): boolean {
  return normalizeName(a) === normalizeName(b);
}

export interface DocComparison {
  against: string;
  field: MismatchFieldItem["field"];
  savedValue: string;
  newValue: string;
}

/** Checks a newly read document against everything already saved for that person. */
export function compareWithSaved(
  doc: ReadDocumentResult,
  member: FamilyMember
): { comparedWith: string[]; differences: DocComparison[] } {
  const differences: DocComparison[] = [];
  const comparedWith: string[] = [];
  for (const saved of member.documents) {
    if (saved.selfDeclared || saved.docType === doc.type) continue;
    let compared = false;
    if (doc.name && saved.nameOnDoc) {
      compared = true;
      if (!namesMatch(doc.name, saved.nameOnDoc)) {
        differences.push({ against: saved.docType, field: "Name", savedValue: saved.nameOnDoc, newValue: doc.name });
      }
    }
    if (doc.dob && saved.dobOnDoc) {
      compared = true;
      if (doc.dob !== saved.dobOnDoc) {
        differences.push({ against: saved.docType, field: "DOB", savedValue: saved.dobOnDoc, newValue: doc.dob });
      }
    }
    if (compared) comparedWith.push(saved.docType);
  }
  return { comparedWith, differences };
}

/** Marks which characters differ, lined up so one extra letter does not flag the rest of the name. */
export function diffChars(a: string, b: string): { a: boolean[]; b: boolean[] } {
  const A = [...a];
  const B = [...b];
  const eq = (i: number, j: number) => A[i].toLowerCase() === B[j].toLowerCase();
  const L = Array.from({ length: A.length + 1 }, () => new Array<number>(B.length + 1).fill(0));
  for (let i = A.length - 1; i >= 0; i--)
    for (let j = B.length - 1; j >= 0; j--)
      L[i][j] = eq(i, j) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const da = A.map(() => true);
  const db = B.map(() => true);
  let i = 0;
  let j = 0;
  while (i < A.length && j < B.length) {
    if (eq(i, j)) {
      da[i++] = false;
      db[j++] = false;
    } else if (L[i + 1][j] >= L[i][j + 1]) i++;
    else j++;
  }
  return { a: da, b: db };
}
