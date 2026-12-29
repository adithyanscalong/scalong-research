# The Paper Round

A newspaper you write in one text file. It prints itself as a website, an email and, with Ctrl+P, on paper.

## Start

You need Node 22.9 or newer.

```
npm install
npm run desk
```

Open http://localhost:4646. Write on the left and watch the proof on the right. **Publish** builds the website, commits the edition, and pushes it if the repository has a remote.

The three editions in `editions/` are samples. Delete them, along with `editions/pictures/first-delivery.png`, when you write your own.

## Make it yours

Edit `newspaper.json`. The nameplate, for the website and the email, is redrawn from `name`.

| Setting | What it does |
| --- | --- |
| `name`, `motto`, `editor` | Shown on every edition |
| `siteUrl` | Where the site lives. Needed for sending, and for long stories to continue on the website |
| `subscribeUrl` | Your sign-up page. The link appears once this is set |
| `postalAddress` | Printed at the foot of emails. Many countries require one in bulk mail |
| `email.leadWords`, `email.storyWords` | How much of a story the email carries before it jumps to the website |

## How to write an edition

One file per date, such as `editions/2026-12-30.md`. Use the desk, or `npm run new` and any editor.

```
Weather: Fog, clearing

# The first story is the lead
> One sentence that says why it matters.
![A caption](photo.jpg)

Paragraphs, with **bold**, *italic* and [links](https://example.com).
https://example.com/the-source

== In brief
- A short item
- Another

== By the numbers
42% | what the figure means
```

| You type | You get |
| --- | --- |
| `# Headline` | A story. The more words it has, the wider its column |
| `> A sentence` under a headline | The summary |
| `By Name` under a headline | The byline |
| A web address alone on the last line | A source link |
| `## Words` inside a story | A small heading |
| `== Name` | A section |
| A list with no headline | Briefs, or a reading list if every line starts with a link |
| `value \| meaning` | A large figure |
| `> Words` then `> -- Who`, with no headline | A pull quote |

Optional lines at the very top: `Weather`, `Note` (top right corner), `Subject` (email subject), `Paper` (`newsprint`, `blue`, `pink`, `yellow`, `green`) and `Draft: yes`, which keeps an edition off the site.

Each weekday has its own paper colour: Tuesday blue, Wednesday pink, Friday yellow, Saturday green, plain newsprint otherwise.

## Send the email

**By hand, no setup.** In the desk, **Copy email** and paste into a new message, or **Download email** and open the file in a desktop mail app. Send yourself one first.

**To a list, with [Resend](https://resend.com).** Put the site online, set `siteUrl`, copy `.env.example` to `.env` and fill it in. Then:

```
npm run send -- --test you@example.com   # one copy, to you
npm run send                             # a draft in Resend, nothing sent
npm run send -- --go                     # everyone
```

Resend adds the unsubscribe link. `--go` refuses if the edition's page is not online, if the email is too big for Gmail, or if that edition has already gone out (recorded in `sent.json`).

## Put it online

Push to GitHub, then choose **Settings > Pages > Source: GitHub Actions**. `.github/workflows/publish.yml` tests, builds and deploys on every push to `main`. For any other host, upload `dist/site` after `npm run build`.

## How it is built

| Path | Job |
| --- | --- |
| `src/parse.js` | Text to stories, briefs, figures and quotes |
| `src/web.js`, `src/style.css` | The website and its layout rules |
| `src/email.js` | The email: tables, inline styles, stacking columns |
| `src/type.js` | Nameplate, share card, pictures printed on the paper colour |
| `src/stock.js` | Paper colours |
| `desk/` | The writing desk. It listens on this computer only |

`npm test` runs everything, including the sender against a pretend mail service.

Type: Grenze Gotisch, Libre Caslon Condensed, Source Serif 4 and Libre Franklin, all under the SIL Open Font License.
