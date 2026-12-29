import type { Idea, Opportunity } from "./schema.ts";

export type Gate = { id: string; name: string; pass: boolean; detail: string };

const CITE = /\[(s\d+)\]/g;
const cites = (v: unknown) => [...JSON.stringify(v).matchAll(CITE)].map((m) => m[1]);
export const host = (url: string) => new URL(url).hostname.replace(/^www\./, "");

/** Gates are computed from the evidence, never declared by whoever wrote the entry. */
export function gates(o: Opportunity): Gate[] {
  const evidence = o.sources.filter((s) => s.problemEvidence && s.kind !== "vendor");
  const publishers = new Set(evidence.map((s) => host(s.url)));
  const citedRivals = o.competitors.filter((c) => cites(c).length > 0);
  const citedFailures = o.failures.filter((f) => cites(f).length > 0);
  const g = (id: string, name: string, pass: boolean, detail: string): Gate => ({ id, name, pass, detail });
  return [
    g("A", "Problem evidence", evidence.length >= 1,
      `${evidence.length} non-vendor source${evidence.length === 1 ? "" : "s"} showing the problem`),
    g("B", "Independent corroboration", publishers.size >= 3,
      `${publishers.size} unrelated publisher${publishers.size === 1 ? "" : "s"} (needs 3)`),
    g("C", "Existing solutions", citedRivals.length >= 3,
      `${citedRivals.length} alternatives examined with sources (needs 3)`),
    g("D", "Commercial reasoning", cites(o.commercial).length >= 1,
      "Payer, reason and price argued from cited evidence"),
    g("E", "Technical feasibility", cites(o.inflection).length >= 1 && o.validation.buildable.confidence !== "low",
      `Buildable today: ${o.validation.buildable.confidence} confidence`),
    g("F", "Risk analysis", o.risks.length >= 3 && o.killCriteria.length >= 2 && citedFailures.length >= 1,
      `${o.risks.length} risks, ${o.killCriteria.length} kill criteria, ${citedFailures.length} precedents`),
    g("G", "Original insight", cites(o.insight).length >= 2,
      "Insight tied to at least two pieces of evidence"),
  ];
}

/** Everything that would make an entry dishonest. Empty means publishable. */
export function problems(o: Opportunity): string[] {
  const out: string[] = [];
  const ids = o.sources.map((s) => s.id);
  if (new Set(ids).size !== ids.length) out.push("duplicate source ids");
  const { sources: _s, ...body } = o;
  void _s;
  const used = new Set(cites(body));
  for (const c of used) if (!ids.includes(c)) out.push(`cites ${c}, which does not exist`);
  for (const id of ids) if (!used.has(id)) out.push(`${id} is listed but never cited`);
  const failed = gates(o).filter((x) => !x.pass).map((x) => x.id);
  if ((o.status === "deeply-researched" || o.status === "validated") && failed.length)
    out.push(`status "${o.status}" but fails gate ${failed.join(", ")}`);
  if (o.status === "corroborated" && failed.some((f) => f === "A" || f === "B"))
    out.push(`status "corroborated" but fails gate A or B`);
  if (o.status === "validated" && o.purchasingEvidence.length === 0)
    out.push(`status "validated" without purchasing evidence`);
  if (o.reviewBy <= o.researchedOn) out.push("reviewBy must be after researchedOn");
  return out;
}

/** The same honesty rules for technology ideas, plus: what changed, the rivals and the angle must each rest on a source. */
export function ideaProblems(o: Idea): string[] {
  const out: string[] = [];
  const ids = o.sources.map((s) => s.id);
  if (new Set(ids).size !== ids.length) out.push("duplicate source ids");
  const { sources: _s, ...body } = o;
  void _s;
  const used = new Set(cites(body));
  for (const c of used) if (!ids.includes(c)) out.push(`cites ${c}, which does not exist`);
  for (const id of ids) if (!used.has(id)) out.push(`${id} is listed but never cited`);
  for (const k of ["whatChanged", "alreadyThere"] as const) if (!cites(o[k]).length) out.push(`${k} has no citation`);
  if (!cites([o.angle, o.crowded, o.hardPart]).length) out.push("the angle rests on no evidence");
  const open = o.sources.filter((s) => s.kind !== "vendor");
  if (open.length < 3) out.push(`only ${open.length} non-vendor sources (needs 3)`);
  if (new Set(o.sources.map((s) => host(s.url))).size < 3) out.push("needs sources from at least 3 sites");
  if (o.horizon === "now" && o.difficulty === "years") out.push('horizon "now" cannot take years');
  if (o.reviewBy <= o.researchedOn) out.push("reviewBy must be after researchedOn");
  return out;
}

export const isStale = (o: { reviewBy: string }, today = new Date().toISOString().slice(0, 10)) => today >= o.reviewBy;
