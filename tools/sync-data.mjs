// Copies the data files into web/public so the app and the Scriptable widget can fetch them.
import { copyFileSync, mkdirSync } from 'node:fs';

const out = new URL('../web/public/', import.meta.url);
mkdirSync(out, { recursive: true });
for (const f of ['vocab.json', 'levels.json', 'breakdown.json', 'lexicon.json']) {
  copyFileSync(new URL(`../data/${f}`, import.meta.url), new URL(f, out));
}
console.log('Copied data/vocab.json and data/levels.json to web/public/');
