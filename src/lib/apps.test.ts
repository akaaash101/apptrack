import { describe, expect, it } from "vitest";
import { reminders, safeLink, stats, type Application } from "./apps";
import { clean, importFile, toCsv } from "./storage";

const app = (over: Partial<Application>): Application => ({ ...clean({ company: "A" })!, ...over });

describe("reminders", () => {
  it("warns about close deadlines, soonest first, then quiet applications", () => {
    const list = reminders([
      app({ stage: "Applied", updated: "2026-01-01" }),
      app({ deadline: "2026-02-05" }),
      app({ deadline: "2026-02-02" }),
      app({ deadline: "2026-04-01" }),
    ], "2026-02-01");
    expect(list.map((r) => r.text)).toEqual(["Due in 1 day", "Due in 4 days", "No news for 31 days. Follow up."]);
  });
});

describe("stats", () => {
  it("ignores the wishlist and remembers interviews after a rejection", () => {
    expect(stats([app({}), app({ stage: "Applied" }), app({ stage: "Rejected", interviewed: true })]))
      .toEqual({ sent: 2, interviews: 1, offers: 0, responseRate: 50, interviewRate: 50 });
  });
});

describe("import and export", () => {
  it("survives a CSV round trip with commas, quotes, new lines and formulas", () => {
    const original = app({ company: '=Acme, "Inc"', notes: "line one\nline two", stage: "Offer" });
    const [copy] = importFile(toCsv([original]));
    expect(copy).toMatchObject({ company: original.company, notes: original.notes, stage: "Offer" });
    expect(toCsv([original])).toContain(`"'=Acme`);
  });
  it("cleans bad data", () => {
    expect(safeLink("javascript:alert(1)")).toBe("");
    expect(importFile('[{"company":"B","stage":"Nope","deadline":"soon"},{"role":"x"}]')).toHaveLength(1);
    expect(() => importFile("name\nx")).toThrow("company");
  });
});
