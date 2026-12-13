// "The Cat Is Innocent" — a single-image entry.
//
// The scene tells the whole story without words: a ginger cat sits
// bolt upright wearing a golden halo, paws placed neatly side by
// side, eyes round and guileless. Next to it a fish bowl has been
// knocked onto its side, the fish flopped out onto the rug, and a
// trail of wet pawprints curves from the spill directly to the
// cat's own damp front paws. Verdict: obviously innocent.
//
// Everything is painted by hand into an RGB pixel buffer using a
// handful of flat-shape primitives (filled ellipses, rings,
// triangles, thick strokes). The PNG container is also assembled
// manually — signature, IHDR, one deflated IDAT, IEND — using only
// node:zlib and node:fs, so the entry has zero dependencies.

import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";

const SIDE = 1024;
type Colour = readonly [number, number, number];

// The canvas: SIDE x SIDE pixels, three bytes (R, G, B) apiece.
const pixels = new Uint8Array(SIDE * SIDE * 3);

function plot(px: number, py: number, colour: Colour): void {
  const ix = Math.round(px);
  const iy = Math.round(py);
  if (ix < 0 || ix >= SIDE || iy < 0 || iy >= SIDE) return;
  const offset = (iy * SIDE + ix) * 3;
  pixels[offset] = colour[0];
  pixels[offset + 1] = colour[1];
  pixels[offset + 2] = colour[2];
}

function fillRect(
  left: number,
  top: number,
  right: number,
  bottom: number,
  colour: Colour,
): void {
  for (let y = Math.round(top); y < bottom; y++) {
    for (let x = Math.round(left); x < right; x++) plot(x, y, colour);
  }
}

function fillEllipse(
  cx: number,
  cy: number,
  radiusX: number,
  radiusY: number,
  colour: Colour,
): void {
  for (let y = Math.floor(cy - radiusY); y <= cy + radiusY; y++) {
    for (let x = Math.floor(cx - radiusX); x <= cx + radiusX; x++) {
      const nx = (x - cx) / radiusX;
      const ny = (y - cy) / radiusY;
      if (nx * nx + ny * ny <= 1) plot(x, y, colour);
    }
  }
}

// An elliptical outline: pixels whose normalised distance from the
// centre sits within `thickness` of the rim.
function strokeEllipse(
  cx: number,
  cy: number,
  radiusX: number,
  radiusY: number,
  thickness: number,
  colour: Colour,
): void {
  for (let y = Math.floor(cy - radiusY - thickness); y <= cy + radiusY + thickness; y++) {
    for (let x = Math.floor(cx - radiusX - thickness); x <= cx + radiusX + thickness; x++) {
      const nx = (x - cx) / radiusX;
      const ny = (y - cy) / radiusY;
      const dist = Math.sqrt(nx * nx + ny * ny);
      if (Math.abs(dist - 1) * Math.min(radiusX, radiusY) <= thickness) {
        plot(x, y, colour);
      }
    }
  }
}

type Point = readonly [number, number];

// Barycentric fill: a pixel belongs to the triangle when all three
// barycentric weights are non-negative.
function fillTriangle(a: Point, b: Point, c: Point, colour: Colour): void {
  const [x1, y1] = a;
  const [x2, y2] = b;
  const [x3, y3] = c;
  const minX = Math.floor(Math.min(x1, x2, x3));
  const maxX = Math.ceil(Math.max(x1, x2, x3));
  const minY = Math.floor(Math.min(y1, y2, y3));
  const maxY = Math.ceil(Math.max(y1, y2, y3));
  const signedArea = (x2 - x1) * (y3 - y1) - (x3 - x1) * (y2 - y1);
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const wa = ((x2 - x) * (y3 - y) - (x3 - x) * (y2 - y)) / signedArea;
      const wb = ((x3 - x) * (y1 - y) - (x1 - x) * (y3 - y)) / signedArea;
      const wc = 1 - wa - wb;
      if (wa >= 0 && wb >= 0 && wc >= 0) plot(x, y, colour);
    }
  }
}

// A thick stroke is just a row of overlapping discs marched along
// the segment in small steps.
function strokeLine(
  from: Point,
  to: Point,
  thickness: number,
  colour: Colour,
): void {
  const [x1, y1] = from;
  const [x2, y2] = to;
  const steps = Math.ceil(Math.hypot(x2 - x1, y2 - y1)) * 2;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    fillEllipse(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, thickness, thickness, colour);
  }
}

