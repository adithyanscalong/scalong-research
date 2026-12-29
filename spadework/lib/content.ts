import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { audiences, FIELDS, idea, opportunity, pattern, signal, techNotes, type Idea, type Opportunity, type Pattern, type Signal, type Source, type Status } from "./schema.ts";
import { ideaProblems, problems } from "./gates.ts";

const root = join(process.cwd(), "content");
const json = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8"));

export type Check = { state: "confirmed" | "partial" | "mismatch" | "unreachable"; missing: string[]; http: number; checkedOn: string };
const checks: Record<string, Check> = existsSync(join(root, "verification.json")) ? json("verification.json") : {};
export const checkOf = (url: string): Check | undefined => checks[url];

const rank: Record<Status, number> = { validated: 0, "deeply-researched": 1, corroborated: 2, investigating: 3, discovered: 4 };
const conf = { high: 0, medium: 1, low: 2 };

/** A dishonest or malformed entry stops the build instead of reaching a reader. */
export const opportunities: Opportunity[] = readdirSync(join(root, "opportunities"))
  .filter((f) => f.endsWith(".json"))
  .map((f) => {
    const o = opportunity.parse(json(`opportunities/${f}`));
    const bad = problems(o);
    if (bad.length) throw new Error(`${f}: ${bad.join("; ")}`);
    return o;
  })
  .sort((a, b) => rank[a.status] - rank[b.status] || conf[a.confidence.level] - conf[b.confidence.level] || a.title.localeCompare(b.title));

const tags = audiences.parse(json("audiences.json"));
export const audienceOf = (slug: string) => {
  const t = tags[slug];
  if (!t) throw new Error(`audiences.json: nothing for "${slug}"`);
  return t;
};

const order = { now: 0, soon: 1, later: 2 };
export const ideas: Idea[] = readdirSync(join(root, "ideas")).filter((f) => f.endsWith(".json")).map((f) => {
  const o = idea.parse(json(`ideas/${f}`));
  const bad = ideaProblems(o);
  if (bad.length) throw new Error(`${f}: ${bad.join("; ")}`);
  return o;
}).sort((a, b) => FIELDS.indexOf(a.field) - FIELDS.indexOf(b.field) || order[a.horizon] - order[b.horizon]);

const ideaBySlug = (slug: string) => {
  const o = ideas.find((x) => x.slug === slug);
  if (!o) throw new Error(`tech.json: no idea called "${slug}"`);
  return o;
};
const notes = techNotes.parse(json("tech.json"));
export const picks = notes.picks.map((p) => ({ ...p, idea: ideaBySlug(p.slug) }));
export const threads = notes.threads.map((t) => ({ ...t, ideas: t.ideas.map(ideaBySlug) }));
export const KIND_LABEL: Record<Idea["kind"], string> = { project: "Project", product: "Possible product", bet: "Long bet" };
export const EFFORT_LABEL: Record<Idea["difficulty"], string> = { weekend: "A weekend", weeks: "Weeks", months: "Months", years: "Years" };

export const signals: Signal[] = z.array(signal).parse(json("signals.json"));

export const patterns: (Omit<Pattern, "entries"> & { entries: Opportunity[] })[] = z.array(pattern).parse(json("patterns.json")).map((p) => ({
  ...p,
  entries: p.entries.map((slug) => {
    const o = opportunities.find((x) => x.slug === slug);
    if (!o) throw new Error(`patterns.json: no entry called "${slug}"`);
    return o;
  }),
}));

export const STATUS_LABEL: Record<Status, string> = {
  discovered: "Discovered",
  investigating: "Investigating",
  corroborated: "Corroborated",
  "deeply-researched": "Deeply researched",
  validated: "Validated",
};

/** Shallow to deep: the further down, the closer to the origin of the fact. */
export const KINDS: { id: Source["kind"]; label: string; note: string }[] = [
  { id: "vendor", label: "Vendor", note: "Sells into the problem it describes. Never counts as proof that the problem exists." },
  { id: "press", label: "Press", note: "Reporting by someone without a product to sell." },
  { id: "analysis", label: "Analysis", note: "Law firms, think tanks, trade bodies, researchers outside journals." },
  { id: "academic", label: "Academic", note: "Papers and preprints." },
  { id: "practitioner", label: "Practitioner", note: "People who do the work, in their own words." },
  { id: "primary", label: "Primary", note: "Rule text, court record, dataset, or an organisation’s own page about itself." },
];
export const depthOf = (k: Source["kind"]) => KINDS.findIndex((x) => x.id === k);
export const byDepth = (s: Source[]) => [...s].sort((a, b) => depthOf(a.kind) - depthOf(b.kind));

export const fmtDate = (d: string | null) => {
  if (!d) return "Undated";
  const [y, m, day] = d.split("-");
  const mon = m && ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][+m - 1];
  return [day && +day, mon, y].filter(Boolean).join("\u00a0");
};
