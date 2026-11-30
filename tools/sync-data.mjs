// Copies the data files into web/public so the app and the Scriptable widget can fetch them.
import { copyFileSync, mkdirSync } from 'node:fs';

const out = new URL('../web/public/', import.meta.url);
mkdirSync(out, { recursive: true });
for (const f of ['vocab.json', 'levels.json', 'breakdown.json', 'lexicon.json', 'grammar.json']) {
  copyFileSync(new URL(`../data/${f}`, import.meta.url), new URL(f, out));
}
console.log('Copied the data files to web/public/');
