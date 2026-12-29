import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Cited } from "@/components/Cited";
import { Core } from "@/components/Core";
import { SourceItem } from "@/components/SourceItem";
import { byDepth, EFFORT_LABEL, fmtDate, ideas, KIND_LABEL } from "@/lib/content";
import { host, isStale } from "@/lib/gates";
import { HORIZONS } from "@/lib/schema";
import { curl, uncite } from "@/lib/typo";

type P = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => ideas.map((o) => ({ slug: o.slug }));
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { slug } = await params;
  const o = ideas.find((x) => x.slug === slug);
  return o ? { title: o.title, description: uncite(o.oneLine) } : {};
}
const toc = [["angle", "The angle"], ["first", "First build"], ["ground", "The ground"], ["people", "Who cares"], ["fails", "What kills it"], ["evidence", "Evidence"]];

export default async function Page({ params }: P) {
  const { slug } = await params;
  const o = ideas.find((x) => x.slug === slug);
  if (!o) notFound();
  const c = (text: string) => <Cited text={text} sources={o.sources} />;
  const defs = (rows: [string, string][]) => <dl className="defs">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{c(v)}</dd></div>)}</dl>;
  const list = (xs: string[]) => <ul>{xs.map((x) => <li key={x}>{c(x)}</li>)}</ul>;
  return (
    <article className="wrap report">
      <header className="reporthead">
        <h1>{curl(o.title)}</h1>
        <p className="lede">{c(o.oneLine)}</p>
        <dl className="facts">
          <div><dt>When</dt><dd>{isStale(o) ? "Needs updating" : HORIZONS[o.horizon]}</dd></div>
          <div><dt>Type</dt><dd>{KIND_LABEL[o.kind]}</dd></div>
          <div><dt>First build</dt><dd>{EFFORT_LABEL[o.difficulty]}</dd></div>
          <div><dt>Field</dt><dd>{curl(o.field)}</dd></div>
          <div><dt>Confidence</dt><dd className="cap">{o.confidence.level}</dd></div>
          <div><dt>Review by</dt><dd>{fmtDate(o.reviewBy)}</dd></div>
        </dl>
        <Core sources={o.sources} across />
      </header>
      <nav className="toc" aria-label="On this page"><ul>{toc.map(([id, t]) => <li key={id}><a href={`#${id}`}>{t}</a></li>)}</ul></nav>
      <div className="body">
        <section id="angle"><h2>The angle</h2><p className="deep">{c(o.angle)}</p>
          {defs([["What changed", o.whatChanged], ["The crowded version", o.crowded], ["The hard part", o.hardPart], ["Why this timing", o.horizonReason]])}</section>
        <section id="first" className="firstbuild"><h2>First build</h2><p>{c(o.firstBuild.what)}</p>
          {defs([["Done when", o.firstBuild.doneWhen], ["Effort", o.firstBuild.effort]])}
          <h3>You need</h3>{list(o.firstBuild.needs)}<h3>You will use or learn</h3>{list(o.skills)}</section>
        <section id="ground"><h2>Already on this ground</h2>{defs(o.alreadyThere.map((a) => [curl(uncite(a.name)), a.note]))}</section>
        <section id="people"><h2>Who cares, and who pays</h2>{defs([["Who cares", o.whoCares], ["Who pays", o.whoPays], ["Our confidence", o.confidence.reason]])}</section>
        <section id="fails"><h2>What kills it</h2>{list(o.kills)}<h3>What to watch</h3>{list(o.watch)}</section>
        <section id="evidence"><h2>Evidence</h2>
          <p>{o.sources.length} sources from {new Set(o.sources.map((s) => host(s.url))).size} sites, shallowest first.</p>
          <ol className="ledger">{byDepth(o.sources).map((s) => <SourceItem key={s.id} s={s} />)}</ol>
          {o.notChecked.length > 0 && <><h3>What we did not check</h3>{list(o.notChecked)}</>}</section>
      </div>
    </article>
  );
}
