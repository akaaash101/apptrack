import { safeLink, STAGES, type Application, type Stage } from "./apps";

const FIELDS = ["company", "role", "stage", "applied", "deadline", "updated", "link", "notes", "interviewed"] as const;
const date = (v: unknown) => (typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v) ? v : "");
const text = (v: unknown) => (typeof v === "string" ? v.slice(0, 2000) : "");

/** Turns anything from a file or from storage into a clean application, or null */
export function clean(value: unknown): Application | null {
  const v = (value ?? {}) as Record<string, unknown>;
  if (!text(v.company).trim()) return null;
  return {
    id: text(v.id) || crypto.randomUUID(),
    company: text(v.company).trim(),
    role: text(v.role).trim(),
    stage: STAGES.includes(v.stage as Stage) ? (v.stage as Stage) : "Wishlist",
    applied: date(v.applied),
    deadline: date(v.deadline),
    updated: date(v.updated),
    link: safeLink(text(v.link)),
    notes: text(v.notes),
    interviewed: v.interviewed === true || v.interviewed === "true",
  };
}

export function toCsv(apps: Application[]): string {
  // A leading quote stops spreadsheets from treating a cell as a formula
  const cell = (s: string) => `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
  return [FIELDS.join(","), ...apps.map((a) => FIELDS.map((f) => cell(String(a[f]))).join(","))].join("\r\n");
}

export function parseCsv(input: string): string[][] {
  const rows: string[][] = [[]];
  let value = "";
  let quoted = false;
  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    if (quoted) {
      if (c === '"' && input[i + 1] === '"') { value += '"'; i++; }
      else if (c === '"') quoted = false;
      else value += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { rows.at(-1)!.push(value); value = ""; }
    else if (c === "\n") { rows.at(-1)!.push(value); value = ""; rows.push([]); }
    else if (c !== "\r") value += c;
  }
  rows.at(-1)!.push(value);
  return rows.filter((r) => r.some((x) => x !== ""));
}

export function importFile(content: string): Application[] {
  if (content.trimStart().startsWith("[")) {
    return (JSON.parse(content) as unknown[]).map(clean).filter((a) => a !== null);
  }
  const [head, ...rows] = parseCsv(content);
  const names = (head ?? []).map((h) => h.trim().toLowerCase());
  if (!names.includes("company")) throw new Error("The CSV needs a column named company.");
  return rows.map((r) => clean(Object.fromEntries(names.map((n, i) => [n, (r[i] ?? "").replace(/^'(?=[=+\-@])/, "")])))).filter((a) => a !== null);
}
