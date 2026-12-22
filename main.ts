// Mochi on the Night Shift — pure Node, zero dependencies.
// A tired orange tabby cashier at 3 a.m., drawn with a tiny rasterizer
// (rect / ellipse / polygon / thick line / arc + 5x7 bitmap font) at 2x,
// box-downscaled to 1024x1024, encoded as PNG by hand (zlib + CRC32).
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const SS = 2, W = 1024 * SS, H = 1024 * SS;
const px = new Uint8ClampedArray(W * H * 4);
type C = [number, number, number, number?];

function blend(x: number, y: number, c: C) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const a = (c[3] ?? 255) / 255, i = (y * W + x) * 4;
  px[i] = c[0] * a + px[i] * (1 - a);
  px[i + 1] = c[1] * a + px[i + 1] * (1 - a);
  px[i + 2] = c[2] * a + px[i + 2] * (1 - a);
  px[i + 3] = 255;
}
// Fill every pixel in a bbox (1024-space) passing a predicate (1024-space).
function fill(x0: number, y0: number, x1: number, y1: number, c: C,
              test: (x: number, y: number) => boolean) {
  const X0 = Math.max(0, Math.floor(x0 * SS)), X1 = Math.min(W - 1, Math.ceil(x1 * SS));
  const Y0 = Math.max(0, Math.floor(y0 * SS)), Y1 = Math.min(H - 1, Math.ceil(y1 * SS));
  for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++)
    if (test((x + 0.5) / SS, (y + 0.5) / SS)) blend(x, y, c);
}
const rect = (x0: number, y0: number, x1: number, y1: number, c: C) =>
  fill(x0, y0, x1, y1, c, () => true);
function rrect(x0: number, y0: number, x1: number, y1: number, r: number, c: C) {
  fill(x0, y0, x1, y1, c, (x, y) => {
    const dx = Math.max(x0 + r - x, x - (x1 - r), 0);
    const dy = Math.max(y0 + r - y, y - (y1 - r), 0);
    return dx * dx + dy * dy <= r * r;
  });
}
// outline rounded rect drawn as stroke along its path
function rrectStroke(x0: number, y0: number, x1: number, y1: number, r: number, w: number, c: C) {
  line(x0 + r, y0, x1 - r, y0, w, c); line(x0 + r, y1, x1 - r, y1, w, c);
  line(x0, y0 + r, x0, y1 - r, w, c); line(x1, y0 + r, x1, y1 - r, w, c);
  arc(x0 + r, y0 + r, r, 180, 270, w, c); arc(x1 - r, y0 + r, r, 270, 360, w, c);
  arc(x1 - r, y1 - r, r, 0, 90, w, c); arc(x0 + r, y1 - r, r, 90, 180, w, c);
}
function ellipse(cx: number, cy: number, rx: number, ry: number, c: C,
                 clip?: (x: number, y: number) => boolean) {
  fill(cx - rx, cy - ry, cx + rx, cy + ry, c, (x, y) =>
    ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1 && (!clip || clip(x, y)));
}
const circle = (cx: number, cy: number, r: number, c: C) => ellipse(cx, cy, r, r, c);
function ellipseStroke(cx: number, cy: number, rx: number, ry: number, w: number, c: C) {
  fill(cx - rx - w, cy - ry - w, cx + rx + w, cy + ry + w, c, (x, y) => {
    const d = Math.sqrt(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2);
    return Math.abs(d - 1) * Math.min(rx, ry) <= w / 2;
  });
}
function poly(pts: number[], c: C) {
  const xs = pts.filter((_, i) => i % 2 === 0), ys = pts.filter((_, i) => i % 2 === 1);
  fill(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), c, (x, y) => {
    let inside = false;
    for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) {
      const xi = pts[i], yi = pts[i + 1], xj = pts[j], yj = pts[j + 1];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  });
}
function line(x0: number, y0: number, x1: number, y1: number, w: number, c: C) {
  const dx = x1 - x0, dy = y1 - y0, len2 = dx * dx + dy * dy || 1;
  fill(Math.min(x0, x1) - w, Math.min(y0, y1) - w, Math.max(x0, x1) + w, Math.max(y0, y1) + w, c,
    (x, y) => {
      const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / len2));
      return (x - x0 - t * dx) ** 2 + (y - y0 - t * dy) ** 2 <= (w / 2) ** 2;
    });
}
// arc in degrees, 0 = east, going clockwise (screen coords)
function arc(cx: number, cy: number, r: number, a0: number, a1: number, w: number, c: C) {
  const steps = Math.max(8, Math.ceil(Math.abs(a1 - a0) * r / 4));
  for (let i = 0; i <= steps; i++) {
    const a = ((a0 + (a1 - a0) * i / steps) * Math.PI) / 180;
    circle(cx + r * Math.cos(a), cy + r * Math.sin(a), w / 2, c);
  }
}

