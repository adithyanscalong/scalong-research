import type { Metadata } from "next";
import Link from "next/link";
import { fmtDate, ideas, opportunities } from "@/lib/content";
import { curl, uncite } from "@/lib/typo";

export const metadata: Metadata = { title: "Log", description: "What changed in the research, and when each entry is due for review." };

export default function Page() {
  const log = opportunities.flatMap((o) => o.log.map((l) => ({ ...l, o }))).sort((a, b) => b.date.localeCompare(a.date));
  const due = [...opportunities].sort((a, b) => a.reviewBy.localeCompare(b.reviewBy));
  const dueIdeas = [...ideas].sort((a, b) => a.reviewBy.localeCompare(b.reviewBy));
  return (
    <div className="wrap page">
      <h1>What changed, and what goes stale next</h1>
      <section><h2>Due for review</h2>
        <dl className="timeline">{due.map((o) => <div key={o.slug}><dt>{fmtDate(o.reviewBy)}</dt><dd><Link href={`/opportunities/${o.slug}`}>{curl(o.title)}</Link><br />{curl(uncite(o.reviewTrigger))}</dd></div>)}</dl></section>
      <section><h2>Tech ideas due for review</h2>
        <dl className="timeline">{dueIdeas.map((o) => <div key={o.slug}><dt>{fmtDate(o.reviewBy)}</dt><dd><Link href={`/tech/${o.slug}`}>{curl(o.title)}</Link><br />{curl(uncite(o.watch[0]))}</dd></div>)}</dl></section>
      <section><h2>Research log</h2>
        <dl className="timeline">{log.map((l, i) => <div key={i}><dt>{fmtDate(l.date)}</dt><dd><Link href={`/opportunities/${l.o.slug}`}>{curl(l.o.title)}</Link><br />{curl(uncite(l.entry))}</dd></div>)}</dl></section>
    </div>
  );
}