// One pawprint: a broad pad with four toe beans arched above it.
const TOE_OFFSETS: ReadonlyArray<Point> = [
  [-30, -22],
  [-10, -32],
  [12, -32],
  [32, -20],
];

function pawprint(cx: number, cy: number, scale: number, colour: Colour): void {
  fillEllipse(cx, cy, 26 * scale, 20 * scale, colour);
  for (const [dx, dy] of TOE_OFFSETS) {
    fillEllipse(cx + dx * scale, cy + dy * scale, 10 * scale, 13 * scale, colour);
  }
}

// Palette.
const paint = {
  wall: [250, 238, 214],
  floor: [214, 164, 110],
  floorSeam: [196, 146, 94],
  rugOuter: [178, 62, 62],
  rugInner: [196, 84, 76],
  rugShadow: [170, 70, 64],
  ginger: [245, 166, 66],
  gingerShade: [214, 126, 38],
  cream: [255, 244, 224],
  ink: [43, 36, 32],
  pink: [244, 140, 160],
  blush: [250, 190, 170],
  haloGold: [255, 205, 40],
  haloShine: [255, 232, 140],
  glass: [168, 216, 234],
  glassPale: [214, 240, 250],
  water: [96, 178, 224],
  wetPrint: [110, 160, 190],
  fishOrange: [255, 120, 80],
  white: [255, 255, 255],
  whisker: [190, 170, 150],
  black: [0, 0, 0],
} satisfies Record<string, Colour>;

function paintRoom(): void {
  // Warm wall above, plank floor below, seams every 128 pixels.
  fillRect(0, 0, SIDE, 700, paint.wall);
  fillRect(0, 700, SIDE, SIDE, paint.floor);
  for (let x = 0; x < SIDE; x += 128) {
    fillRect(x, 700, x + 4, SIDE, paint.floorSeam);
  }
  // The red rug the drama plays out on.
  fillEllipse(512, 880, 470, 130, paint.rugOuter);
  fillEllipse(512, 880, 410, 104, paint.rugInner);
}

function paintSpill(): void {
  // Puddle first, then the bowl lying on its side over it.
  fillEllipse(238, 812, 150, 42, paint.water);
  strokeEllipse(250, 742, 118, 96, 13, paint.glass);
  fillEllipse(250, 742, 104, 82, paint.glassPale);
  fillEllipse(250, 780, 96, 44, paint.water);
  // The former resident: flopped out, unharmed, deeply unimpressed.
  fillEllipse(128, 838, 44, 20, paint.fishOrange);
  fillTriangle([166, 838], [204, 812], [204, 864], paint.fishOrange);
  fillEllipse(108, 830, 6, 6, paint.ink);
  strokeLine([96, 850], [118, 850], 3, paint.ink);
}

function paintEvidence(): void {
  // The incriminating trail arcs from the bowl to the suspect.
  const prints: ReadonlyArray<readonly [number, number, number]> = [
    [392, 846, 0.9],
    [462, 884, 0.95],
    [540, 896, 1.0],
    [616, 884, 1.0],
    [678, 852, 1.0],
  ];
  for (const [x, y, scale] of prints) pawprint(x, y, scale, paint.wetPrint);
}

function paintCatBody(): void {
  // Grounding shadow, immediately softened back to rug tones.
  fillEllipse(800, 838, 150, 34, paint.black);
  fillEllipse(800, 838, 150, 34, paint.rugShadow);
  // Tail curling up behind, darker tip.
  strokeLine([916, 820], [972, 700], 26, paint.ginger);
  strokeLine([972, 700], [950, 640], 24, paint.gingerShade);
  // Seated body with a cream chest bib.
  fillEllipse(800, 700, 138, 168, paint.ginger);
  fillEllipse(800, 740, 84, 118, paint.cream);
  // Haunches either side.
  fillEllipse(716, 852, 62, 30, paint.ginger);
  fillEllipse(884, 852, 62, 30, paint.ginger);
  // Front legs held primly together, cream paws at the base.
  fillRect(752, 760, 786, 872, paint.ginger);
  fillRect(814, 760, 848, 872, paint.ginger);
  fillEllipse(769, 876, 30, 16, paint.cream);
  fillEllipse(831, 876, 30, 16, paint.cream);
  // …and the paws themselves are wet. Coincidence, surely.
  pawprint(769, 884, 0.55, paint.wetPrint);
  pawprint(831, 884, 0.55, paint.wetPrint);
}

