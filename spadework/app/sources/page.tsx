import type { Metadata } from "next";
import Link from "next/link";
import { CheckNote } from "@/components/SourceItem";
import { checkOf, fmtDate, ideas, KINDS, opportunities } from "@/lib/content";
import { curl } from "@/lib/typo";

export const metadata: Metadata = { title: "Sources", description: "Every source behind every entry, and whether the checker could confirm it." };

export default function Page() {
  const all = [
    ...opportunities.flatMap((o) => o.sources.map((s) => ({ ...s, o: { slug: o.slug, title: o.title, href: `/opportunities/${o.slug}` } }))),
    ...ideas.flatMap((o) => o.sources.map((s) => ({ ...s, o: { slug: o.slug, title: o.title, href: `/tech/${o.slug}` } }))),
  ];
  const urls = [...new Set(all.map((s) => s.url))];
  const count = (st: string) => urls.filter((u) => checkOf(u)?.state === st).length;
  return (
    <div className="wrap page">
      <h1>Every source, and whether it holds up</h1>
      <p className="lede">Each source carries a few figures, names or rule numbers that must appear on its page. A script opens the page and looks. That proves the fact is there, not that our reading of it is right.</p>
      <dl className="facts">
        <div><dt>Confirmed</dt><dd>{count("confirmed")}</dd></div><div><dt>Partly confirmed</dt><dd>{count("partial")}</dd></div>
        <div><dt>Not found on page</dt><dd>{count("mismatch")}</dd></div><div><dt>Page would not open</dt><dd>{count("unreachable")}</dd></div>
      </dl>
      {[...KINDS].reverse().map((k) => {
        const rows = all.filter((s) => s.kind === k.id);
        if (!rows.length) return null;
        return (
          <section key={k.id} className="kind">
            <div><h2><span className={`swatch k-${k.id}`} aria-hidden="true" />{k.label}</h2><p className="who">{rows.length} sources. {k.note}</p></div>
            <ul>{rows.map((s) => (
              <li key={s.o.slug + s.id}><a href={s.url} rel="noreferrer">{curl(s.title)}</a>
                <p className="who">{s.publisher}, {fmtDate(s.publishedOn)}. Used in <Link href={`${s.o.href}#${s.id}`}>{curl(s.o.title)}</Link></p>
                <CheckNote url={s.url} /></li>
            ))}</ul>
          </section>
        );
      })}
    </div>
  );
}
