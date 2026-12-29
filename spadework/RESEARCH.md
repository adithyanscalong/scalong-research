# Research protocol

How an entry gets into `content/opportunities/`. The rules in **bold** are enforced by code.

1. Start from evidence of a problem. Write the sources first and the opportunity last.
2. Open every source. Never cite a search snippet.
3. Go to the origin: the rule text, docket, dataset, issue thread or first-hand post, not an article about it.
4. Record what each source establishes **and what it does not**.
5. Write observations in your own words. No copied sentences.
6. **Each source carries 1-5 anchors**: figures, names or rule numbers that literally appear on the page.
   `npm run verify` opens the page and looks for them.
7. A vendor describing the problem it sells against is `kind: "vendor"`. **It never counts towards gates A or B.**
8. Never invent a number. If the market size is unknown, say so and show the countable population instead.
9. **Every source must be cited inline as `[s1]`, and every citation must resolve.**
10. **Status is limited by the gates** in `lib/gates.ts`. `validated` needs purchasing evidence.
11. List where you looked and what you could not reach.
12. Update an existing entry (and its `log`) instead of adding a near-duplicate.
13. Name who has the problem and in which market in `content/audiences.json`. Across the library, cover people of different
    means and different countries, not only companies that buy software. **Every entry needs a line there.**
14. When the person affected is poor, say plainly whether they should pay at all, and who would pay instead.

## Technology ideas

Files in `content/ideas/` follow rules 1-9 and 11-14, except the audience line. An idea is not an opportunity: it may have no buyer, and must say so.
**It needs at least three sources that are not vendors, from three sites, two rivals and two things that would kill it.** Each names a first build one person can finish and how they know it is done.

Commands: `npm run check`, `npm run verify`. Schema: `lib/schema.ts`.
