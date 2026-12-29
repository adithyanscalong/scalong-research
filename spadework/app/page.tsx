import Link from "next/link";
import { Core, CoreKey } from "@/components/Core";
import { Index } from "@/components/Index";
import { audienceOf, checkOf, fmtDate, opportunities, patterns, signals, STATUS_LABEL } from "@/lib/content";
import { isStale } from "@/lib/gates";
import { PEOPLE } from "@/lib/schema";
import { curl, uncite } from "@/lib/typo";

export default function Home() {
  const urls = [...new Set(opportunities.flatMap((o) => o.sources.map((s) => s.url)))];
  const confirmed = urls.filter((u) => checkOf(u)?.state === "confirmed").length;
  return (
    <>
      <section className="hero wrap">
        <h1>Business problems, dug to the source</h1>
        <p className="lede">{opportunities.length} investigations built on {urls.length} sources. A script went back to check them and found the cited facts on {confirmed}.{confirmed < urls.length && (urls.length - confirmed === 1 ? " The other one is marked, with the reason." : ` The other ${urls.length - confirmed} are marked, with the reason.`)}</p>
      </section>
      <section className="field" aria-label="Evidence depth by opportunity">
        <div className="wrap">
          <ol className="cores">
            {opportunities.map((o, i) => (
              <li key={o.slug}>
                <Link href={`/opportunities/${o.slug}`}>
                  <span className="corename"><b>{i + 1}</b><span>{curl(o.title)}</span></span>
                  <Core sources={o.sources} />
                  <span className="vh">{o.sources.length} sources</span>
                </Link>
              </li>
            ))}
          </ol>
          <div className="fieldnote">
            <p>Each band is one source. The deeper it sits, the closer it is to where the fact began.</p>
            <CoreKey />
          </div>
        </div>
      </section>
      <section className="wrap">
        <Index people={[...PEOPLE]} rows={opportunities.map((o, i) => ({
          slug: o.slug, status: STATUS_LABEL[o.status], sectors: o.sectors, ...audienceOf(o.slug), haystack: JSON.stringify([o.title, o.oneLine, o.sectors, o.regions, audienceOf(o.slug), o.problem, o.insight, o.commercial, o.competitors.map((c) => c.name), o.sources.map((s) => s.publisher)]).toLowerCase(),
          node: (
            <article className="row">
              <span className="num" aria-hidden="true">{i + 1}</span>
              <div>
                <h2><Link href={`/opportunities/${o.slug}`}>{curl(o.title)}</Link></h2>
                <p className="rowline">{curl(uncite(o.oneLine))}</p>
              </div>
              <div className="rowdeep"><h3>What the digging showed</h3><p>{curl(uncite(o.insight.deeper))}</p></div>
              <dl className="rowmeta">
                <div><dt>Who has it</dt><dd>{audienceOf(o.slug).people.join(", ")}</dd></div>
                <div><dt>Market</dt><dd>{audienceOf(o.slug).markets.join(", ")}</dd></div>
                <div><dt>Status</dt><dd>{isStale(o) ? "Needs updating" : STATUS_LABEL[o.status]}</dd></div>
                <div><dt>Confidence</dt><dd className="cap">{o.confidence.level}</dd></div>
                <div><dt>Review by</dt><dd>{fmtDate(o.reviewBy)}</dd></div>
              </dl>
            </article>
          ),
        }))} />
      </section>
      <section className="patterns" aria-labelledby="patterns-h">
        <div className="wrap">
          <h2 id="patterns-h">What only shows when you read them together</h2>
          <ul>{patterns.map((p) => (
            <li key={p.title}>
              <h3>{curl(p.title)}</h3>
              <div><p>{curl(p.finding)}</p>
                <p className="who">Seen in {p.entries.map((o, i) => <span key={o.slug}>{i > 0 && "; "}<Link href={`/opportunities/${o.slug}`}>{curl(o.title)}</Link></span>)}</p></div>
            </li>
          ))}</ul>
        </div>
      </section>
      <section className="wrap aside">
        <h2>{signals.length} leads that have not earned an entry</h2>
        <p>Real signals with thin evidence, a moved deadline, or no clear buyer. They stay on file with a note on what is missing.</p>
        <p><Link className="button" href="/signals">Read the signals</Link></p>
      </section>
    </>
  );
}
