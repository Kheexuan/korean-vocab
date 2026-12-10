// Copies the data files into web/public so the app and the Scriptable widget can fetch them.
import { copyFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';

const out = new URL('../web/public/', import.meta.url);
mkdirSync(out, { recursive: true });
for (const f of ['vocab.json', 'levels.json', 'breakdown.json', 'lexicon.json', 'grammar.json']) {
  copyFileSync(new URL(`../data/${f}`, import.meta.url), new URL(f, out));
}
// Other meaning languages (data/zh/…), fetched only when chosen.
for (const l of ['zh']) {
  const dir = new URL(`../data/${l}/`, import.meta.url);
  if (!existsSync(dir)) continue;
  mkdirSync(new URL(`${l}/`, out), { recursive: true });
  for (const f of readdirSync(dir)) if (f.endsWith('.json')) copyFileSync(new URL(f, dir), new URL(`${l}/${f}`, out));
}
console.log('Copied the data files to web/public/');