// ---------- 5x7 bitmap font ----------
const GLYPH: Record<string, string[]> = {
  A: ["01110","10001","10001","11111","10001","10001","10001"],
  C: ["01110","10001","10000","10000","10000","10001","01110"],
  E: ["11111","10000","10000","11110","10000","10000","11111"],
  F: ["11111","10000","10000","11110","10000","10000","10000"],
  G: ["01110","10001","10000","10111","10001","10001","01111"],
  H: ["10001","10001","10001","11111","10001","10001","10001"],
  I: ["01110","00100","00100","00100","00100","00100","01110"],
  K: ["10001","10010","10100","11000","10100","10010","10001"],
  L: ["10000","10000","10000","10000","10000","10000","11111"],
  M: ["10001","11011","10101","10101","10001","10001","10001"],
  N: ["10001","11001","10101","10011","10001","10001","10001"],
  O: ["01110","10001","10001","10001","10001","10001","01110"],
  P: ["11110","10001","10001","11110","10000","10000","10000"],
  S: ["01111","10000","10000","01110","00001","00001","11110"],
  T: ["11111","00100","00100","00100","00100","00100","00100"],
  U: ["10001","10001","10001","10001","10001","10001","01110"],
  X: ["10001","01010","00100","00100","00100","01010","10001"],
  Y: ["10001","01010","00100","00100","00100","00100","00100"],
  Z: ["11111","00001","00010","00100","01000","10000","11111"],
  "0": ["01110","10001","10011","10101","11001","10001","01110"],
  "1": ["00100","01100","00100","00100","00100","00100","01110"],
  "2": ["01110","10001","00001","00110","01000","10000","11111"],
  "3": ["11110","00001","00001","01110","00001","00001","11110"],
  "4": ["00010","00110","01010","10010","11111","00010","00010"],
  ".": ["00000","00000","00000","00000","00000","01100","01100"],
  " ": ["00000","00000","00000","00000","00000","00000","00000"],
};
function text(cx: number, cy: number, s: string, scale: number, c: C) {
  const w = s.length * 6 * scale - scale, x0 = cx - w / 2, y0 = cy - 3.5 * scale;
  [...s.toUpperCase()].forEach((ch, n) => {
    const g = GLYPH[ch] || GLYPH[" "];
    g.forEach((row, ry) => [...row].forEach((bit, rx) => {
      if (bit === "1") rect(x0 + (n * 6 + rx) * scale, y0 + ry * scale,
                            x0 + (n * 6 + rx + 1) * scale, y0 + (ry + 1) * scale, c);
    }));
  });
}

// ---------- palette ----------
const FUR: C = [242, 150, 64], FUR_D: C = [206, 112, 40], CREAM: C = [255, 238, 214];
const TEAL: C = [20, 128, 128], TEAL_D: C = [16, 104, 104], INK: C = [30, 40, 54];

// ---------- background: night wall, floor, fluorescent light ----------
rect(0, 0, 1024, 1024, [18, 38, 52]);
for (let y = 0; y < 780; y += 4) {
  const t = y / 780;
  rect(0, y, 1024, y + 4, [22 + 14 * t, 52 + 20 * t, 72 + 22 * t]);
}
rect(0, 780, 1024, 1024, [38, 44, 54]);
for (let x = -200; x < 1200; x += 128) line(x, 1024, x + 90, 780, 3, [52, 60, 72]);
line(0, 780, 1024, 780, 4, [70, 84, 98]);
[46, 30, 18].forEach((a, i) =>
  poly([300 - i * 60, 58, 724 + i * 60, 58, 880 + i * 40, 620, 144 - i * 40, 620],
       [255, 246, 200, a]));
rrect(262, 26, 762, 58, 16, [240, 248, 235]);
rrect(282, 36, 742, 48, 6, [255, 255, 250]);

// ---------- snack shelves ----------
const SNACK: C[] = [[232,84,84],[245,166,35],[80,190,120],[70,140,230],
                    [200,110,220],[240,220,90],[240,120,160],[90,200,210]];
function shelf(x0: number, x1: number, seed: number) {
  rrect(x0, 150, x1, 700, 10, [28, 58, 76]);
  for (let row = 0; row < 4; row++) {
    const y = 196 + row * 128, bw = (x1 - x0 - 36) / 5;
    rect(x0 + 8, y + 78, x1 - 8, y + 90, [150, 170, 185]);
    for (let i = 0; i < 5; i++) {
      const bx = x0 + 18 + i * bw;
      rrect(bx, y, bx + bw - 10, y + 78, 6, SNACK[(seed + row * 3 + i * 2) % 8]);
      rect(bx, y + 26, bx + bw - 10, y + 44, [255, 255, 255, 120]);
      ellipse(bx + bw / 2 - 5, y + 60, 11, 10, [255, 255, 255, 170]);
    }
  }
}
shelf(28, 252, 0);
shelf(772, 996, 3);

