// Validates every entry (or the files passed as arguments) against the schema and the quality gates.
import { readFileSync, readdirSync } from "node:fs";
import { basename } from "node:path";
import { z } from "zod";
import { audiences, idea, opportunity, signal } from "../lib/schema.ts";
import { gates, ideaProblems, problems } from "../lib/gates.ts";

const dir = "content/opportunities";
const ideaDir = "content/ideas";
const args = process.argv.slice(2);
const files = args.length ? args : readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => `${dir}/${f}`);
const ideas = args.length ? args.filter((f) => f.includes(ideaDir)) : readdirSync(ideaDir).filter((f) => f.endsWith(".json")).map((f) => `${ideaDir}/${f}`);
let bad = 0;
for (const f of files) {
  if (ideas.includes(f)) continue;
  let issues: string[];
  let summary = "";
  try {
    const r = opportunity.safeParse(JSON.parse(readFileSync(f, "utf8")));
    if (!r.success) issues = r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
    else {
      issues = problems(r.data);
      if (r.data.slug !== basename(f, ".json")) issues.push("slug does not match filename");
      summary = `${r.data.status}  ` + gates(r.data).map((g) => g.id + (g.pass ? "+" : "-")).join(" ") + `  ${r.data.sources.length} sources`;
    }
  } catch (e) { issues = [String(e)]; }
  console.log(`${issues.length ? "FAIL" : "ok  "} ${f}  ${summary}`);
  issues.forEach((i) => console.log("       - " + i));
  if (issues.length) bad++;
}
for (const f of ideas) {
  let issues: string[];
  try {
    const r = idea.safeParse(JSON.parse(readFileSync(f, "utf8")));
    issues = r.success ? ideaProblems(r.data) : r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
    if (r.success && r.data.slug !== basename(f, ".json")) issues.push("slug does not match filename");
  } catch (e) { issues = [String(e)]; }
  console.log(`${issues.length ? "FAIL" : "ok  "} ${f}`);
  issues.forEach((i) => console.log("       - " + i));
  if (issues.length) bad++;
}
if (!args.length) {
  const r = z.array(signal).safeParse(JSON.parse(readFileSync("content/signals.json", "utf8")));
  console.log(r.success ? `ok   signals (${r.data.length})` : "FAIL signals\n" + z.prettifyError(r.error));
  if (!r.success) bad++;
}
if (!args.length) {
  const r = audiences.safeParse(JSON.parse(readFileSync("content/audiences.json", "utf8")));
  const slugs = files.map((f) => basename(f, ".json"));
  const issues = r.success
    ? [...slugs.filter((s) => !r.data[s]).map((s) => `${s} has no audience`), ...Object.keys(r.data).filter((s) => !slugs.includes(s)).map((s) => `${s} is not an entry`)]
    : [z.prettifyError(r.error)];
  console.log(issues.length ? "FAIL audiences\n       - " + issues.join("\n       - ") : `ok   audiences (${slugs.length})`);
  if (issues.length) bad++;
}
process.exit(bad ? 1 : 0);