function paintCatHead(): void {
  // Ears up, pink inners showing.
  fillTriangle([688, 470], [716, 330], [788, 430], paint.ginger);
  fillTriangle([912, 470], [884, 330], [812, 430], paint.ginger);
  fillTriangle([706, 448], [722, 366], [768, 424], paint.pink);
  fillTriangle([894, 448], [878, 366], [832, 424], paint.pink);
  fillEllipse(800, 500, 142, 124, paint.ginger);
  // Three short forehead stripes.
  for (const dx of [-52, 0, 52]) {
    strokeLine([800 + dx, 392], [800 + dx, 430], 7, paint.gingerShade);
  }
  fillEllipse(800, 566, 66, 46, paint.cream);
  // Enormous round eyes; pupils glance pointedly away from the bowl.
  fillEllipse(744, 492, 30, 36, paint.white);
  fillEllipse(856, 492, 30, 36, paint.white);
  fillEllipse(736, 478, 13, 17, paint.ink);
  fillEllipse(848, 478, 13, 17, paint.ink);
  fillEllipse(731, 471, 4, 5, paint.white);
  fillEllipse(843, 471, 4, 5, paint.white);
  // Pink nose, tiny prim mouth.
  fillTriangle([786, 540], [814, 540], [800, 558], paint.pink);
  strokeLine([800, 558], [800, 572], 4, paint.ink);
  strokeLine([800, 572], [778, 584], 4, paint.ink);
  strokeLine([800, 572], [822, 584], 4, paint.ink);
  // Whiskers: immaculate, as if nothing happened.
  for (const side of [-1, 1]) {
    strokeLine([800 + side * 60, 548], [800 + side * 168, 532], 3, paint.whisker);
    strokeLine([800 + side * 62, 566], [800 + side * 170, 572], 3, paint.whisker);
    strokeLine([800 + side * 58, 584], [800 + side * 158, 610], 3, paint.whisker);
  }
  // The blush of total innocence.
  fillEllipse(690, 556, 26, 14, paint.blush);
  fillEllipse(910, 556, 26, 14, paint.blush);
}

function paintHalo(): void {
  // Exhibit A for the defence.
  strokeEllipse(800, 300, 96, 30, 11, paint.haloGold);
  strokeEllipse(800, 300, 96, 30, 4, paint.haloShine);
}

paintRoom();
paintSpill();
paintEvidence();
paintCatBody();
paintCatHead();
paintHalo();

// --- PNG encoding -------------------------------------------------
// Truecolor (colour type 2), 8 bits per channel, filter byte 0 at
// the head of every scanline, single IDAT at maximum deflate level.

const CRC_POLYNOMIAL = 0xedb88320;
const crcLookup = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let value = n;
  for (let bit = 0; bit < 8; bit++) {
    value = value & 1 ? CRC_POLYNOMIAL ^ (value >>> 1) : value >>> 1;
  }
  crcLookup[n] = value;
}

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = crcLookup[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

// Chunk layout: 4-byte length, 4-byte type, payload, 4-byte CRC
// computed over type + payload.
function pngChunk(type: string, payload: Uint8Array): Uint8Array {
  const chunk = new Uint8Array(12 + payload.length);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, payload.length);
  for (let i = 0; i < 4; i++) chunk[4 + i] = type.charCodeAt(i);
  chunk.set(payload, 8);
  view.setUint32(8 + payload.length, crc32(chunk.subarray(4, 8 + payload.length)));
  return chunk;
}

function encodePng(): Buffer {
  const stride = 1 + SIDE * 3;
  const scanlines = new Uint8Array(SIDE * stride);
  for (let y = 0; y < SIDE; y++) {
    scanlines.set(pixels.subarray(y * SIDE * 3, (y + 1) * SIDE * 3), y * stride + 1);
  }
  const header = new Uint8Array(13);
  const headerView = new DataView(header.buffer);
  headerView.setUint32(0, SIDE);
  headerView.setUint32(4, SIDE);
  header[8] = 8; // bit depth
  header[9] = 2; // colour type: truecolor RGB
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), // PNG signature
    pngChunk("IHDR", header),
    pngChunk("IDAT", deflateSync(scanlines, { level: 9 })),
    pngChunk("IEND", new Uint8Array(0)),
  ]);
}

// The grader mounts its output directory and points
// MAKEFUN_OUTPUT_DIR at it; /output is the documented fallback.
function deliver(pngBytes: Buffer): void {
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  mkdirSync(outputDir, { recursive: true });
  writeFileSync(`${outputDir}/entry.png`, pngBytes);
  console.error(`wrote ${outputDir}/entry.png (${pngBytes.length} bytes)`);
}

deliver(encodePng());