// ---------- OPEN sign + clock at 3:00 ----------
line(512, 58, 512, 96, 4, [160, 175, 190]);
rrect(388, 96, 636, 152, 14, [16, 34, 48]);
rrectStroke(388, 96, 636, 152, 14, 4, [255, 196, 64]);
text(512, 124, "OPEN 24 H", 4.0, [255, 214, 110]);
circle(512, 232, 52, [245, 247, 240]);
ellipseStroke(512, 232, 52, 52, 6, [40, 52, 66]);
for (let k = 0; k < 12; k++) {
  const a = (k * Math.PI) / 6;
  line(512 + 40 * Math.sin(a), 232 - 40 * Math.cos(a),
       512 + 46 * Math.sin(a), 232 - 46 * Math.cos(a), 3, [90, 105, 120]);
}
line(512, 232, 546, 232, 7, INK);   // hour hand -> 3
line(512, 232, 512, 190, 5, INK);   // minute hand -> 12
circle(512, 232, 6, [220, 70, 70]);

// ---------- the cat ----------
arc(798, 600, 74, -70, 120, 34, FUR);              // tail curling up
arc(798, 600, 74, -52, -28, 34, FUR_D);            // tail stripe
ellipse(512, 670, 160, 150, FUR);                  // body
ellipse(512, 670, 160, 150, TEAL, (_x, y) => y > 600);   // uniform vest
poly([458, 596, 566, 596, 512, 706], CREAM);       // shirt V
poly([490, 602, 534, 602, 512, 676], [214, 64, 84]);     // tiny tie
rrect(386, 618, 472, 662, 8, [255, 252, 240]);     // name tag
rrectStroke(386, 618, 472, 662, 8, 3, [20, 100, 100]);
text(429, 634, "MOCHI", 2.1, [24, 70, 80]);
text(429, 652, "STAFF", 1.4, [150, 90, 40]);

poly([326, 414, 382, 238, 458, 384], FUR);         // ears, symmetric, clear of cap
poly([698, 414, 642, 238, 566, 384], FUR);
poly([352, 392, 388, 282, 432, 378], [250, 178, 178]);
poly([672, 392, 636, 282, 592, 378], [250, 178, 178]);
ellipse(512, 485, 170, 155, FUR);                  // head
for (const dx of [-52, 0, 52])                     // forehead stripes
  line(512 + dx, 344, 512 + dx * 0.8, 396, 13, FUR_D);
for (const [sx, sgn] of [[356, 1], [668, -1]] as const) {    // cheek stripes
  line(sx, 470, sx + 44 * sgn, 486, 10, FUR_D);
  line(sx, 512, sx + 40 * sgn, 518, 10, FUR_D);
}
ellipse(512, 559, 84, 59, CREAM);                  // muzzle
for (const ex of [446, 578]) {                     // tired half-lidded eyes
  ellipse(ex, 474, 34, 26, [255, 255, 255]);
  ellipse(ex + 10, 477, 16, 19, [46, 34, 28]);     // pupil, side glance
  circle(ex + 17, 468, 5, [255, 255, 255]);
  ellipse(ex, 469, 36, 33, FUR, (_x, y) => y < 470);       // heavy lid
  line(ex - 36, 470, ex + 36, 470, 5, FUR_D);      // lid line
  arc(ex, 498, 27, 25, 155, 4, [196, 128, 76, 200]);  // eye bag
}
poly([494, 528, 530, 528, 512, 548], [232, 110, 130]);     // nose
line(512, 548, 512, 560, 5, [150, 90, 60]);
line(478, 572, 546, 572, 6, [150, 90, 60]);        // flat unimpressed mouth
for (const sgn of [-1, 1])                         // drooping whiskers
  for (const dy of [-8, 12, 32])
    line(512 + 62 * sgn, 540 + dy, 512 + 178 * sgn, 528 + dy * 2, 4, [255, 244, 224, 200]);
// little uniform cap
ellipse(512, 338, 88, 70, TEAL, (_x, y) => y < 338);
rrect(408, 330, 616, 362, 14, TEAL_D);
ellipse(512, 308, 24, 22, [255, 214, 110]);
text(512, 308, "24", 3, [120, 70, 10]);

// ---------- counter ----------
rect(96, 742, 928, 1024, [24, 96, 110]);
rect(72, 706, 952, 756, [238, 226, 205]);
rect(72, 742, 952, 756, [206, 190, 160]);
for (let x = 150; x < 830; x += 128)
  rrectStroke(x, 800, x + 96, 960, 10, 5, [16, 74, 88]);
