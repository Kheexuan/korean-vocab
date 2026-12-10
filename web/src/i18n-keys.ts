// Reads the text keys used in the app's source: t('…'), tr('…'), translate('…'), tk('…') and
// both keys of tn(n, '…', '…'). Used by the test that checks every language has every key.

function unquote(q: string, body: string): string {
  return body.replace(new RegExp(`\\\\${q === "'" ? "'" : '"'}`, 'g'), q).replace(/\\\\/g, '\\');
}

export function textKeys(source: string): Set<string> {
  const keys = new Set<string>();
  const one = /\b(?:t|tr|translate|tk)\(\s*(['"])((?:\\.|(?!\1)[^\\])*)\1/g;
  for (const m of source.matchAll(one)) keys.add(unquote(m[1], m[2]));
  const two = /\btn\([^,]+,\s*(['"])((?:\\.|(?!\1)[^\\])*)\1,\s*(['"])((?:\\.|(?!\3)[^\\])*)\3/g;
  for (const m of source.matchAll(two)) {
    keys.add(unquote(m[1], m[2]));
    keys.add(unquote(m[3], m[4]));
  }
  return keys;
}

/** The {placeholders} in a text, sorted. */
export const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
