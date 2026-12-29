"use client";
import { useState, type ReactNode } from "react";

export type Row = { slug: string; status: string; sectors: string[]; people: string[]; markets: string[]; haystack: string; node: ReactNode };

export function Index({ rows, people }: { rows: Row[]; people: string[] }) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [sector, setSector] = useState("");
  const [who, setWho] = useState("");
  const [market, setMarket] = useState("");
  const uniq = (xs: string[]) => [...new Set(xs)].sort();
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = rows.filter((r) =>
    (!status || r.status === status) && (!sector || r.sectors.includes(sector)) &&
    (!who || r.people.includes(who)) && (!market || r.markets.includes(market)) && words.every((w) => r.haystack.includes(w)));
  const reset = () => { setQ(""); setStatus(""); setSector(""); setWho(""); setMarket(""); };
  return (
    <>
      <form className="filters" role="search" onSubmit={(e) => e.preventDefault()}>
        <label>Search the research<input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="invoice, insurer, 40 CFR" /></label>
        <label>Who has the problem<select value={who} onChange={(e) => setWho(e.target.value)}>
          <option value="">Anyone</option>{people.filter((p) => rows.some((r) => r.people.includes(p))).map((s) => <option key={s}>{s}</option>)}
        </select></label>
        <label>Market<select value={market} onChange={(e) => setMarket(e.target.value)}>
          <option value="">Any market</option>{uniq(rows.flatMap((r) => r.markets)).map((s) => <option key={s}>{s}</option>)}
        </select></label>
        <label>Status<select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Any status</option>{uniq(rows.map((r) => r.status)).map((s) => <option key={s}>{s}</option>)}
        </select></label>
        <label>Sector<select value={sector} onChange={(e) => setSector(e.target.value)}>
          <option value="">Any sector</option>{uniq(rows.flatMap((r) => r.sectors)).map((s) => <option key={s}>{s}</option>)}
        </select></label>
        <p className="count" aria-live="polite">{shown.length} of {rows.length}</p>
      </form>
      {shown.length ? <ol className="index">{shown.map((r) => <li key={r.slug}>{r.node}</li>)}</ol> : (
        <div className="empty"><p>No entry matches that. Weaker leads are kept on the signals page.</p>
          <button type="button" onClick={reset}>Clear the filters</button></div>
      )}
    </>
  );
}
