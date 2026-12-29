import type { Source } from "@/lib/schema";
import { checkOf, fmtDate, KINDS } from "@/lib/content";
import { curl } from "@/lib/typo";

export function CheckNote({ url }: { url: string }) {
  const c = checkOf(url);
  if (!c) return <span className="check">Not checked yet</span>;
  const on = fmtDate(c.checkedOn);
  const text = {
    confirmed: `Cited facts found on the page, ${on}`,
    partial: `Some cited facts not found on the page (${c.missing.join(", ")}), ${on}`,
    mismatch: `Cited facts not found on the page, ${on}`,
    unreachable: `The checker could not open this page, ${on}. Check it by hand.`,
  }[c.state];
  return <span className={`check c-${c.state}`}>{text}</span>;
}

export function SourceItem({ s }: { s: Source }) {
  return (
    <li id={s.id} className="source">
      <span className={`swatch k-${s.kind}`} aria-hidden="true" />
      <div>
        <h3><span className="sid">{s.id.slice(1)}</span> <a href={s.url} rel="noreferrer">{curl(s.title)}</a></h3>
        <p className="who">{s.publisher}. {KINDS.find((k) => k.id === s.kind)!.label}. Published {fmtDate(s.publishedOn).replace("Undated", "date unknown")}, read {fmtDate(s.accessedOn)}. <span className="cap">{s.confidence}</span> confidence.</p>
        <p>{curl(s.observation)}</p>
        <dl className="defs"><div><dt>Establishes</dt><dd>{curl(s.establishes)}</dd></div><div><dt>Does not establish</dt><dd>{curl(s.doesNotEstablish)}</dd></div></dl>
        <CheckNote url={s.url} />
      </div>
    </li>
  );
}
