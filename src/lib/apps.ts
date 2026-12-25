export const STAGES = ["Wishlist", "Applied", "Assessment", "Interview", "Offer", "Rejected"] as const;
export type Stage = (typeof STAGES)[number];

export type Application = {
  id: string;
  company: string;
  role: string;
  stage: Stage;
  applied: string; // YYYY-MM-DD or ""
  deadline: string;
  updated: string;
  link: string;
  notes: string;
  interviewed: boolean; // stays true after a later rejection
};

const DAY = 86_400_000;
export const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY);

export type Reminder = { app: Application; text: string; urgent: boolean };

export function reminders(apps: Application[], now: string): Reminder[] {
  const out: (Reminder & { order: number })[] = [];
  for (const app of apps) {
    if (app.stage === "Wishlist" && app.deadline) {
      const left = daysBetween(now, app.deadline);
      if (left < 0) out.push({ app, urgent: true, order: left, text: "Deadline has passed" });
      else if (left <= 7) out.push({ app, urgent: left <= 2, order: left, text: left === 0 ? "Due today" : `Due in ${left} day${left === 1 ? "" : "s"}` });
    }
    if ((app.stage === "Applied" || app.stage === "Assessment") && app.updated) {
      const quiet = daysBetween(app.updated, now);
      if (quiet >= 14) out.push({ app, urgent: false, order: 100, text: `No news for ${quiet} days. Follow up.` });
    }
  }
  return out.sort((a, b) => a.order - b.order);
}

export function stats(apps: Application[]) {
  const sent = apps.filter((a) => a.stage !== "Wishlist");
  const interviews = sent.filter((a) => a.interviewed || a.stage === "Interview" || a.stage === "Offer").length;
  const offers = sent.filter((a) => a.stage === "Offer").length;
  const heard = sent.filter((a) => a.stage !== "Applied").length;
  const pct = (n: number) => (sent.length ? Math.round((n / sent.length) * 100) : 0);
  return { sent: sent.length, interviews, offers, responseRate: pct(heard), interviewRate: pct(interviews) };
}

/** Only web links are kept, so a stored "javascript:" address can never run */
export const safeLink = (url: string) => (/^https?:\/\//i.test(url.trim()) ? url.trim() : "");
