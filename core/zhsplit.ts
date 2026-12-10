// Chinese has no spaces between words, so text is split by longest match against the words the
// app knows (left to right, longest first). A character no known word starts with stands alone.
// Anything that is not a Chinese character (punctuation, digits, Latin) stays as one run.
// tools/zh-course/breakdown.cjs carries a copy of this for the build tools; keep them in step.

const HAN = /\p{Script=Han}/u;

export function splitZh(text: string, words: Set<string>, maxLen = 6): string[] {
  const chars = [...text];
  const out: string[] = [];
  let i = 0;
  while (i < chars.length) {
    if (!HAN.test(chars[i])) {
      let j = i;
      while (j < chars.length && !HAN.test(chars[j])) j++;
      out.push(chars.slice(i, j).join(''));
      i = j;
      continue;
    }
    let len = Math.min(maxLen, chars.length - i);
    for (; len > 1; len--) {
      const piece = chars.slice(i, i + len);
      if (piece.every((c) => HAN.test(c)) && words.has(piece.join(''))) break;
    }
    out.push(chars.slice(i, i + len).join(''));
    i += len;
  }
  return out;
}

export const isHanPiece = (piece: string) => HAN.test(piece);
