#!/usr/bin/env node
/**
 * Generates the stock cover library in assets/covers/.
 *
 * Every cover is a 1600×1000 abstract SVG in the site palette with the same
 * paper-grain overlay as the sample stories. Output is deterministic (seeded),
 * so re-running only changes files whose recipe changed.
 *
 * Writes:
 *   assets/covers/<id>.svg   one file per cover
 *   assets/covers/covers.json  [{ id, de, en }] in display order
 *
 * Only elements Kirby's SVG sanitizer allows are used (rect, circle, ellipse,
 * path, polygon, g, clipPath, filter, feTurbulence, feColorMatrix), because
 * the writing studio copies a chosen cover into the story with createFile().
 *
 * Usage: node tools/covers/generate.cjs
 */
const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, '..', '..', 'assets', 'covers');
const W = 1600;
const H = 1000;

const C = {
  paper: '#F3EEE3',
  paper2: '#EAE3D4',
  ink: '#1A1814',
  red: '#E0482B',
  blue: '#2E4BA8',
  yellow: '#F5D547',
  green: '#2F7D5B',
};

// small seeded PRNG (mulberry32) so every run draws the same covers
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r1 = (n) => Math.round(n * 10) / 10;
const pick = (rand, list) => list[Math.floor(rand() * list.length)];

const GRAIN =
  '<filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/>' +
  '<feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .35 0"/></filter>' +
  `<rect width="${W}" height="${H}" filter="url(#n)" opacity=".5"/>`;

