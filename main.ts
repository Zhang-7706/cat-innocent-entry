// One Image: The Cat Is Innocent.
//
// A haloed cat sits perfectly composed, paws neatly together, eyes
// wide and blameless. Beside it a fish bowl lies tipped on its side,
// and a trail of wet pawprints leads in a neat arc from the bowl
// straight to the cat's front paws. One clue, solved at a glance.
//
// No dependencies: the picture is drawn into a pixel buffer with
// flat shapes (ellipses, triangles, thick lines) and encoded as a
// PNG by hand (zlib deflate + CRC32 from the standard library).
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";

const W = 1024, H = 1024;
type RGB = [number, number, number];
const buf = new Uint8Array(W * H * 3);

function set(x: number, y: number, c: RGB): void {
  x = Math.round(x); y = Math.round(y);
  if (x < 0 || x >= W || y < 0 || y >= H) return;
  const i = (y * W + x) * 3;
  buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2];
}
function rect(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
  for (let y = Math.round(y0); y < y1; y++) for (let x = Math.round(x0); x < x1; x++) set(x, y, c);
}
function ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB): void {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const dx = (x - cx) / rx, dy = (y - cy) / ry;
      if (dx * dx + dy * dy <= 1) set(x, y, c);
    }
}
function ring(cx: number, cy: number, rx: number, ry: number, thick: number, c: RGB): void {
  for (let y = Math.floor(cy - ry - thick); y <= cy + ry + thick; y++)
    for (let x = Math.floor(cx - rx - thick); x <= cx + rx + thick; x++) {
      const dx = (x - cx) / rx, dy = (y - cy) / ry;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (Math.abs(d - 1) * Math.min(rx, ry) <= thick) set(x, y, c);
    }
}
function triangle(x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, c: RGB): void {
  const minX = Math.floor(Math.min(x1, x2, x3)), maxX = Math.ceil(Math.max(x1, x2, x3));
  const minY = Math.floor(Math.min(y1, y2, y3)), maxY = Math.ceil(Math.max(y1, y2, y3));
  const area = (x2 - x1) * (y3 - y1) - (x3 - x1) * (y2 - y1);
  for (let y = minY; y <= maxY; y++)
    for (let x = minX; x <= maxX; x++) {
      const a = ((x2 - x) * (y3 - y) - (x3 - x) * (y2 - y)) / area;
      const b = ((x3 - x) * (y1 - y) - (x1 - x) * (y3 - y)) / area;
      const d = 1 - a - b;
      if (a >= 0 && b >= 0 && d >= 0) set(x, y, c);
    }
}
function line(x1: number, y1: number, x2: number, y2: number, thick: number, c: RGB): void {
  const steps = Math.ceil(Math.hypot(x2 - x1, y2 - y1)) * 2;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    ellipse(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, thick, thick, c);
  }
}
function paw(cx: number, cy: number, s: number, c: RGB): void {
  ellipse(cx, cy, 26 * s, 20 * s, c);
  for (const [dx, dy] of [[-30, -22], [-10, -32], [12, -32], [32, -20]] as const)
    ellipse(cx + dx * s, cy + dy * s, 10 * s, 13 * s, c);
}

const WALL: RGB = [250, 238, 214];
const FLOOR: RGB = [214, 164, 110];
const RUG: RGB = [178, 62, 62];
const CAT: RGB = [245, 166, 66];
const CAT_DARK: RGB = [214, 126, 38];
const CREAM: RGB = [255, 244, 224];
const INK: RGB = [43, 36, 32];
const PINK: RGB = [244, 140, 160];
const GOLD: RGB = [255, 205, 40];
const GLASS: RGB = [168, 216, 234];
const WATER: RGB = [96, 178, 224];
const WET: RGB = [110, 160, 190];

// Room: warm wall, wooden floor, red rug.
rect(0, 0, W, 700, WALL);
rect(0, 700, W, H, FLOOR);
for (let x = 0; x < W; x += 128) rect(x, 700, x + 4, H, [196, 146, 94]);
ellipse(512, 880, 470, 130, RUG);
ellipse(512, 880, 410, 104, [196, 84, 76]);

