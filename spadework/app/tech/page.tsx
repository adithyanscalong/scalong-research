import type { Metadata } from "next";
import Link from "next/link";
import { checkOf, EFFORT_LABEL, ideas, KIND_LABEL, picks, threads } from "@/lib/content";
import { FIELDS, HORIZONS } from "@/lib/schema";
import { curl, uncite } from "@/lib/typo";

export const metadata: Metadata = { title: "Tech ideas", description: "Technology projects to explore now, soon and later, each with a first build and what would kill it." };
const fields = FIELDS.filter((f) => ideas.some((o) => o.field === f));
const horizons = Object.entries(HORIZONS) as [keyof typeof HORIZONS, string][];

export default function Page() {
  const urls = [...new Set(ideas.flatMap((o) => o.sources.map((s) => s.url)))];
  const ok = urls.filter((u) => checkOf(u)?.state === "confirmed").length;
  return (
    <>
      <div className="wrap page">
        <h1>What to build now, and what to watch</h1>
        <p className="lede">{ideas.length} technology ideas in {fields.length} fields. Each names what changed, the crowded version to avoid, a first build with a finish line, and what would kill it. They rest on {urls.length} sources; the page checker found the cited facts on {ok}.</p>
        <table className="map">
          <thead><tr><th scope="col">Field</th>{horizons.map(([k, l]) => <th scope="col" key={k}>{l}</th>)}</tr></thead>
          <tbody>{fields.map((f) => (
            <tr key={f}><th scope="row">{curl(f)}</th>
              {horizons.map(([h, l]) => {
                const here = ideas.filter((o) => o.field === f && o.horizon === h);
                return <td key={h}>{here.length > 0 && <span className="horizon">{l}</span>}{here.map((o) => (
                  <p key={o.slug}><Link href={`/tech/${o.slug}`}>{curl(o.title)}</Link><span className="who">{KIND_LABEL[o.kind]}. First build: {EFFORT_LABEL[o.difficulty].toLowerCase()}</span></p>
                ))}</td>;
              })}</tr>
          ))}</tbody>
        </table>
        <section aria-labelledby="picks-h"><h2 id="picks-h">Where we would start</h2>
          <ol className="picks">{picks.map(({ idea: o, why }) => (
            <li key={o.slug}><div><h3><Link href={`/tech/${o.slug}`}>{curl(o.title)}</Link></h3><p className="who">{o.field}. {HORIZONS[o.horizon]}. First build: {EFFORT_LABEL[o.difficulty].toLowerCase()}</p></div>
              <div><p>{curl(why)}</p><p className="who">First build: {curl(uncite(o.firstBuild.what))}</p></div></li>
          ))}</ol></section>
      </div>
      <section className="patterns" aria-labelledby="threads-h"><div className="wrap">
        <h2 id="threads-h">What the ideas share</h2>
        <ul>{threads.map((t) => (
          <li key={t.title}><h3>{curl(t.title)}</h3><div><p>{curl(t.finding)}</p>
            <p className="who">Seen in {t.ideas.map((o, i) => <span key={o.slug}>{i > 0 && "; "}<Link href={`/tech/${o.slug}`}>{curl(o.title)}</Link></span>)}</p></div></li>
        ))}</ul>
      </div></section>
    </>
  );
}
