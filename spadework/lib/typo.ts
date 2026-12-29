/** Straight quotes in the data become typographic ones on the page. */
export const curl = (s: string) => s
  .replace(/(^|[\s([{\u2014-])"/g, "$1\u201c").replace(/"/g, "\u201d")
  .replace(/(^|[\s([{\u2014\u201c])'(?!\d0s)/g, "$1\u2018").replace(/'/g, "\u2019");
export const uncite = (s: string) => s.replace(/\s*\[s\d+\]/g, "");
