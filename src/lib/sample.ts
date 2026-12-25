import { today, type Application, type Stage } from "./apps";

const ago = (n: number) => new Date(Date.parse(today()) - n * 86_400_000).toISOString().slice(0, 10);
const make = (company: string, role: string, stage: Stage, age: number, extra: Partial<Application> = {}): Application => ({
  id: crypto.randomUUID(), company, role, stage, applied: stage === "Wishlist" ? "" : ago(age), deadline: "", updated: ago(age), link: "", notes: "", interviewed: false, ...extra,
});

// Invented companies
export const sample = () => [
  make("Northwind Security", "SOC Analyst Intern", "Wishlist", 1, { deadline: ago(-2) }),
  make("Maple Cloud", "Cloud Support Co-op", "Applied", 20),
  make("Harbourfront Bank", "Cyber Risk Intern", "Assessment", 6),
  make("Lakeshore Health", "IT Security Co-op", "Interview", 3, { interviewed: true, notes: "Prepare two incident stories." }),
  make("Pixel Forge", "Software Developer Intern", "Rejected", 12),
  make("Borealis Labs", "Security Engineering Intern", "Applied", 4),
];
