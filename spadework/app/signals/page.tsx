import type { Metadata } from "next";
import { CheckNote } from "@/components/SourceItem";
import { fmtDate, signals } from "@/lib/content";
import { curl } from "@/lib/typo";

export const metadata: Metadata = { title: "Signals", description: "Early leads that have not earned an entry, with what is missing." };
const label = { discovered: "Discovered", investigating: "Investigating", "set-aside": "Set aside" };

export default function Page() {
  return (
    <div className="wrap page">
      <h1>Leads without enough evidence</h1>
      <p className="lede">These are early hypotheses. None has been through competitor, feasibility or risk research, so treat them as questions.</p>
      <ol className="signals">{signals.map((s) => (
        <li key={s.id} id={s.id}>
          <div><h2>{curl(s.title)}</h2><p className="who">{label[s.status]}, {fmtDate(s.observedOn)}</p></div>
          <div>
            <p>{curl(s.whatWeSaw)}</p>
            <dl className="defs"><div><dt>Why it matters</dt><dd>{curl(s.whyItMatters)}</dd></div><div><dt>What is missing</dt><dd>{curl(s.whatIsMissing)}</dd></div></dl>
            <ul className="plain">{s.sources.map((x) => <li key={x.url}><a href={x.url} rel="noreferrer">{curl(x.title)}</a>, {x.publisher} <CheckNote url={x.url} /></li>)}</ul>
          </div>
        </li>
      ))}</ol>
    </div>
  );
}
