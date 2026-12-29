import { Fragment } from "react";
import type { Source } from "@/lib/schema";
import { curl } from "@/lib/typo";

/** Prose with [s1] markers turned into links to the evidence ledger on the same page. */
export function Cited({ text, sources }: { text: string; sources: Source[] }) {
  return text.split(/\s*(\[s\d+\])/g).map((part, i) => {
    const id = /^\[(s\d+)\]$/.exec(part)?.[1];
    if (!id) return <Fragment key={i}>{curl(part)}</Fragment>;
    const s = sources.find((x) => x.id === id);
    return (
      <a key={i} className="cite" href={`#${id}`} title={s ? `${s.publisher}: ${curl(s.title)}` : undefined}
        aria-label={`Source ${id.slice(1)}${s ? `, ${s.publisher}` : ""}`}>{id.slice(1)}</a>
    );
  });
}
