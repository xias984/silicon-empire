// Generates crisp pixel-art PNG icons for the PWA with zero native deps.
// Pure PNG encoding: zlib (Node built-in) + CRC32.
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = join(__dirname, '..', 'public', 'icons');
mkdirSync(OUT, { recursive: true });

// ---------- PNG encoder ----------
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}

function encodePNG(width, height, rgba) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0; // filter: none
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------- 32x32 pixel-art design ----------
const C = {
  bg: [10, 13, 22],
  bg2: [18, 24, 43],
  panel: [26, 34, 59],
  green: [57, 255, 20],
  greenDark: [24, 120, 10],
  amber: [255, 176, 0],
  cyan: [0, 240, 255],
  magenta: [255, 42, 133],
  edge: [42, 51, 82],
};

const N = 32;
function buildArt() {
  const g = Array.from({ length: N }, () => Array(N).fill(C.bg));
  const set = (x, y, c) => {
    if (x >= 0 && y >= 0 && x < N && y < N) g[y][x] = c;
  };
  // subtle grid floor
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) if ((x + y) % 2 === 0 && y > 26) set(x, y, C.bg2);
  // stars
  [[3, 3], [27, 4], [5, 27], [28, 26], [2, 15], [29, 14]].forEach(([x, y]) => set(x, y, C.cyan));
  [[25, 2], [6, 5]].forEach(([x, y]) => set(x, y, C.magenta));
  // chip pins (amber)
  for (let i = 9; i <= 22; i += 3) {
    for (let d = 0; d < 2; d++) {
      set(i, 6 + d, C.amber);
      set(i + 1, 6 + d, C.amber);
      set(i, 24 + d, C.amber);
      set(i + 1, 24 + d, C.amber);
      set(6 + d, i, C.amber);
      set(6 + d, i + 1, C.amber);
      set(24 + d, i, C.amber);
      set(24 + d, i + 1, C.amber);
    }
  }
  // chip body 8..23 with cyan outline and notched corners
  for (let y = 8; y <= 23; y++)
    for (let x = 8; x <= 23; x++) {
      const border = x === 8 || x === 23 || y === 8 || y === 23;
      const corner = (x === 8 || x === 23) && (y === 8 || y === 23);
      if (corner) continue;
      set(x, y, border ? C.cyan : C.panel);
    }
  // magenta orientation dot
  set(9, 9, C.magenta);
  set(10, 9, C.magenta);
  set(9, 10, C.magenta);
  // big "S" glyph (5x7) scaled 2x in neon green with dark shadow
  const S = ['.###.', '#...#', '#....', '.###.', '....#', '#...#', '.###.'];
  const ox = 11;
  const oy = 9;
  for (let r = 0; r < S.length; r++)
    for (let c = 0; c < 5; c++)
      if (S[r][c] === '#')
        for (let dy = 0; dy < 2; dy++)
          for (let dx = 0; dx < 2; dx++) {
            const sx = ox + c * 2 + dx + 1;
            const sy = oy + r * 2 + dy + 1;
            if (sx < 23 && sy < 23) set(sx, sy, C.greenDark); // keep the chip border intact
          }
  for (let r = 0; r < S.length; r++)
    for (let c = 0; c < 5; c++)
      if (S[r][c] === '#')
        for (let dy = 0; dy < 2; dy++)
          for (let dx = 0; dx < 2; dx++) set(ox + c * 2 + dx, oy + r * 2 + dy, C.green);
  return g;
}

function render(size, artFraction) {
  const art = buildArt();
  const scale = Math.max(1, Math.floor((size * artFraction) / N));
  const artSize = scale * N;
  const off = Math.floor((size - artSize) / 2);
  const buf = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const ax = Math.floor((x - off) / scale);
      const ay = Math.floor((y - off) / scale);
      const inside = x >= off && y >= off && ax < N && ay < N;
      const c = inside ? art[ay][ax] : C.bg;
      const i = (y * size + x) * 4;
      buf[i] = c[0];
      buf[i + 1] = c[1];
      buf[i + 2] = c[2];
      buf[i + 3] = 255;
    }
  }
  return encodePNG(size, size, buf);
}

const targets = [
  ['icon-192.png', 192, 1],
  ['icon-512.png', 512, 1],
  ['icon-maskable-192.png', 192, 0.72],
  ['icon-maskable-512.png', 512, 0.72],
  ['apple-touch-icon.png', 180, 0.9],
];

for (const [name, size, frac] of targets) {
  const png = render(size, frac);
  writeFileSync(join(OUT, name), png);
  console.log(`✔ ${name} (${size}x${size}, ${png.length} bytes)`);
}