// Tipped fish bowl on the left, water spilled, fish flopped out.
ellipse(238, 812, 150, 42, WATER); // puddle
ring(250, 742, 118, 96, 13, GLASS); // bowl on its side
ellipse(250, 742, 104, 82, [214, 240, 250]);
ellipse(250, 780, 96, 44, WATER);
ellipse(128, 838, 44, 20, [255, 120, 80]); // the fish, unharmed, annoyed
triangle(166, 838, 204, 812, 204, 864, [255, 120, 80]);
ellipse(108, 830, 6, 6, INK);
line(96, 850, 118, 850, 3, INK);

// Wet pawprint trail: bowl -> arc -> the cat's paws. The whole joke.
const trail: Array<[number, number, number]> = [
  [392, 846, 0.9], [462, 884, 0.95], [540, 896, 1.0],
  [616, 884, 1.0], [678, 852, 1.0],
];
for (const [x, y, s] of trail) paw(x, y, s, WET);

// The cat, sitting at attention on the right. Perfectly innocent.
ellipse(800, 838, 150, 34, [0, 0, 0]); // soft shadow base (overdrawn by rug tones below)
ellipse(800, 838, 150, 34, [170, 70, 64]);
line(916, 820, 972, 700, 26, CAT); // tail curled up
line(972, 700, 950, 640, 24, CAT_DARK);
ellipse(800, 700, 138, 168, CAT); // body
ellipse(800, 740, 84, 118, CREAM); // chest
ellipse(716, 852, 62, 30, CAT); // haunches
ellipse(884, 852, 62, 30, CAT);
rect(752, 760, 786, 872, CAT); // front legs, paws together
rect(814, 760, 848, 872, CAT);
ellipse(769, 876, 30, 16, CREAM);
ellipse(831, 876, 30, 16, CREAM);
paw(769, 884, 0.55, WET); // wet prints ON the paws themselves
paw(831, 884, 0.55, WET);

// Head: ears, wide blameless eyes looking up and away, tiny mouth.
triangle(688, 470, 716, 330, 788, 430, CAT);
triangle(912, 470, 884, 330, 812, 430, CAT);
triangle(706, 448, 722, 366, 768, 424, PINK);
triangle(894, 448, 878, 366, 832, 424, PINK);
ellipse(800, 500, 142, 124, CAT);
for (const dx of [-52, 0, 52]) line(800 + dx, 392, 800 + dx, 430, 7, CAT_DARK); // forehead stripes
ellipse(800, 566, 66, 46, CREAM); // muzzle
ellipse(744, 492, 30, 36, [255, 255, 255]); // eyes, big and round
ellipse(856, 492, 30, 36, [255, 255, 255]);
ellipse(736, 478, 13, 17, INK); // pupils glancing away from the bowl
ellipse(848, 478, 13, 17, INK);
ellipse(731, 471, 4, 5, [255, 255, 255]);
ellipse(843, 471, 4, 5, [255, 255, 255]);
triangle(786, 540, 814, 540, 800, 558, PINK); // nose
line(800, 558, 800, 572, 4, INK);
line(800, 572, 778, 584, 4, INK); // small, prim mouth
line(800, 572, 822, 584, 4, INK);
for (const s of [-1, 1]) { // whiskers, immaculate
  line(800 + s * 60, 548, 800 + s * 168, 532, 3, [190, 170, 150]);
  line(800 + s * 62, 566, 800 + s * 170, 572, 3, [190, 170, 150]);
  line(800 + s * 58, 584, 800 + s * 158, 610, 3, [190, 170, 150]);
}
ellipse(690, 556, 26, 14, [250, 190, 170]); // blush of innocence
ellipse(910, 556, 26, 14, [250, 190, 170]);

// The halo. Case closed.
ring(800, 300, 96, 30, 11, GOLD);
ring(800, 300, 96, 30, 4, [255, 232, 140]);

// --- PNG encoding (truecolor, filter 0 per scanline) ---
const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c;
}
function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = crcTable[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}
const raw = new Uint8Array(H * (1 + W * 3));
for (let y = 0; y < H; y++) raw.set(buf.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
const ihdr = new Uint8Array(13);
const ihdrView = new DataView(ihdr.buffer);
ihdrView.setUint32(0, W);
ihdrView.setUint32(4, H);
ihdr[8] = 8; // bit depth
ihdr[9] = 2; // truecolor
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", new Uint8Array(0)),
]);
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
mkdirSync(outDir, { recursive: true });
writeFileSync(`${outDir}/entry.png`, png);
console.error(`wrote ${outDir}/entry.png (${png.length} bytes)`);