const svg = (bg, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">` +
  `<rect width="${W}" height="${H}" fill="${bg}"/>${body}${GRAIN}</svg>\n`;

const rect = (x, y, w, h, fill, extra = '') =>
  `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" fill="${fill}"${extra}/>`;
const circle = (cx, cy, r, fill, extra = '') =>
  `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r)}" fill="${fill}"${extra}/>`;
const poly = (pts, fill, extra = '') =>
  `<polygon points="${pts.map(([x, y]) => `${r1(x)},${r1(y)}`).join(' ')}" fill="${fill}"${extra}/>`;

// --- motifs -------------------------------------------------------------------

const motifs = {
  waves({ bg, colors, amp = 80, gap = 130, width = 58 }) {
    let body = '';
    for (let i = 0, y = 200; y < H - 60; i++, y += gap) {
      const a = amp * (0.75 + 0.25 * Math.sin(i * 1.7));
      body += `<path d="${waveD(y, a)}" fill="none" stroke="${colors[i % colors.length]}" stroke-width="${width}" stroke-linecap="round"/>`;
    }
    return svg(bg, body);
  },

  arches({ bg, colors, sets = [[0, 840], [760, 1600]] }) {
    let body = '';
    sets.forEach(([x0, x1], s) => {
      const R = (x1 - x0) / 2;
      const step = R / 6;
      for (let i = 0; i < 6; i++) {
        const r = R - i * step;
        const cx = x0 + R;
        body += `<path d="M ${r1(cx - r)} ${H} A ${r1(r)} ${r1(r)} 0 0 1 ${r1(cx + r)} ${H} Z" fill="${colors[(i + s) % colors.length]}"/>`;
      }
    });
    body += circle(800, 180, 70, C.ink);
    return svg(bg, body);
  },

  sheets({ bg, colors, seed }) {
    const rand = rng(seed);
    let body = '';
    colors.forEach((fill, i) => {
      const angle = -14 + i * (28 / (colors.length - 1)) + (rand() - 0.5) * 4;
      const x = 470 + i * 18;
      const y = 170 + i * 14;
      let inner = rect(x, y, 620, 760, fill, ` stroke="${C.ink}" stroke-width="6"`);
      if (i === colors.length - 1) {
        inner += rect(x + 90, y + 130, 300, 26, C.ink);
        for (let l = 0; l < 8; l++) inner += rect(x + 90, y + 190 + l * 60, [380, 320, 440][l % 3], 12, C.ink);
      }
      body += `<g transform="rotate(${r1(angle)} 800 520)">${inner}</g>`;
    });
    return svg(bg, body);
  },

  sunset({ bg, sun, lines, dot, sunX = 660 }) {
    let body = circle(sunX, 560, 330, sun);
    for (let y = 560; y < H; y += 50) body += rect(0, y, W, 22, lines);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) body += circle(1180 + i * 56, 110 + j * 56, 9, lines);
    body += circle(1280, 760, 90, dot);
    return svg(bg, body);
  },

  orbits({ bg, ink, core, moons, tilt = -12 }) {
    let body = '';
    for (let i = 0; i < 7; i++) {
      const dashed = i % 2 === 1;
      body += `<ellipse cx="800" cy="500" rx="${180 + i * 95}" ry="${110 + i * 58}" fill="none" stroke="${ink}" stroke-width="${dashed ? 3 : 8}"${dashed ? ' stroke-dasharray="4 18"' : ''} transform="rotate(${tilt} 800 500)"/>`;
    }
    body += circle(800, 500, 150, core);
    body += circle(330, 330, 44, moons[0]) + circle(1330, 700, 28, moons[1]) + circle(1180, 260, 16, moons[2]);
    return svg(bg, body);
  },

  quarters({ bg, colors, seed, size = 200 }) {
    const rand = rng(seed);
    let body = '';
    let id = 0;
    for (let x = 0; x < W; x += size) {
      for (let y = 0; y < H; y += size) {
        const base = pick(rand, colors);
        let shape = pick(rand, colors.filter((c) => c !== base));
        body += rect(x, y, size, size, base);
        if (rand() < 0.18) {
          body += circle(x + size / 2, y + size / 2, size * 0.38, shape);
          continue;
        }
        const cx = x + (rand() < 0.5 ? 0 : size);
        const cy = y + (rand() < 0.5 ? 0 : size);
        const cid = `q${id++}`;
        body += `<clipPath id="${cid}">${rect(x, y, size, size, '#000')}</clipPath>`;
        body += circle(cx, cy, size, shape, ` clip-path="url(#${cid})"`);
      }
    }
    return svg(bg, body);
  },

  diagonals({ bg, colors, band = 90, angle = -35 }) {
    let body = `<g transform="rotate(${angle} 800 500)">`;
    for (let i = 0, x = -1200; x < 2800; i++, x += band) {
      body += rect(x, -1200, band, 3400, colors[i % colors.length]);
    }
    body += '</g>';
    return svg(bg, body);
  },

  squares({ bg, colors, cx = 800, cy = 500, rotate = 0 }) {
    let body = `<g transform="rotate(${rotate} ${cx} ${cy})">`;
    for (let i = 0; i < 9; i++) {
      const s = 1500 - i * 160;
      body += rect(cx - s / 2, cy - s / 2, s, s, colors[i % colors.length]);
    }
    body += '</g>';
    return svg(bg, body);
  },

  halftone({ bg, ink, accent, step = 50 }) {
    let body = '';
    for (let x = step / 2; x < W; x += step) {
      for (let y = step / 2; y < H; y += step) {
        const t = Math.hypot(x - 1150, y - 380) / 1100;
        const r = Math.max(0, (1 - t) * step * 0.48);
        if (r > 1.5) body += circle(x, y, r, ink);
      }
    }
    body += circle(1150, 380, 120, accent);
    return svg(bg, body);
  },

  triangles({ bg, colors, seed, size = 200 }) {
    const rand = rng(seed);
    let body = '';
    for (let x = 0; x < W; x += size) {
      for (let y = 0; y < H; y += size) {
        const flip = rand() < 0.5;
        const a = pick(rand, colors);
        const b = pick(rand, colors.filter((c) => c !== a));
        const tl = [x, y], tr = [x + size, y], bl = [x, y + size], br = [x + size, y + size];
        body += flip ? poly([tl, tr, bl], a) + poly([tr, br, bl], b) : poly([tl, tr, br], a) + poly([tl, br, bl], b);
      }
    }
    return svg(bg, body);
  },

  checks({ bg, a, b, dot, size = 160 }) {
    let body = '';
    for (let i = 0, x = 0; x < W; i++, x += size) {
      for (let j = 0, y = 0; y < H + size; j++, y += size) {
        const fill = (i + j) % 2 === 0 ? a : b;
        body += rect(x, y - 40, size, size, fill);
        if ((i + j) % 5 === 0) body += circle(x + size / 2, y - 40 + size / 2, size * 0.3, dot);
      }
    }
    return svg(bg, body);
  },

  halves({ bg, left, right, accent }) {
    let body = `<path d="M 800 120 A 380 380 0 0 0 800 880 Z" fill="${left}"/>`;
    body += `<path d="M 840 120 A 380 380 0 0 1 840 880 Z" fill="${right}"/>`;
    body += rect(0, 860, W, 140, C.ink);
    body += circle(240, 220, 60, accent);
    return svg(bg, body);
  },

  chevrons({ bg, colors, depth = 120, gap = 110, width = 46 }) {
    let body = '';
    for (let i = 0, y = 80; y < H + depth; i++, y += gap) {
      let d = `M -100 ${y}`;
      for (let x = -100, up = true; x < W + 200; x += 200, up = !up) d += ` L ${x + 200} ${up ? y + depth : y}`;
      body += `<path d="${d}" fill="none" stroke="${colors[i % colors.length]}" stroke-width="${width}" stroke-linejoin="miter"/>`;
    }
    return svg(bg, body);
  },

  target({ bg, colors, cx = 520, cy = 520 }) {
    let body = '';
    for (let i = 0; i < 9; i++) body += circle(cx, cy, 900 - i * 100, colors[i % colors.length]);
    return svg(bg, body);
  },

  skyline({ bg, colors, seed, ground }) {
    const rand = rng(seed);
    let body = '';
    for (let x = 60; x < W - 60; x += 100) {
      const h = 160 + rand() * 600;
      body += rect(x, 860 - h, 70, h, pick(rand, colors));
    }
    body += rect(0, 860, W, 140, ground);
    return svg(bg, body);
  },

  confetti({ bg, colors, seed, count = 90 }) {
    const rand = rng(seed);
    let body = '';
    for (let i = 0; i < count; i++) {
      const x = rand() * W, y = rand() * H, s = 18 + rand() * 46, fill = pick(rand, colors);
      const kind = rand();
      if (kind < 0.4) body += circle(x, y, s / 2, fill);
      else if (kind < 0.75) body += rect(x, y, s * 1.8, s * 0.5, fill, ` rx="${r1(s * 0.25)}" transform="rotate(${Math.round(rand() * 180)} ${r1(x)} ${r1(y)})"`);
      else body += poly([[x, y - s / 2], [x + s / 2, y + s / 2], [x - s / 2, y + s / 2]], fill, ` transform="rotate(${Math.round(rand() * 120)} ${r1(x)} ${r1(y)})"`);
    }
    return svg(bg, body);
  },

  books({ bg, colors, seed, shelf }) {
    const rand = rng(seed);
    let body = '';
    let x = 120;
    while (x < W - 200) {
      const w = 60 + rand() * 70, h = 380 + rand() * 300, fill = pick(rand, colors);
      if (rand() < 0.12) {
        // a leaning book
        body += rect(x + 30, 820 - h, w, h, fill, ` stroke="${C.ink}" stroke-width="5" transform="rotate(14 ${r1(x + 30)} 820)"`);
        x += w + 110;
        continue;
      }
      body += rect(x, 820 - h, w, h, fill, ` stroke="${C.ink}" stroke-width="5"`);
      body += rect(x + 12, 820 - h + 40, w - 24, 10, C.ink) + rect(x + 12, 820 - h + 62, w - 24, 10, C.ink);
      x += w;
    }
    body += rect(0, 820, W, 30, shelf);
    return svg(bg, body);
  },

  columns({ bg, ink, accent, seed }) {
    const rand = rng(seed);
    let body = rect(140, 110, 1320, 90, ink);
    for (let c = 0; c < 4; c++) {
      const x = 140 + c * 345;
      for (let y = 260; y < 900; y += 34) {
        if (rand() < 0.08) { y += 20; continue; }
        body += rect(x, y, 290 * (0.6 + rand() * 0.4), 12, ink);
      }
    }
    body += rect(140 + 345, 300, 290, 220, accent);
    return svg(bg, body);
  },

  peaks({ bg, sun, layers }) {
    let body = circle(1120, 360, 150, sun);
    layers.forEach((fill, i) => {
      const base = 620 + i * 110;
      const pts = [[0, H]];
      for (let x = 0, k = 0; x <= W; x += 200, k++) pts.push([x, base - (k % 2 === (i % 2) ? 260 - i * 40 : 40)]);
      pts.push([W, H]);
      body += poly(pts, fill);
    });
    return svg(bg, body);
  },

  fan({ bg, colors, corner = [0, H] }) {
    let body = '';
    const [cx, cy] = corner;
    for (let i = 0; i < 10; i++) body += circle(cx, cy, 1700 - i * 165, colors[i % colors.length]);
    return svg(bg, body);
  },

  steps({ bg, colors }) {
    let body = '';
    const n = 8, w = W / n;
    for (let i = 0; i < n; i++) {
      const h = 140 + i * 105;
      body += rect(i * w, H - h, w + 1, h, colors[i % colors.length]);
    }
    body += circle(260, 260, 110, C.ink);
    return svg(bg, body);
  },

  capsules({ bg, colors, seed }) {
    const rand = rng(seed);
    let body = '';
    for (let y = 90; y < H - 60; y += 120) {
      let x = -80 + rand() * 60;
      while (x < W) {
        const w = 160 + rand() * 420;
        body += rect(x, y, w, 80, pick(rand, colors), ' rx="40"');
        x += w + 30;
      }
    }
    return svg(bg, body);
  },

  phases({ bg, moon, shadow, line }) {
    // how far the shadow disc sits from each moon; null = full moon
    const shifts = [30, 80, 130, null, -130, -80, -30];
    let body = rect(0, 498, W, 4, line);
    shifts.forEach((dx, i) => {
      const cx = 170 + i * 210, cy = 500, r = 85;
      body += circle(cx, cy, r + 4, line);
      body += circle(cx, cy, r, moon);
      if (dx === null) return;
      body += `<clipPath id="m${i}">${circle(cx, cy, r, '#000')}</clipPath>`;
      body += circle(cx + dx, cy, r, shadow, ` clip-path="url(#m${i})"`);
    });
    return svg(bg, body);
  },

  crosses({ bg, colors, seed, step = 160 }) {
    const rand = rng(seed);
    let body = '';
    for (let x = step / 2; x < W; x += step) {
      for (let y = step / 2; y < H + step / 2; y += step) {
        const fill = pick(rand, colors), s = 70, t = 24;
        body += rect(x - s / 2, y - 20 - t / 2, s, t, fill) + rect(x - t / 2, y - 20 - s / 2, t, s, fill);
      }
    }
    return svg(bg, body);
  },
};