text(512, 888, "THANK YOU . COME AGAIN", 2.9, [190, 228, 228]);

// ---------- till ----------
rrect(150, 600, 330, 716, 12, [52, 62, 76]);
rrect(158, 516, 322, 624, 10, [40, 50, 64]);
rrect(172, 530, 308, 610, 6, [150, 240, 190]);
text(240, 556, "TUNA X1", 2.6, [16, 70, 44]);
text(240, 590, "TOTAL 3.00", 2.0, [16, 70, 44]);
for (let r = 0; r < 2; r++) for (let c = 0; c < 5; c++)
  rrect(172 + c * 30, 648 + r * 30, 194 + c * 30, 668 + r * 30, 4, [210, 220, 230]);

// ---------- scanner + tuna can ----------
rrect(648, 690, 812, 722, 8, [52, 62, 76]);
rrect(664, 696, 796, 714, 6, [255, 90, 90]);
[150, 90, 45].forEach((a, i) =>
  poly([730, 700, 684 - i * 18, 600, 776 + i * 18, 600], [255, 70, 70, a]));
rrect(676, 596, 788, 668, 10, [120, 190, 225]);   // can
ellipse(732, 600, 56, 16, [214, 228, 236]);
ellipseStroke(732, 600, 56, 16, 4, [150, 170, 185]);
rect(676, 626, 788, 652, [255, 255, 255]);
for (let i = 0; i < 9; i++) {                      // barcode
  const bx = 692 + i * 10;
  rect(bx, 630, bx + (i % 2 ? 3 : 5), 648, [30, 34, 40]);
}
text(745, 612, "TUNA", 2.3, [24, 80, 110]);
[90, 50].forEach((a, i) => {                       // beam glow around can
  poly([730, 706, 664 - i * 22, 600, 700, 600], [255, 70, 70, a]);
  poly([730, 706, 796 + i * 22, 600, 764, 600], [255, 70, 70, a]);
});
line(676, 668, 788, 668, 5, [255, 80, 80]);

// ---------- paws ----------
ellipse(404, 702, 48, 34, FUR);                    // left paw on counter
for (let i = 0; i < 3; i++) line(382 + i * 24, 700, 382 + i * 24, 724, 5, FUR_D);
line(606, 636, 674, 594, 58, FUR);                 // right arm
ellipse(678, 588, 40, 27, FUR);                    // right paw ON the can's top edge
for (let i = 0; i < 3; i++) line(660 + i * 18, 596, 660 + i * 18, 614, 5, FUR_D);

// ---------- coffee + service bell + zzz ----------
poly([846, 648, 906, 648, 896, 720, 856, 720], [255, 252, 246]);
rect(848, 662, 904, 686, [214, 64, 84]);
rrect(842, 638, 910, 652, 6, [120, 84, 60]);
for (const dx of [-14, 14]) {                      // wavy steam
  line(876 + dx, 632, 866 + dx, 612, 6, [255, 255, 255, 170]);
  line(866 + dx, 612, 886 + dx, 594, 6, [255, 255, 255, 170]);
  line(886 + dx, 594, 874 + dx, 574, 6, [255, 255, 255, 140]);
}
ellipse(138, 692, 30, 24, [255, 204, 92], (_x, y) => y < 692);   // bell dome
circle(138, 664, 8, [255, 204, 92]);
rect(102, 706, 174, 716, [180, 140, 60]);
text(692, 318, "Z", 4, [190, 220, 245]);
text(728, 272, "Z", 5.4, [190, 220, 245]);
text(762, 222, "Z", 6.8, [190, 220, 245]);

// ---------- downscale 2x -> 1024 and encode PNG ----------
const raw = Buffer.alloc(1024 * (1 + 1024 * 3));
for (let y = 0; y < 1024; y++) {
  const row = y * (1 + 1024 * 3);
  raw[row] = 0; // filter: none
  for (let x = 0; x < 1024; x++) {
    const o = row + 1 + x * 3;
    for (let ch = 0; ch < 3; ch++) {
      let s = 0;
      for (let dy = 0; dy < SS; dy++) for (let dx = 0; dx < SS; dx++)
        s += px[((y * SS + dy) * W + x * SS + dx) * 4 + ch];
      raw[o + ch] = Math.round(s / (SS * SS));
    }
  }
}
const CRC = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  let crc = 0xffffffff;
  for (const b of body) crc = CRC[(crc ^ b) & 0xff] ^ (crc >>> 8);
  const tail = Buffer.alloc(4); tail.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
  return Buffer.concat([len, body, tail]);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(1024, 0); ihdr.writeUInt32BE(1024, 4);
ihdr[8] = 8; ihdr[9] = 2; // 8-bit RGB
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "entry.png"), png);
console.log("wrote", join(outDir, "entry.png"), png.length, "bytes");
