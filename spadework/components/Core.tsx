import type { Source } from "@/lib/schema";
import { byDepth, checkOf, KINDS } from "@/lib/content";

/** A core sample: one layer per source, shallow (vendor) to deep (primary). Hollow = the checker could not confirm it. */
export function Core({ sources, across = false }: { sources: Source[]; across?: boolean }) {
  return (
    <span className={across ? "core core-across" : "core"} aria-hidden="true">
      {byDepth(sources).map((s) => (
        <span key={s.id} className={`layer k-${s.kind}${checkOf(s.url)?.state === "confirmed" ? "" : " unconfirmed"}`} />
      ))}
    </span>
  );
}

export function CoreKey() {
  return (
    <ul className="corekey">
      {KINDS.map((k) => <li key={k.id}><span className={`swatch k-${k.id}`} aria-hidden="true" />{k.label}</li>)}
      <li><span className="swatch k-primary unconfirmed" aria-hidden="true" />Outline only: not confirmed by the page checker</li>
    </ul>
  );
}
