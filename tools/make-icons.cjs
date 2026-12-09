// Draws web/public/icon-180.png, icon-192.png and icon-512.png from web/public/icon.svg (the master file).
// Handles what that SVG uses: a background <rect>, and <path> elements with fill, optional stroke and
// stroke-width (round joins), and path commands M L Q C Z in absolute coordinates. Paths are filled
// with the nonzero rule, as browsers do; a stroke widens the shape by half its width.
// Usage: node tools/make-icons.cjs
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const dir = path.join(__dirname, '..', 'web', 'public');
const svg = fs.readFileSync(path.join(dir, 'icon.svg'), 'utf8');
const attr = (tag, name) => (tag.match(new RegExp(`\\s${name}="([^"]*)"`)) ?? [])[1];
const bg = attr(svg.match(/<rect[^>]*>/)[0], 'fill');
const paths = [...svg.matchAll(/<path[^>]*>/g)].map(([tag]) => ({
  d: attr(tag, 'd'),
  fill: attr(tag, 'fill'),
  stroke: Number(attr(tag, 'stroke-width') ?? 0),
}));

/** Contours as point lists, with curves flattened. */
function contours(d) {
  const t = d.match(/[MLQCZ]|-?\d*\.?\d+/g);
  const out = [];
  let cur = null, x = 0, y = 0, i = 0;
  const n = () => Number(t[i++]);
  while (i < t.length) {
    const c = t[i++];
    if (c === 'M') { x = n(); y = n(); cur = [[x, y]]; out.push(cur); }
    else if (c === 'L') { x = n(); y = n(); cur.push([x, y]); }
    else if (c === 'Q') {
      const [x1, y1, x2, y2] = [n(), n(), n(), n()];
      for (let s = 1; s <= 12; s++) { const u = s / 12, v = 1 - u; cur.push([v * v * x + 2 * v * u * x1 + u * u * x2, v * v * y + 2 * v * u * y1 + u * u * y2]); }
      x = x2; y = y2;
    } else if (c === 'C') {
      const [x1, y1, x2, y2, x3, y3] = [n(), n(), n(), n(), n(), n()];
      for (let s = 1; s <= 16; s++) { const u = s / 16, v = 1 - u; cur.push([v ** 3 * x + 3 * v * v * u * x1 + 3 * v * u * u * x2 + u ** 3 * x3, v ** 3 * y + 3 * v * v * u * y1 + 3 * v * u * u * y2 + u ** 3 * y3]); }
      x = x3; y = y3;
    } else if (c !== 'Z') throw new Error('Unsupported path command ' + c);
  }
  return out;
}

/** Fills a path into an N × N mask (1 = inside), nonzero rule, sampling pixel centres. */
function fill(d, N) {
  const k = N / 512;
  const edges = contours(d).flatMap((p) => p.map((a, j) => [a, p[(j + 1) % p.length]]));
  const mask = new Uint8Array(N * N);
  for (let row = 0; row < N; row++) {
    const yy = (row + 0.5) / k;
    const hits = [];
    for (const [[x1, y1], [x2, y2]] of edges)
      if ((y1 <= yy) !== (y2 <= yy)) hits.push([x1 + ((yy - y1) / (y2 - y1)) * (x2 - x1), y2 > y1 ? 1 : -1]);
    hits.sort((a, b) => a[0] - b[0]);
    let wind = 0;
    for (let j = 0; j < hits.length - 1; j++) {
      wind += hits[j][1];
      if (wind === 0) continue;
      const from = Math.max(0, Math.ceil(hits[j][0] * k - 0.5)), to = Math.min(N - 1, Math.floor(hits[j + 1][0] * k - 0.5));
      for (let col = from; col <= to; col++) mask[row * N + col] = 1;
    }
  }
  return mask;
}

/** Squared distance from every pixel to the nearest set pixel (Felzenszwalb & Huttenlocher). */
function distance2(mask, N) {
  const INF = 1e12;
  const f = new Float64Array(N), dOut = new Float64Array(N), v = new Int32Array(N), z = new Float64Array(N + 1);
  const pass = (get, set) => {
    for (let q = 0; q < N; q++) f[q] = get(q);
    let k = 0; v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
    for (let q = 1; q < N; q++) {
      let s;
      while ((s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k])) <= z[k]) k--;
      k++; v[k] = q; z[k] = s; z[k + 1] = Infinity;
    }
    k = 0;
    for (let q = 0; q < N; q++) { while (z[k + 1] < q) k++; dOut[q] = (q - v[k]) ** 2 + f[v[k]]; }
    for (let q = 0; q < N; q++) set(q, dOut[q]);
  };
  const g = new Float64Array(N * N);
  for (let i = 0; i < N * N; i++) g[i] = mask[i] ? 0 : INF;
  for (let x = 0; x < N; x++) pass((q) => g[q * N + x], (q, val) => { g[q * N + x] = val; });
  for (let y = 0; y < N; y++) pass((q) => g[y * N + q], (q, val) => { g[y * N + q] = val; });
  return g;
}

const hex = (h) => [1, 3, 5].map((j) => parseInt(h.slice(j, j + 2), 16));

function render(size, ss = 4) {
  const N = size * ss;
  const idx = new Uint8Array(N * N); // 0 = background, i + 1 = paths[i]
  paths.forEach((p, pi) => {
    let mask = fill(p.d, N);
    if (p.stroke > 0) {
      const r = (p.stroke / 2) * (N / 512), d2 = distance2(mask, N);
      mask = mask.map((_, i) => (d2[i] <= r * r ? 1 : 0));
    }
    for (let i = 0; i < N * N; i++) if (mask[i]) idx[i] = pi + 1;
  });
  const colours = [hex(bg), ...paths.map((p) => hex(p.fill))];
  const raw = Buffer.alloc(size * (1 + size * 3));
  for (let py = 0; py < size; py++) {
    const o = py * (1 + size * 3);
    for (let px = 0; px < size; px++) {
      let r = 0, g = 0, b = 0;
      for (let sy = 0; sy < ss; sy++)
        for (let sx = 0; sx < ss; sx++) {
          const c = colours[idx[(py * ss + sy) * N + px * ss + sx]];
          r += c[0]; g += c[1]; b += c[2];
        }
      const n = ss * ss;
      raw[o + 1 + px * 3] = Math.round(r / n);
      raw[o + 2 + px * 3] = Math.round(g / n);
      raw[o + 3 + px * 3] = Math.round(b / n);
    }
  }
  return png(size, size, raw);
}

const CRC = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let i = 0; i < 8; i++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function crc32(buf) {
  let c = -1;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(w, h, raw) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

for (const n of [180, 192, 512]) {
  fs.writeFileSync(path.join(dir, `icon-${n}.png`), render(n));
  console.log(`icon-${n}.png`);
}
