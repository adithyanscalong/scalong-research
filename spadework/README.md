# Spadework

A research platform for business opportunities where every claim links to a source and every source is checked against the live page.

## Run it

```
npm install
npm run dev      # http://localhost:3000
npm run build    # fails if any entry claims more than its evidence supports
npm start
```

All pages are static, so it runs on any host that supports Next.js. There is no database and no environment variables.

## Where things are

| Path | What it holds |
| --- | --- |
| `content/opportunities/*.json` | One file per investigated opportunity |
| `content/ideas/*.json` | One file per technology idea, now to three years out |
| `content/tech.json` | Which ideas to start with, and what they share |
| `content/audiences.json` | Who has each problem and in which market; drives two of the filters |
| `content/signals.json` | Early leads without enough evidence for an entry |
| `content/patterns.json` | Findings that appear only across several entries |
| `content/verification.json` | Result of the last page check (generated) |
| `lib/schema.ts` | What an entry must contain |
| `lib/gates.ts` | The seven quality gates, computed from the evidence |
| `RESEARCH.md` | How to research and add an entry |

## Research cycle

1. Follow `RESEARCH.md` to add or update a file in `content/opportunities/` or `content/ideas/`.
2. `npm run check` validates the structure, citations, gates and status.
3. `npm run verify` reopens every cited page, looks for the cited facts and rewrites `content/verification.json`.
4. Rebuild. Entries past their `reviewBy` date show "Needs updating" from the next build onward.

`npm run verify` proves a figure is on the page. It does not prove the figure was interpreted correctly.
