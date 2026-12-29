import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Cited } from "@/components/Cited";
import { Core } from "@/components/Core";
import { SourceItem } from "@/components/SourceItem";
import { audienceOf, byDepth, fmtDate, opportunities, STATUS_LABEL } from "@/lib/content";
import { gates, host, isStale } from "@/lib/gates";
import { VALIDATION_QUESTIONS } from "@/lib/schema";
import { curl, uncite } from "@/lib/typo";

type P = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => opportunities.map((o) => ({ slug: o.slug }));
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { slug } = await params;
  const o = opportunities.find((x) => x.slug === slug);
  return o ? { title: o.title, description: uncite(o.oneLine) } : {};
}

const toc = [["insight", "Insight"], ["problem", "Problem"], ["workflow", "Workflow"], ["why-now", "Why now"], ["alternatives", "Alternatives"],
  ["precedents", "Precedents"], ["business", "Business"], ["consequences", "Consequences"], ["questions", "Twelve questions"], ["risks", "Risks"], ["next", "Next tests"], ["evidence", "Evidence"]] as const;

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return <section id={id} aria-labelledby={`${id}-h`}><h2 id={`${id}-h`}>{title}</h2>{children}</section>;
}

export default async function Page({ params }: P) {
  const { slug } = await params;
  const o = opportunities.find((x) => x.slug === slug);
  if (!o) notFound();
  const c = (text: string) => <Cited text={text} sources={o.sources} />;
  const defs = (rows: [string, string][]) => (
    <dl className="defs">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{c(v)}</dd></div>)}</dl>
  );
  const list = (xs: string[]) => <ul>{xs.map((x) => <li key={x}>{c(x)}</li>)}</ul>;
  const w = o.workflow, n = o.insight;

  return (
    <article className="wrap report">
      <header className="reporthead">
        <h1>{curl(o.title)}</h1>
        <p className="lede">{c(o.oneLine)}</p>
        <dl className="facts">
          <div><dt>Status</dt><dd>{isStale(o) ? "Needs updating" : STATUS_LABEL[o.status]}</dd></div>
          <div><dt>Confidence</dt><dd className="cap">{o.confidence.level}</dd></div>
          <div><dt>Researched</dt><dd>{fmtDate(o.researchedOn)}</dd></div>
          <div><dt>Review by</dt><dd>{fmtDate(o.reviewBy)}</dd></div>
          <div><dt>Who has it</dt><dd>{audienceOf(o.slug).people.join(", ")}</dd></div>
          <div><dt>Where</dt><dd>{o.regions.join(", ")}</dd></div>
        </dl>
        <Core sources={o.sources} across />
      </header>

      <nav className="toc" aria-label="In this report"><ul>{toc.map(([id, t]) => <li key={id}><a href={`#${id}`}>{t}</a></li>)}</ul></nav>

      <div className="body">
        <section className="verdict" aria-label="Verdict">
          <p><strong>Why this status.</strong> {c(o.statusReason)}</p>
          <p><strong>Why this confidence.</strong> {c(o.confidence.reason)}</p>
          <ul className="gates">{gates(o).map((g) => (
            <li key={g.id} className={g.pass ? "pass" : "fail"}><b>{g.name}</b><span>{g.pass ? "Passed" : "Not met"}. {g.detail}.</span></li>
          ))}</ul>
        </section>

        <Section id="insight" title="What the research found">
          <p className="deep">{c(n.deeper)}</p>
          {defs([["What everyone knows", n.obvious], ["What is being missed", n.overlooked], ["Why now", n.timing], ["Why this may be overrated", n.contrarian], ["The move competitors are not making", n.strategic], [`Borrowed from ${uncite(o.transfer.from)}`, o.transfer.insight]])}
        </Section>

        <Section id="problem" title="The problem">
          <p>{c(o.problem.summary)}</p>
          {defs([["Visible symptom", o.problem.visibleSymptom], ["Root cause", o.problem.rootCause]])}
        </Section>

        <Section id="workflow" title="How the work happens today">
          {defs([["Does the work", w.performs], ["Feels the pain", w.feels], ["Signs the cheque", w.buys]])}
          <ol className="steps">{w.steps.map((s) => (
            <li key={s.step}><h3>{c(s.step)}</h3><p className="who"><b>Who</b> {curl(uncite(s.actor))} <b>With</b> {curl(uncite(s.tool))}</p>
              {s.breaks && <p className="breaks"><b>Where it breaks</b> {c(s.breaks)}</p>}</li>
          ))}</ol>
          {defs([["What it costs", w.cost], ["When it fails", w.failureConsequence], ["Why current options fall short", w.whyAlternativesInadequate]])}
        </Section>

        <Section id="why-now" title="What changed">
          <dl className="timeline">{o.inflection.changes.map((x) => <div key={x.when + x.change}><dt>{curl(uncite(x.when))}</dt><dd>{c(x.change)}</dd></div>)}</dl>
          <h3>Possible now, not two years ago</h3><p>{c(o.inflection.buildableNow)}</p>
        </Section>

        <Section id="alternatives" title="Who already sells into this">
          {o.competitors.map((r) => (
            <section className="rival" key={r.name}>
              <h3><a href={r.url} rel="noreferrer">{r.name}</a></h3><p>{c(r.product)}</p>
              {defs([["For", r.targetCustomer], ["Price", r.pricing], ["Sold through", r.distribution], ["Limits", r.limitations], ["The gap", r.gap]])}
            </section>
          ))}
        </Section>

        <Section id="precedents" title="Who tried before">
          {o.failures.map((f) => (
            <section className="rival" key={f.name}><h3>{curl(f.name)}</h3><p>{c(f.attempted)}</p>
              {defs([["Outcome", f.outcome], ["Why", f.why], ["Lesson", f.lesson]])}</section>
          ))}
        </Section>

        <Section id="business" title="Who pays, and why">
          {defs([["Payer", o.commercial.whoPays], ["Reason to pay", o.commercial.why], ["Model and price hypothesis", o.commercial.how], ["First customers", o.commercial.firstCustomers]])}
        </Section>

        <Section id="consequences" title="What follows from it">
          <h3>Directly</h3>{list(o.orders.first)}<h3>One step out</h3>{list(o.orders.second)}<h3>Two steps out</h3>{list(o.orders.third)}
        </Section>

        <Section id="questions" title="Twelve questions, answered">
          <div className="scroll" tabIndex={0} role="region" aria-label="Validation answers"><table>
            <thead><tr><th scope="col">Question</th><th scope="col">Answer</th><th scope="col">Confidence</th></tr></thead>
            <tbody>{(Object.keys(VALIDATION_QUESTIONS) as (keyof typeof VALIDATION_QUESTIONS)[]).map((k) => (
              <tr key={k}><th scope="row">{VALIDATION_QUESTIONS[k]}</th><td>{c(o.validation[k].answer)}</td><td className="cap">{o.validation[k].confidence}</td></tr>
            ))}</tbody></table></div>
        </Section>

        <Section id="risks" title="How this fails">
          <ul className="risks">{o.risks.map((r) => <li key={r.risk}><p><b className="cap">{r.severity}</b> {c(r.risk)}</p><p className="who">{c(r.mitigation)}</p></li>)}</ul>
          <h3>Walk away if</h3>{list(o.killCriteria)}
        </Section>

        <Section id="next" title="What to test next">
          {list(o.nextTests)}
          {o.openQuestions.length > 0 && <><h3>Still unknown</h3>{list(o.openQuestions)}</>}
          <h3>Purchasing evidence</h3>
          {o.purchasingEvidence.length ? list(o.purchasingEvidence) : <p>None found. No customer has been interviewed and nobody has been shown to have paid for this exact thing.</p>}
          <h3>What would reopen this entry</h3><p>{c(o.reviewTrigger)}</p>
        </Section>

        <Section id="evidence" title="Evidence">
          <p>{o.sources.length} sources from {new Set(o.sources.map((s) => host(s.url))).size} sites, shallowest first.</p>
          <ol className="ledger">{byDepth(o.sources).map((s) => <SourceItem key={s.id} s={s} />)}</ol>
          <h3>Where we looked</h3>{list(o.coverage.investigated)}
          {o.coverage.unavailable.length > 0 && <><h3>What we could not reach</h3>{list(o.coverage.unavailable)}</>}
        </Section>
      </div>
    </article>
  );
}
