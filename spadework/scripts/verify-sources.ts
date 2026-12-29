// Opens every cited URL and checks that its anchors (figures, names, rule numbers) are really on the page.
// Usage: node scripts/verify-sources.ts [file.json ...]   With no arguments, writes content/verification.json.
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { extractText, getDocumentProxy } from "unpdf";

type Job = { url: string; anchors: Set<string> };
export type Check = { state: "confirmed" | "partial" | "mismatch" | "unreachable"; missing: string[]; http: number; checkedOn: string };

const args = process.argv.slice(2);
const dir = "content/opportunities";
const files = args.length ? args : [dir, "content/ideas"].flatMap((d) => readdirSync(d).filter((f) => f.endsWith(".json")).map((f) => `${d}/${f}`));
const jobs = new Map<string, Job>();
const add = (s: { url: string; anchors: string[] }) => {
  const j = jobs.get(s.url) ?? { url: s.url, anchors: new Set<string>() };
  s.anchors.forEach((a) => j.anchors.add(a));
  jobs.set(s.url, j);
};
for (const f of files) JSON.parse(readFileSync(f, "utf8")).sources.forEach(add);
if (!args.length && existsSync("content/signals.json"))
  for (const s of JSON.parse(readFileSync("content/signals.json", "utf8"))) s.sources.forEach(add);

const named: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "-", mdash: "-", rsquo: "'", lsquo: "'", euro: "€", pound: "£", sect: "§" };
const norm = (s: string) => s
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
  .replace(/&([a-z]+);/gi, (m, n) => named[n.toLowerCase()] ?? m)
  .replace(/\\u([0-9a-f]{4})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
  .replace(/[\u2010-\u2015\u2212]/g, "-").replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"')
  .replace(/\s+/g, " ").toLowerCase();

const today = new Date().toISOString().slice(0, 10);
async function check({ url, anchors }: Job): Promise<Check> {
  let http = 0;
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(30_000), redirect: "follow",
      headers: { "user-agent": "Mozilla/5.0 (compatible; source-checker/1.0)", accept: "text/html,application/pdf,application/json,*/*", "accept-language": "en-US,en;q=0.9" },
    });
    http = res.status;
    if (!res.ok) return { state: "unreachable", missing: [], http, checkedOn: today };
    const buf = new Uint8Array(await res.arrayBuffer());
    const isPdf = String.fromCharCode(...buf.slice(0, 5)) === "%PDF-";
    const raw = isPdf
      ? (await extractText(await getDocumentProxy(buf), { mergePages: true })).text
      : new TextDecoder().decode(buf);
    // PDF text is not markup: a "<" there means "less than", so it must not be stripped.
    // Compare with tags removed, and again with tags as spaces, so inline markup cannot hide a figure.
    const noCode = raw.replace(/<style[\s\S]*?<\/style>/gi, " ");
    const hay = isPdf ? norm(raw) : norm(noCode.replace(/<[^>]+>/g, " ")) + " " + norm(noCode.replace(/<[^>]+>/g, ""));
    // A challenge page answers 200 but is not the source. Report it as unopened, never try to pass it.
    const visible = raw.replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    if (!isPdf && visible.length < 3_000 && /captcha|verify you are human|unusual traffic|just a moment\.\.\./.test(norm(visible)) && ![...anchors].some((a) => hay.includes(norm(a))))
      return { state: "unreachable", missing: [], http, checkedOn: today };
    const missing = [...anchors].filter((a) => !hay.includes(norm(a)));
    const state = missing.length === 0 ? "confirmed" : missing.length < anchors.size ? "partial" : "mismatch";
    return { state, missing, http, checkedOn: today };
  } catch { return { state: "unreachable", missing: [], http, checkedOn: today }; }
}

const previous: Record<string, Check> = existsSync("content/verification.json") ? JSON.parse(readFileSync("content/verification.json", "utf8")) : {};
const queue = [...jobs.values()];
const out: Record<string, Check> = {};
await Promise.all(Array.from({ length: 12 }, async () => {
  for (let j = queue.shift(); j; j = queue.shift()) {
    let c = await check(j);
    if (c.state === "unreachable") c = await check(j); // one retry: slow courts and flaky CDNs are common
    // A page confirmed in the last 30 days keeps that result, with its original date, if it will not open today.
    const was = previous[j.url];
    if (c.state === "unreachable" && was?.state === "confirmed" && Date.now() - Date.parse(was.checkedOn) < 30 * 864e5) c = was;
    out[j.url] = c;
    if (c.state !== "confirmed") console.log(`${c.state.padEnd(11)} ${c.http} ${j.url}${c.missing.length ? "  missing: " + c.missing.join(" | ") : ""}`);
  }
}));
const n = (s: string) => Object.values(out).filter((c) => c.state === s).length;
console.log(`${jobs.size} urls: ${n("confirmed")} confirmed, ${n("partial")} partial, ${n("mismatch")} mismatch, ${n("unreachable")} unreachable`);
if (!args.length) writeFileSync("content/verification.json", JSON.stringify(Object.fromEntries(Object.entries(out).sort()), null, 2) + "\n");
