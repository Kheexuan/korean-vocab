// Draws the app icon (a red/blue taegeuk-style circle on cream) as PNG files with no
// dependencies. Run once: node tools/make-icons.mjs
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const c = Buffer.alloc(4);
  c.writeUInt32BE(crc(td));
  return Buffer.concat([len, td, c]);
};

function png(size) {
  const cream = [246, 243, 238], red = [205, 46, 58], blue = [0, 71, 160];
  const rows = [];
  const R = size * 0.34, cx = size / 2, cy = size / 2;
  for (let y = 0; y < size; y++) {
    const row = Buffer.alloc(1 + size * 3);
    for (let x = 0; x < size; x++) {
      // Supersample 4x for smooth edges.
      let acc = [0, 0, 0];
      for (let sy = 0; sy < 2; sy++) for (let sx = 0; sx < 2; sx++) {
        const px = x + (sx + 0.5) / 2 - cx, py = y + (sy + 0.5) / 2 - cy;
        let col = cream;
        if (px * px + py * py <= R * R) {
          // Upper half red, lower half blue, with the two small circles forming the S-curve.
          const upper = py < 0;
          const inLeftSmall = (px + R / 2) ** 2 + py ** 2 <= (R / 2) ** 2;
          const inRightSmall = (px - R / 2) ** 2 + py ** 2 <= (R / 2) ** 2;
          col = inLeftSmall ? red : inRightSmall ? blue : upper ? red : blue;
        }
        acc = acc.map((v, i) => v + col[i] / 4);
      }
      row.set(acc.map(Math.round), 1 + x * 3);
    }
    rows.push(row);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(Buffer.concat(rows))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

for (const size of [180, 192, 512]) {
  writeFileSync(new URL(`../web/public/icon-${size}.png`, import.meta.url), png(size));
}
console.log('Wrote web/public/icon-180.png, icon-192.png, icon-512.png');
