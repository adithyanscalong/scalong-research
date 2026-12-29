// npm run new [YYYY-MM-DD]: starts an edition file for people who prefer their own editor.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { fileFor, today } from './paper.js';
export const TEMPLATE = `Draft: yes

# Your lead headline
> One sentence that says why it matters.

Write the story here. Leave a blank line between paragraphs.

# A second story

A few lines are enough.

== In brief
- Something short
- Something else
`;
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  try {
    const date = process.argv[2] || today(); const file = fileFor(date);
    if (fs.existsSync(file)) throw new Error(`editions/${date}.md already exists.`);
    fs.writeFileSync(file, TEMPLATE); console.log(`Started editions/${date}.md. Remove "Draft: yes" when it is ready, then run npm run build.`);
  } catch (e) { console.error(e.message === 'Not a date' ? 'Give the date as YYYY-MM-DD.' : e.message); process.exitCode = 1; }
}
