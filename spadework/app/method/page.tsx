import type { Metadata } from "next";
import { KINDS } from "@/lib/content";

export const metadata: Metadata = { title: "Method", description: "How entries are researched, graded and checked." };

const levels = [
  ["Discovered", "An interesting first signal. Nothing more."],
  ["Investigating", "Problem and market research has started."],
  ["Corroborated", "Several unrelated publishers show the same problem."],
  ["Deeply researched", "All seven gates passed. Still a hypothesis: no customer has confirmed it."],
  ["Validated", "Customer validation or credible purchasing evidence exists. The build refuses this label without it."],
  ["Needs updating", "The review date has passed. Set automatically."],
];
const gate = [
  ["Problem evidence", "At least one source, not a vendor, that shows the problem itself."],
  ["Independent corroboration", "Problem evidence from at least three unrelated sites."],
  ["Existing solutions", "At least three alternatives examined with sources."],
  ["Commercial reasoning", "Who pays, why and how, argued from cited evidence."],
  ["Technical feasibility", "What can be built now, with a cited change that made it possible."],
  ["Risk analysis", "Three or more risks, two or more reasons to walk away, one or more earlier attempts."],
  ["Original insight", "A finding tied to at least two pieces of evidence."],
];
const Defs = ({ rows }: { rows: string[][] }) => <dl className="defs">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;

export default function Page() {
  return (
    <div className="wrap page">
      <h1>How an entry earns its label</h1>
      <p className="lede">Whoever writes an entry does not get to grade it. The gates are computed from the evidence, and the site will not build if a label claims more than the evidence supports.</p>
      <section><h2>Seven gates</h2><Defs rows={gate} /></section>
      <section><h2>Status labels</h2><Defs rows={levels} /></section>
      <section><h2>Tech ideas</h2><p>Tech ideas are held to a lighter test. Each needs at least three sources that are not vendors, two rivals, two things that would kill it and a first build with a finish line. Most have no known buyer, and each says so.</p></section>
      <section><h2>Kinds of source</h2><Defs rows={[...KINDS].reverse().map((k) => [k.label, k.note])} /></section>
      <section><h2>What this cannot tell you</h2>
        <p>The gates measure whether the work was done, not whether the conclusion is right. The page checker confirms that a figure is on the page, not that it was read correctly.</p>
        <p>The research was done by AI investigators reading public pages. Nobody was interviewed. Reddit, paywalled reporting and sites that refuse automated readers are under-represented, and each entry lists what it could not reach.</p></section>
    </div>
  );
}
