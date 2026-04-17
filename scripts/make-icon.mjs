// Generates public/icon.ico — a bright white-on-blue "ES" badge icon
// Run: node scripts/make-icon.mjs

import { Jimp } from 'jimp';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.join(__dirname, '..', 'public');
const ICO_PATH = path.join(OUT_DIR, 'icon.ico');
const PNG_PATH = path.join(OUT_DIR, 'icon.png');

const SIZES = [256, 128, 64, 48, 32, 16];

// Colors (RGBA as 32-bit int, big-endian: RRGGBBAA)
const BLUE   = 0x2563EBFF; // primary blue background
const WHITE  = 0xFFFFFFFF; // white foreground / letter pixels
const TRANSP = 0x00000000;

function hex(color) {
  return {
    r: (color >>> 24) & 0xff,
    g: (color >>> 16) & 0xff,
    b: (color >>>  8) & 0xff,
    a: (color >>>  0) & 0xff,
  };
}

/** Draw a filled rounded rectangle onto img */
function fillRoundRect(img, x0, y0, w, h, r, color) {
  const { r: cr, g: cg, b: cb, a: ca } = hex(color);
  const x1 = x0 + w - 1;
  const y1 = y0 + h - 1;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      // distance to nearest corner center
      const cx = x < x0 + r ? x0 + r : x > x1 - r ? x1 - r : x;
      const cy = y < y0 + r ? y0 + r : y > y1 - r ? y1 - r : y;
      const dx = x - cx, dy = y - cy;
      if (dx * dx + dy * dy <= r * r) {
        const idx = (y * img.bitmap.width + x) * 4;
        img.bitmap.data[idx]     = cr;
        img.bitmap.data[idx + 1] = cg;
        img.bitmap.data[idx + 2] = cb;
        img.bitmap.data[idx + 3] = ca;
      }
    }
  }
}

/** Draw a thick horizontal bar (for letter strokes) */
function hBar(img, x, y, w, h, color) {
  fillRoundRect(img, x, y, w, h, Math.floor(h / 2), color);
}

/** Draw a thick vertical bar */
function vBar(img, x, y, w, h, color) {
  fillRoundRect(img, x, y, w, h, Math.floor(w / 2), color);
}

/**
 * Draw block-letter "ES" centered in a square canvas of `size`.
 * Letters are drawn as thick rounded strokes on a blue rounded-square background.
 */
async function makeFrame(size) {
  const img = new Jimp({ width: size, height: size, color: TRANSP });

  // Background: blue rounded square with ~15% corner radius
  const pad  = Math.round(size * 0.04);
  const r    = Math.round(size * 0.18);
  fillRoundRect(img, pad, pad, size - pad * 2, size - pad * 2, r, BLUE);

  // Letter area: two letters side-by-side
  const s = Math.round(size * 0.16);   // stroke width
  const lh = Math.round(size * 0.52);  // letter height
  const lw = Math.round(size * 0.26);  // letter width
  const gap = Math.round(size * 0.06); // gap between letters
  const totalW = lw * 2 + gap;
  const lx = Math.round((size - totalW) / 2); // left edge of "E"
  const ly = Math.round((size - lh) / 2);     // top edge of letters

  // ── Letter E ──
  const ex = lx;
  vBar(img, ex,              ly,              s, lh,           WHITE); // spine
  hBar(img, ex,              ly,              lw, s,            WHITE); // top
  hBar(img, ex,              ly + (lh-s)/2,   lw * 0.8, s,    WHITE); // mid (slightly shorter)
  hBar(img, ex,              ly + lh - s,     lw, s,           WHITE); // bottom

  // ── Letter S ──
  const sx = lx + lw + gap;
  const sh = Math.round(lh / 2); // half height for S curves
  hBar(img, sx,              ly,              lw, s,            WHITE); // top bar
  vBar(img, sx,              ly,              s,  sh,           WHITE); // top-left spine
  hBar(img, sx,              ly + sh - s,     lw, s,            WHITE); // mid bar
  vBar(img, sx + lw - s,     ly + sh,         s,  sh,          WHITE); // bottom-right spine
  hBar(img, sx,              ly + lh - s,     lw, s,            WHITE); // bottom bar

  return img;
}

function buildIco(frames) {
  const count = frames.length;
  const headerSize = 6;
  const dirEntrySize = 16;
  const dirSize = headerSize + dirEntrySize * count;

  let offset = dirSize;
  const entries = frames.map(({ size, png }) => {
    const entry = { size, png, offset };
    offset += png.length;
    return entry;
  });

  const buf = Buffer.alloc(offset);
  buf.writeUInt16LE(0, 0);
  buf.writeUInt16LE(1, 2);
  buf.writeUInt16LE(count, 4);

  entries.forEach(({ size, png, offset: imgOffset }, i) => {
    const base = headerSize + i * dirEntrySize;
    buf.writeUInt8(size === 256 ? 0 : size, base);
    buf.writeUInt8(size === 256 ? 0 : size, base + 1);
    buf.writeUInt8(0, base + 2);
    buf.writeUInt8(0, base + 3);
    buf.writeUInt16LE(1, base + 4);
    buf.writeUInt16LE(32, base + 6);
    buf.writeUInt32LE(png.length, base + 8);
    buf.writeUInt32LE(imgOffset, base + 12);
    png.copy(buf, imgOffset);
  });

  return buf;
}

async function main() {
  console.log('Generating bright ES icon…');
  const frames = [];
  for (const size of SIZES) {
    const img = await makeFrame(size);
    const png = await img.getBuffer('image/png');
    frames.push({ size, png });
    console.log(`  ${size}x${size} ✓`);
  }

  // Save master PNG (256px)
  fs.writeFileSync(PNG_PATH, frames[0].png);
  console.log(`Saved ${PNG_PATH}`);

  const ico = buildIco(frames);
  fs.writeFileSync(ICO_PATH, ico);
  console.log(`Saved ${ICO_PATH} (${(ico.length / 1024).toFixed(1)} KB)`);
  console.log('Done.');
}

main().catch(err => { console.error(err); process.exit(1); });