// one wave path, reused by the waves motif
function waveD(y, a) {
  let d = `M 0 ${y}`;
  for (let x = 0, up = true; x <= W; x += 200, up = !up) d += ` Q ${x + 100} ${r1(up ? y - a : y + a)} ${x + 200} ${y}`;
  return d;
}

// --- the library (display order) ------------------------------------------------

const covers = [
  ['waves', 'Wellen', 'Waves', 'waves', { bg: C.paper2, colors: [C.red, C.ink, C.blue, C.yellow] }],
  ['arches', 'Bögen', 'Arches', 'arches', { bg: C.paper, colors: [C.green, C.ink, C.red, C.paper] }],
  ['sheets', 'Papierstapel', 'Stack of pages', 'sheets', { bg: C.blue, colors: [C.paper2, C.red, C.green, C.paper, C.yellow], seed: 3 }],
  ['sunset', 'Sonne über Linien', 'Sun over lines', 'sunset', { bg: C.paper2, sun: C.red, lines: C.ink, dot: C.green }],
  ['orbits', 'Umlaufbahnen', 'Orbits', 'orbits', { bg: C.yellow, ink: C.ink, core: C.blue, moons: [C.red, C.ink, C.blue] }],
  ['tiles', 'Bauhaus-Kacheln', 'Bauhaus tiles', 'quarters', { bg: C.paper, colors: [C.ink, C.paper, C.red, C.blue, C.yellow], seed: 11 }],
  ['diagonals', 'Diagonale Streifen', 'Diagonal stripes', 'diagonals', { bg: C.paper, colors: [C.paper, C.blue, C.paper, C.yellow, C.paper, C.red] }],
  ['squares', 'Ineinander liegende Quadrate', 'Nested squares', 'squares', { bg: C.ink, colors: [C.ink, C.yellow, C.red, C.paper, C.blue, C.green], rotate: 8 }],
  ['halftone', 'Rasterpunkte', 'Halftone dots', 'halftone', { bg: C.paper, ink: C.ink, accent: C.red }],
  ['triangles', 'Dreiecksmosaik', 'Triangle mosaic', 'triangles', { bg: C.paper, colors: [C.green, C.paper, C.yellow, C.ink, C.paper2], seed: 21 }],
  ['checks', 'Schachbrett', 'Checkerboard', 'checks', { bg: C.paper, a: C.paper2, b: C.blue, dot: C.yellow }],
  ['halves', 'Zwei Hälften', 'Two halves', 'halves', { bg: C.paper2, left: C.blue, right: C.red, accent: C.yellow }],
  ['chevrons', 'Zickzack', 'Zigzag', 'chevrons', { bg: C.green, colors: [C.paper, C.yellow, C.ink] }],
  ['target', 'Zielscheibe', 'Target', 'target', { bg: C.paper, colors: [C.paper, C.red, C.paper, C.ink, C.yellow, C.blue, C.paper, C.red, C.ink] }],
  ['bars', 'Balken', 'Bars', 'skyline', { bg: C.yellow, colors: [C.ink, C.blue, C.red, C.paper], seed: 7, ground: C.ink }],
  ['confetti', 'Konfetti', 'Confetti', 'confetti', { bg: C.ink, colors: [C.red, C.yellow, C.blue, C.paper, C.green], seed: 42 }],
  ['books', 'Bücherregal', 'Bookshelf', 'books', { bg: C.paper2, colors: [C.red, C.blue, C.green, C.yellow, C.paper], seed: 5, shelf: C.ink }],
  ['columns', 'Zeitungsspalten', 'Newspaper columns', 'columns', { bg: C.paper, ink: C.ink, accent: C.red, seed: 9 }],
  ['peaks', 'Berge', 'Mountains', 'peaks', { bg: C.paper2, sun: C.yellow, layers: [C.green, C.blue, C.ink] }],
  ['fan', 'Fächer', 'Fan', 'fan', { bg: C.paper, colors: [C.blue, C.paper, C.red, C.yellow, C.ink], corner: [0, H] }],
  ['steps', 'Treppe', 'Steps', 'steps', { bg: C.paper, colors: [C.yellow, C.red, C.blue, C.green] }],
  ['capsules', 'Kapseln', 'Capsules', 'capsules', { bg: C.blue, colors: [C.paper, C.yellow, C.red, C.ink], seed: 13 }],
  ['phases', 'Mondphasen', 'Moon phases', 'phases', { bg: C.ink, moon: C.yellow, shadow: C.ink, line: C.paper }],
  ['crosses', 'Pluszeichen', 'Plus signs', 'crosses', { bg: C.red, colors: [C.paper, C.ink, C.yellow], seed: 17 }],
];

fs.mkdirSync(OUT, { recursive: true });
for (const file of fs.readdirSync(OUT)) if (file.endsWith('.svg')) fs.unlinkSync(path.join(OUT, file));

const manifest = covers.map(([id, de, en, motif, opts]) => {
  fs.writeFileSync(path.join(OUT, `${id}.svg`), motifs[motif](opts));
  return { id, de, en };
});
fs.writeFileSync(path.join(OUT, 'covers.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(`Wrote ${manifest.length} covers to ${path.relative(process.cwd(), OUT)}`);
