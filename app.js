'use strict';

const W = 1920, H = 1200;
const $ = id => document.getElementById(id);
const makeCanvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

/* ---------- Language: English in the page and in the code, Italian in it.js ---------- */

function savedLanguage() {
  try { return localStorage.getItem('language'); } catch { return null; }
}
let lang = savedLanguage() || (navigator.language.toLowerCase().startsWith('it') ? 'it' : 'en');

function t(text, ...values) {
  const out = lang === 'it' ? IT[text] || text : text;
  return out.replace(/\{(\d)\}/g, (_, i) => values[i]);
}

/* ---------- Seeded randomness and noise ---------- */

function rng(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeNoise(rand) {
  const grid = Float32Array.from({ length: 65536 }, rand);
  const at = (x, y) => grid[((y & 255) << 8) | (x & 255)];
  const noise = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    let u = x - xi, v = y - yi;
    u = u * u * (3 - 2 * u);
    v = v * v * (3 - 2 * v);
    const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  return (x, y = 0, octaves = 5) => {
    let sum = 0, amp = 0.5, total = 0;
    for (let i = 0; i < octaves; i++) {
      sum += noise(x, y) * amp;
      total += amp;
      amp *= 0.5;
      x = x * 2 + 17.3;
      y = y * 2 + 9.1;
    }
    return sum / total;
  };
}

/* ---------- Colors: every palette runs from dark to light ---------- */

const PALETTES = [
  ['Sunset', ['#160b2e', '#4a1a5e', '#d83f6e', '#ff9a4d', '#ffe7b0']],
  ['Boreal', ['#04131d', '#0b3a48', '#17967f', '#6ff0a6', '#e4ffe9']],
  ['Ember', ['#140a09', '#46150f', '#b3321c', '#f58a2c', '#ffe3a3']],
  ['Ice', ['#0a1424', '#1d3d66', '#4a86b8', '#9fd3ea', '#f3fbff']],
  ['Neon', ['#0b0820', '#2b1470', '#e02c9c', '#28d7ee', '#f2f5ff']],
  ['Ash', ['#101112', '#2b2e31', '#696e72', '#b2b6b5', '#f5f3ec']]
];

const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const mixRgb = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const css = (c, a = 1) => `rgba(${c.map(Math.round).join(',')},${a})`;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = v => 1 - (1 - clamp(v)) ** 3;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

function ramp(cols, t) {
  t = clamp(t) * (cols.length - 1);
  const i = Math.min(cols.length - 2, Math.floor(t));
  return mixRgb(cols[i], cols[i + 1], t - i);
}

/* ---------- Drawing helpers ---------- */

// Computes pixels at low resolution and scales them up: smooth and fast.
function field(ctx, fn) {
  const w = 480, h = 300, c = makeCanvas(w, h), g = c.getContext('2d');
  const img = g.createImageData(w, h);
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i += 4) {
      const p = fn(x / w, y / h);
      img.data[i] = p[0];
      img.data[i + 1] = p[1];
      img.data[i + 2] = p[2];
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(c, 0, 0, W, H);
}

function sky(ctx, stops, bottom = H) {
  const g = ctx.createLinearGradient(0, 0, 0, bottom);
  stops.forEach(([at, c]) => g.addColorStop(at, css(c)));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

function glow(ctx, x, y, r, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, css(color, alpha));
  g.addColorStop(0.4, css(color, alpha * 0.35));
  g.addColorStop(1, css(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function stars(ctx, rand, count, maxY, color) {
  for (let i = 0; i < count; i++) {
    const x = rand() * W, y = rand() * maxY, big = rand();
    ctx.fillStyle = css(color, (0.25 + rand() * 0.7) * (1 - (y / maxY) * 0.6));
    ctx.beginPath();
    ctx.arc(x, y, big > 0.97 ? 2.3 : 0.5 + big, 0, 7);
    ctx.fill();
    if (big > 0.985) glow(ctx, x, y, 22, color, 0.5);
  }
}

function ridge(ctx, heightAt, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 3) ctx.lineTo(x, heightAt(x));
  ctx.lineTo(W, H);
  ctx.fill();
}

function pines(ctx, rand, heightAt, color, min, max) {
  ctx.fillStyle = color;
  for (let x = -20; x < W + 20; x += 7 + rand() * 20) {
    const h = min + rand() * (max - min), base = heightAt(x) + 12;
    for (let k = 0; k < 5; k++) {
      const top = base - h + k * h * 0.17, half = h * (0.07 + k * 0.035);
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x + half, top + h * 0.3);
      ctx.lineTo(x - half, top + h * 0.3);
      ctx.fill();
    }
  }
}

/* ---------- Styles ---------- */
// Each style returns its focal point, used to crop the avatar.

const STYLES = {
  mountains: ['Mountains', (ctx, c, rand, n) => {
    sky(ctx, [[0, c[0]], [0.35, c[1]], [0.65, c[2]], [0.85, c[3]], [1, c[4]]], 850);
    stars(ctx, rand, 420, 480, c[4]);
    const mx = 620 + rand() * 260, my = 380 + rand() * 120;
    glow(ctx, mx, my, 480, c[4], 0.55);
    ctx.fillStyle = css(c[4]);
    ctx.beginPath();
    ctx.arc(mx, my, 74, 0, 7);
    ctx.fill();
    let at;
    for (let i = 0; i < 6; i++) {
      const base = 610 + i * 105, amp = 330 - i * 32, f = 0.0021 + i * 0.0005;
      at = x => base + (0.5 - n(x * f + i * 31, i * 7, 6)) * amp * 1.5;
      const near = i / 5;
      const g = ctx.createLinearGradient(0, base - amp / 2, 0, base + 260);
      g.addColorStop(0, css(mixRgb(mixRgb(c[2], c[3], 0.3), c[0], 0.22 + near * 0.78)));
      g.addColorStop(1, css(mixRgb(c[3], c[0], 0.15 + near * 0.85)));
      ridge(ctx, at, g);
      if (i > 3) pines(ctx, rand, at, css(mixRgb(c[1], c[0], near)), 30 + i * 8, 60 + i * 20);
    }
    return [mx, my + 80];
  }],

  nebula: ['Nebula', (ctx, c, rand, n) => {
    const ox = rand() * 90, oy = rand() * 90;
    field(ctx, (x, y) => {
      const px = x * 3.4 + ox, py = y * 2.2 + oy;
      const wx = n(px, py, 4), wy = n(px + 5.2, py + 1.3, 4);
      const v = n(px + wx * 2.6, py + wy * 2.6, 6);
      const dust = n(px * 1.7 + wy * 3, py * 1.7 + 40, 5);
      const t = clamp((v - 0.33) * 2.3) * clamp(1.5 - dust * 1.25);
      return ramp(c, t * 0.95);
    });
    stars(ctx, rand, 1500, H * 1.6, c[4]);
    const fx = 640 + rand() * 250, fy = 480 + rand() * 180;
    ctx.globalCompositeOperation = 'screen';
    glow(ctx, fx, fy, 430, c[3], 0.6);
    glow(ctx, fx, fy, 80, c[4], 1);
    ctx.globalCompositeOperation = 'source-over';
    return [fx, fy];
  }],

  synthwave: ['Synthwave', (ctx, c, rand, n) => {
    const hz = 740, cx = 747, r = 235, sy = hz - 165;
    sky(ctx, [[0, c[0]], [0.55, c[1]], [1, c[2]]], hz);
    stars(ctx, rand, 380, 560, c[4]);
    glow(ctx, cx, sy, 620, c[2], 0.7);
    const sun = makeCanvas(r * 2, r * 2), s = sun.getContext('2d');
    const g = s.createLinearGradient(0, 0, 0, r * 2);
    g.addColorStop(0, css(c[4]));
    g.addColorStop(0.4, css(c[3]));
    g.addColorStop(0.9, css(c[2]));
    s.fillStyle = g;
    s.beginPath();
    s.arc(r, r, r, 0, 7);
    s.fill();
    for (let i = 0; i < 8; i++) s.clearRect(0, r * 0.95 + i * 33, r * 2, 4 + i * 2.4);
    ctx.drawImage(sun, cx - r, sy - r);
    const shift = rand() * 100;
    for (let i = 0; i < 2; i++) {
      const at = x => {
        const away = clamp(Math.abs(x - cx) / 620);
        return hz + 4 - n(x * 0.006 + shift + i * 40, i, 5) * (300 - i * 110) * away ** 1.2;
      };
      ridge(ctx, at, css(mixRgb(c[1], c[0], 0.35 + i * 0.5)));
      ctx.strokeStyle = css(c[3], 0.55);
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 0; x <= W; x += 3) ctx.lineTo(x, at(x));
      ctx.stroke();
    }
    const fl = ctx.createLinearGradient(0, hz, 0, H);
    fl.addColorStop(0, css(mixRgb(c[1], c[2], 0.35)));
    fl.addColorStop(0.5, css(c[0]));
    ctx.fillStyle = fl;
    ctx.fillRect(0, hz, W, H - hz);
    ctx.lineWidth = 2;
    ctx.shadowColor = css(c[3]);
    ctx.shadowBlur = 12;
    ctx.strokeStyle = css(c[3], 0.75);
    ctx.beginPath();
    for (let i = -40; i <= 40; i++) {
      ctx.moveTo(cx + i * 32, hz);
      ctx.lineTo(cx + i * 260, H);
    }
    for (let i = 0; i < 18; i++) {
      const y = hz + (H - hz) * (i / 17) ** 2.3;
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
    return [cx, sy];
  }],

  aurora: ['Aurora', (ctx, c, rand, n) => {
    const s = rand() * 100;
    field(ctx, (x, y) => {
      let p = mixRgb(c[0], c[1], clamp(y * 1.1));
      for (let k = 0; k < 3; k++) {
        const edge = 0.36 + k * 0.13 + (n(x * 2.6 + s + k * 20, k, 3) - 0.5) * 0.6;
        const up = edge - y;
        const rays = 0.35 + 0.9 * n(x * 24 + s + k * 9, y * 0.7, 3);
        const v = up > 0 ? Math.exp(-up * 5.2) * rays : Math.exp(up * 42) * rays;
        p = mixRgb(p, ramp([c[4], c[3], c[2], c[1]], clamp(up * 2.6 + 0.15)), clamp(v * 0.8));
      }
      return p;
    });
    stars(ctx, rand, 650, 850, c[4]);
    for (let i = 0; i < 3; i++) {
      const at = x => 880 + i * 90 - n(x * 0.0026 + s + i * 13, i, 5) * (210 - i * 40);
      const col = css(mixRgb(c[1], c[0], 0.45 + i * 0.27));
      ridge(ctx, at, col);
      pines(ctx, rand, at, col, 40 + i * 25, 80 + i * 45);
    }
    return [747, 480];
  }],

  waves: ['Waves', (ctx, c, rand, n) => {
    const s = rand() * 100, dir = rand() > 0.5 ? 1 : -1;
    ctx.fillStyle = css(c[4]);
    ctx.fillRect(0, 0, W, H);
    const count = 15;
    for (let i = 0; i < count; i++) {
      const at = x => -60 + i * 92 + dir * (x - W / 2) * 0.16 +
        (n(x * 0.0017 + s, i * 0.24, 2) - 0.5) * 520;
      const t = 1 - i / (count - 1);
      const g = ctx.createLinearGradient(0, 0, W, 0);
      g.addColorStop(0, css(ramp(c, t * 0.9)));
      g.addColorStop(0.5, css(ramp(c, t * 0.9 + 0.1)));
      g.addColorStop(1, css(ramp(c, t * 0.9 - 0.06)));
      ctx.shadowColor = 'rgba(0,0,0,.45)';
      ctx.shadowBlur = 45;
      ctx.shadowOffsetY = -8;
      ridge(ctx, at, g);
    }
    ctx.shadowBlur = ctx.shadowOffsetY = 0;
    return [747, 560];
  }],

  city: ['City', (ctx, c, rand) => {
    sky(ctx, [[0, c[0]], [0.4, c[1]], [0.8, c[2]], [1, c[3]]], 1000);
    stars(ctx, rand, 260, 420, c[4]);
    const mx = 700 + rand() * 180;
    glow(ctx, mx, 430, 560, c[3], 0.6);
    ctx.fillStyle = css(mixRgb(c[3], c[4], 0.6));
    ctx.beginPath();
    ctx.arc(mx, 430, 125, 0, 7);
    ctx.fill();
    for (let layer = 0; layer < 4; layer++) {
      const near = layer / 3, body = mixRgb(mixRgb(c[2], c[1], 0.4), c[0], 0.15 + near * 0.85);
      for (let x = -40; x < W;) {
        const w = 55 + rand() * (70 + layer * 22);
        const top = 480 + layer * 125 + rand() * 260;
        ctx.fillStyle = css(body);
        ctx.fillRect(x, top, w + 1, H);
        if (rand() > 0.6) ctx.fillRect(x + w * 0.2, top - 24, w * 0.6, 26);
        if (rand() > 0.72) ctx.fillRect(x + w / 2, top - 90, 3, 92);
        if (layer) {
          const step = 11 + layer * 3, lit = 0.12 + rand() * 0.3;
          for (let wy = top + 14; wy < H; wy += step * 1.4) {
            for (let wx = x + 9; wx < x + w - 9; wx += step) {
              if (rand() < lit) {
                ctx.fillStyle = css(rand() > 0.3 ? c[3] : c[4], 0.25 + rand() * 0.65);
                ctx.fillRect(wx, wy, step * 0.45, step * 0.65);
              }
            }
          }
        }
        x += w + (rand() > 0.75 ? 14 : 0);
      }
      const fog = ctx.createLinearGradient(0, 650, 0, H);
      fog.addColorStop(0, css(c[2], 0));
      fog.addColorStop(1, css(c[2], 0.28 * (1 - near)));
      ctx.fillStyle = fog;
      ctx.fillRect(0, 650, W, H - 650);
    }
    return [mx, 470];
  }]
};

/* ---------- State ---------- */

const state = {
  style: 'mountains', seed: 7, colors: [...PALETTES[0][1]], view: 'profile',
  image: null, started: false, page: 'home', mode: 'showcase', accent: '#ffffff', idea: null, zoom: 1, panX: 0, panY: 0, focus: [747, 500], focusSize: 420
};
const art = makeCanvas(W, H);    // drawing or photo, before effects
const final = makeCanvas(W, H);  // with effects applied
const grainTile = makeCanvas(256, 256);
{
  const g = grainTile.getContext('2d', { willReadFrequently: true }), d = g.createImageData(256, 256), r = rng(1);
  for (let i = 0; i < d.data.length; i += 4) {
    d.data[i] = d.data[i + 1] = d.data[i + 2] = r() * 255;
    d.data[i + 3] = 255;
  }
  g.putImageData(d, 0, 0);
}

const num = id => Number($(id).value);

const motion = { key: 'none', color: null, paused: calm.matches, playing: false, shown: -1 };
let exporting = false;     // while the GIF files are being made
let still = false;         // while the thumbnails are being drawn
let finalVersion = 0;

/* ---------- Compositing ---------- */

function renderArt() {
  const ctx = art.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  if (state.image) {
    const im = state.image, onBg = $('hasBg').checked;
    // A Steam background covers the page; any other image fills the showcase.
    const t = onBg ? { x: 0, y: 0, w: W, h: H } : showcase();
    const k = Math.max(t.w / im.width, t.h / im.height) * state.zoom;
    const w = im.width * k, h = im.height * k;
    const x0 = t.x + (t.w - w) / 2, y0 = onBg ? 0 : t.y + (t.h - h) / 2;
    state.panX = clamp(state.panX, t.x + t.w - w - x0, t.x - x0);
    state.panY = clamp(state.panY, t.y + t.h - h - y0, t.y - y0);
    ctx.imageSmoothingQuality = 'high';
    if (!onBg) {
      // Fill the area around the showcase with a blurred copy.
      const c = Math.max(W / im.width, H / im.height) * 1.1;
      ctx.filter = 'blur(40px) brightness(55%)';
      ctx.drawImage(im, (W - im.width * c) / 2, (H - im.height * c) / 2, im.width * c, im.height * c);
      ctx.filter = 'none';
    }
    ctx.drawImage(im, x0 + state.panX, y0 + state.panY, w, h);
    state.focus = [t.x + t.w / 2, t.y + t.h / 2];
    state.focusSize = Math.min(t.w, t.h, 700);
  } else {
    const rand = rng(state.seed);
    state.focusSize = 420;
    state.focus = STYLES[state.style][1](ctx, state.colors.map(hex), rand, makeNoise(rand));
  }
}

function renderFinal() {
  const ctx = final.getContext('2d'), b = num('blur');
  ctx.filter = `brightness(${num('bright')}%) saturate(${num('sat')}%) blur(${b}px)`;
  // The margin prevents transparent edges when blurring.
  ctx.drawImage(art, -b * 2, -b * 2, W + b * 4, H + b * 4);
  ctx.filter = 'none';
  if (num('vig')) {
    let v = [W / 2, H / 2, H * 0.35, W * 0.62];
    if (!$('hasBg').checked) {
      const t = showcase(), r = Math.hypot(t.w, t.h) / 2;
      v = [t.x + t.w / 2, t.y + t.h / 2, r * 0.35, r * 1.1];
    }
    const g = ctx.createRadialGradient(v[0], v[1], v[2], v[0], v[1], v[3]);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, `rgba(0,0,0,${num('vig') / 100})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  if (num('grain')) {
    ctx.save();
    ctx.globalCompositeOperation = 'overlay';
    ctx.globalAlpha = num('grain') / 250;
    ctx.fillStyle = ctx.createPattern(grainTile, 'repeat');
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
  finalVersion++;
}

// w = width shown on the profile; out = width of the exported file.
function pieces() {
  const x = num('offX'), y = num('offY'), gap = num('gap'), h = Math.min(num('height'), H - y);
  const kind = $('layout').value;
  if (kind === 'featured') return [{ name: 'featured', x, y, w: 630, h, out: 630 }];
  if (kind === 'workshop') {
    return [0, 1, 2, 3, 4].map(i => ({ name: `workshop-${i + 1}`, x: x + i * (122 + gap), y, w: 122, h, out: 150 }));
  }
  return [
    { name: 'center', x, y, w: 506, h, out: 506 },
    { name: 'side', x: x + 506 + gap, y, w: 100, h, out: 100 }
  ];
}

// Rectangle containing every piece.
function showcase() {
  const all = pieces(), a = all[0], b = all[all.length - 1];
  return { x: a.x, y: a.y, w: b.x + b.w - a.x, h: a.h };
}

// at = moment of the moving effect, or null for a still piece. from = a copy of the
// final picture that starts at left, top.
function drawPiece(ctx, p, dx, dy, scale, all, { at = null, from = final, left = 0, top = 0 } = {}) {
  ctx.save();
  ctx.translate(dx, dy);
  ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.rect(0, 0, p.w, p.h);
  ctx.clip();
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(from, p.x - left, p.y - top, p.w, p.h, 0, 0, p.w, p.h);
  if (at !== null) {
    const box = showcase();
    ctx.save();
    ctx.translate(-p.x, -p.y);
    drawMotion(ctx, motion.key, box, at, {
      amount: num('motionAmount') / 100,
      color: hex(motionColor()),
      paint: () => ctx.drawImage(from, box.x - left, box.y - top, box.w, box.h, box.x, box.y, box.w, box.h)
    });
    ctx.restore();
  }

  const text = $('text').value.trim();
  if (text) {
    // Text sits on the center piece, or runs across all five workshop pieces.
    const first = all[0], last = all[0].w === 506 ? all[0] : all[all.length - 1];
    const span = last.x + last.w - first.x;
    const font = size => $('font').value.replace('#', size);
    ctx.font = font(100);
    const size = Math.min(110, 100 * (span * 0.86) / ctx.measureText(text).width);
    ctx.font = font(size);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const tx = first.x + span / 2 - p.x, ty = p.h * num('textY') / 100;
    ctx.shadowColor = 'rgba(0,0,0,.75)';
    ctx.shadowBlur = 22;
    ctx.fillStyle = state.image ? '#ffffff' : state.colors[4];
    if (p === first || first.w !== 506) ctx.fillText(text, tx, ty);
    ctx.shadowBlur = 0;
  }
  if ($('border').checked) {
    ctx.strokeStyle = state.image ? state.accent : state.colors[3];
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 0, p.w, p.h);
  }
  ctx.restore();
}

/* ---------- Profile picture ---------- */
// Empty values follow the artwork automatically until the user changes them.

const av = { image: null, accent: null, x: null, y: null, zoom: null, frame: 'clean', color: null };

const FRAMES = {
  clean: ['Clean', () => {}],
  line: ['Line', (ctx, n, c) => {
    ctx.strokeStyle = css(c);
    ctx.lineWidth = n * 0.05;
    ctx.strokeRect(n * 0.025, n * 0.025, n * 0.95, n * 0.95);
  }],
  double: ['Double', (ctx, n, c) => {
    ctx.strokeStyle = css(c);
    ctx.lineWidth = n * 0.022;
    ctx.strokeRect(n * 0.03, n * 0.03, n * 0.94, n * 0.94);
    ctx.strokeRect(n * 0.075, n * 0.075, n * 0.85, n * 0.85);
  }],
  corners: ['Corners', (ctx, n, c) => {
    ctx.strokeStyle = css(c);
    ctx.lineWidth = n * 0.04;
    const a = n * 0.07, b = n * 0.27;
    ctx.beginPath();
    for (const [x, y, sx, sy] of [[0, 0, 1, 1], [n, 0, -1, 1], [n, n, -1, -1], [0, n, 1, -1]]) {
      ctx.moveTo(x + sx * b, y + sy * a);
      ctx.lineTo(x + sx * a, y + sy * a);
      ctx.lineTo(x + sx * a, y + sy * b);
    }
    ctx.stroke();
  }],
  glow: ['Glow', (ctx, n, c) => {
    for (const [x0, y0, x1, y1] of [[0, 0, 1, 0], [n, 0, -1, 0], [0, 0, 0, 1], [0, n, 0, -1]]) {
      const g = ctx.createLinearGradient(x0, y0, x0 + x1 * n * 0.24, y0 + y1 * n * 0.24);
      g.addColorStop(0, css(c, 0.85));
      g.addColorStop(0.3, css(c, 0.35));
      g.addColorStop(1, css(c, 0));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, n, n);
    }
  }],
  fade: ['Fade', (ctx, n, c) => {
    const g = ctx.createLinearGradient(0, n, 0, n * 0.35);
    g.addColorStop(0, css(c, 0.95));
    g.addColorStop(1, css(c, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, n, n);
  }]
};

const artColor = () => toHex(state.image ? state.accent : state.colors[3]);
const avatarColor = () => av.color || (av.image ? toHex(av.accent) : artColor());
function toHex(color) {
  if (color[0] === '#') return color;
  return '#' + color.match(/\d+/g).slice(0, 3).map(v => Number(v).toString(16).padStart(2, '0')).join('');
}

// The square of the source picture that ends up in the profile picture.
function avatarCrop() {
  const src = av.image || final, base = Math.min(src.width, src.height);
  const zoom = av.zoom || (av.image ? 1 : base / state.focusSize), s = base / zoom;
  const [cx, cy] = av.x !== null ? [av.x, av.y] : av.image ? [src.width / 2, src.height / 2] : state.focus;
  return { src, s, zoom, x: clamp(cx - s / 2, 0, src.width - s), y: clamp(cy - s / 2, 0, src.height - s) };
}

function avatarCanvas(n = 184, frame = av.frame) {
  const c = makeCanvas(n, n), ctx = c.getContext('2d'), { src, s, x, y } = avatarCrop();
  ctx.imageSmoothingQuality = 'high';
  ctx.filter = `brightness(${num('avBright')}%) saturate(${num('avSat')}%)`;
  ctx.drawImage(src, x, y, s, s, 0, 0, n, n);
  ctx.filter = 'none';
  FRAMES[frame][1](ctx, n, hex(avatarColor()));
  return c;
}

function renderAvatar() {
  $('avBig').getContext('2d').drawImage(avatarCanvas(736), 0, 0);
  // Small previews start from the exported size, as Steam does.
  const file = avatarCanvas(), dpr = Math.min(3, Math.ceil(devicePixelRatio));
  document.querySelectorAll('[data-avatar]').forEach(c => {
    c.width = c.height = c.dataset.avatar * dpr;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(file, 0, 0, c.width, c.height);
  });
  Object.keys(FRAMES).forEach((key, i) => {
    $('frames').children[i].firstChild.getContext('2d').drawImage(avatarCanvas(200, key), 0, 0);
  });
}

function moveAvatar(dx, dy) {
  const { src, s, x, y } = avatarCrop();
  av.x = clamp(x + dx + s / 2, s / 2, src.width - s / 2);
  av.y = clamp(y + dy + s / 2, s / 2, src.height - s / 2);
  update();
}

function zoomAvatar(zoom) {
  const { s, x, y } = avatarCrop();
  Object.assign(av, { x: x + s / 2, y: y + s / 2, zoom: clamp(zoom, 1, 6) });
  update();
}

function centerAvatar() {
  av.x = av.y = av.zoom = null;
}

// Without a Steam background the page around the profile is empty, so the
// preview closes in on the profile column. Returns the left edge of the crop.
function frameStage() {
  const close = state.view === 'profile' && !$('hasBg').checked;
  const x = close ? 440 : 0, w = close ? 1040 : W, stage = $('stage');
  if (stage.width !== w) stage.width = w;
  stage.getContext('2d').setTransform(1, 0, 0, 1, -x, 0);
  return x;
}

const UI_FONT = '"Motiva Sans", "Segoe UI", Arial, sans-serif';
const TITLES = { artwork: 'Artwork Showcase', featured: 'Featured Artwork Showcase', workshop: 'Workshop Showcase' };

function label(ctx, text, x, y, size, color, weight = 400) {
  ctx.font = `${weight} ${size}px ${UI_FONT}`;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// Level 10 is where showcases unlock.
function levelAndEdit(ctx, x, y) {
  label(ctx, t('Level'), x, y, 28, '#ffffff', 300);
  const badge = x + ctx.measureText(t('Level')).width + 34;
  ctx.strokeStyle = '#c9434f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(badge, y - 10, 19, 0, 7);
  ctx.stroke();
  ctx.textAlign = 'center';
  label(ctx, '10', badge, y - 3, 19, '#ffffff');
  ctx.fillStyle = 'rgba(103,193,245,.18)';
  ctx.fillRect(x, y + 32, 150, 34);
  label(ctx, t('Edit Profile'), x + 75, y + 55, 16, '#a9dcfa');
  ctx.textAlign = 'left';
}

function showcaseBox(ctx, x, y, w, h, title) {
  ctx.fillStyle = 'rgba(0,0,0,.32)';
  ctx.fillRect(x, y, w, h);
  const head = ctx.createLinearGradient(x, 0, x + w, 0);
  head.addColorStop(0, 'rgba(102,192,244,.26)');
  head.addColorStop(1, 'rgba(102,192,244,.05)');
  ctx.fillStyle = head;
  ctx.fillRect(x, y, w, 34);
  label(ctx, t(title), x + 12, y + 23, 18, '#ffffff');
}

// When the cut changes, the pieces slide into place from above and below.
let slideStart = -1e9;
const slid = () => ease((performance.now() - slideStart) / 560);
function slidePieces() {
  if (calm.matches) return;
  slideStart = performance.now();
  const step = () => {
    if (state.page === 'editor' && state.mode === 'showcase') drawStage();
    if (slid() < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* ---------- Moving preview ---------- */
// Plays the same frames, at the same pace, that end up in the GIF files.

function motionColor(key = motion.key) {
  const own = MOTIONS[key][1];
  return (key === motion.key && motion.color) || (own === 'auto' ? artColor() : own || '#ffffff');
}
function frameNow() {
  if (motion.paused) return 18;
  return Math.floor(performance.now() / (SPEEDS[num('motionSpeed') - 1] * 10)) % FRAMES_PER_LOOP;
}
const momentNow = () => (still || motion.key === 'none' ? null : frameNow() / FRAMES_PER_LOOP);

const thumbs = { base: makeCanvas(200, 125), version: -1 };
function drawMotionThumbs() {
  const box = { x: 0, y: 0, w: 400, h: 250 };
  if (thumbs.version !== finalVersion) {
    thumbs.version = finalVersion;
    const s = showcase(), w = Math.min(s.w, s.h * 1.6), h = w / 1.6, g = thumbs.base.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(final, s.x + (s.w - w) / 2, s.y + (s.h - h) * 0.35, w, h, 0, 0, 200, 125);
  }
  Object.keys(MOTIONS).forEach((key, i) => {
    const ctx = $('motions').children[i].firstChild.getContext('2d');
    ctx.drawImage(thumbs.base, 0, 0);
    if (key === 'none') return;
    ctx.save();
    ctx.scale(0.5, 0.5);
    drawMotion(ctx, key, box, frameNow() / FRAMES_PER_LOOP, {
      amount: 0.8, color: hex(motionColor(key)), scale: 1.6, paint: () => ctx.drawImage(thumbs.base, 0, 0, 400, 250)
    });
    ctx.restore();
  });
}

function playMotion() {
  if (motion.playing) return;
  motion.playing = true;
  requestAnimationFrame(() => {
    motion.playing = false;
    const choosing = !$('pane-motion').hidden;
    if (state.page !== 'editor' || state.mode !== 'showcase' || exporting || motion.paused || (motion.key === 'none' && !choosing)) return;
    const frame = frameNow();
    if (frame !== motion.shown) {
      motion.shown = frame;
      if (motion.key !== 'none' && state.view === 'profile' && slid() === 1) {
        const ctx = $('stage').getContext('2d'), all = pieces();
        all.forEach(p => drawPiece(ctx, p, p.x, p.y, 1, all, { at: momentNow() }));
      }
      if (choosing) drawMotionThumbs();
    }
    playMotion();
  });
}

function drawStage() {
  const left = frameStage(), ctx = $('stage').getContext('2d');
  // Effects only touch the pieces: a real Steam background stays as it is.
  ctx.drawImage(state.view === 'art' ? final : art, 0, 0);
  if (state.view === 'art') return left;

  const all = pieces(), first = all[0], onBg = $('hasBg').checked;
  const write = (...what) => label(ctx, ...what);
  if (!onBg) {
    ctx.fillStyle = '#1b2838';
    ctx.fillRect(0, 0, W, H);
  }
  // Simplified profile column.
  const column = ctx.createLinearGradient(0, 0, 0, H);
  column.addColorStop(0, onBg ? 'rgba(12,20,30,.6)' : '#23425b');
  column.addColorStop(0.45, onBg ? 'rgba(12,20,30,.6)' : '#172433');
  column.addColorStop(1, onBg ? 'rgba(12,20,30,.6)' : '#121b27');
  ctx.fillStyle = column;
  ctx.fillRect(480, 0, 960, H);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  ctx.fillStyle = '#53a4c4';
  ctx.fillRect(501, 21, 170, 170);
  ctx.drawImage(avatarCanvas(), 504, 24, 164, 164);
  write($('text').value.trim() || t('Your nickname'), 692, 56, 30, '#ffffff');
  ctx.fillStyle = 'rgba(255,255,255,.14)';
  [[692, 86, 330], [692, 108, 250]].forEach(([x, y, w]) => ctx.fillRect(x, y, w, 9));

  levelAndEdit(ctx, 1160, 56);

  write(t('Currently Online'), 1160, 244, 24, '#57cbde', 300);
  ['Badges', 'Games', 'Inventory', 'Screenshots', 'Artwork', 'Groups', 'Friends'].forEach((label, i) => {
    write(t(label), 1160, 300 + i * 46, 18, '#dfe8ef');
  });

  showcaseBox(ctx, first.x - 8, first.y - 42, 652, first.h + 54, TITLES[$('layout').value]);
  const away = (1 - slid()) * first.h * 0.6, at = momentNow();
  ctx.save();
  ctx.beginPath();
  ctx.rect(first.x - 8, first.y - 8, 652, first.h + 20);
  ctx.clip();
  all.forEach((p, i) => drawPiece(ctx, p, p.x, p.y + (i % 2 ? away : -away), 1, all, { at }));
  ctx.restore();
  return left;
}

/* ---------- Ready-made ideas ---------- */

const NEUTRAL = { border: false, bright: 100, sat: 100, blur: 0, vig: 0, grain: 0 };
const IDEAS = [
  ['Natural', { layout: 'artwork', height: 700 }],
  ['Cinema', { layout: 'featured', height: 360, bright: 94, sat: 80, vig: 55, grain: 25 }],
  ['Five panels', { layout: 'workshop', height: 600, sat: 110 }],
  ['Neon', { layout: 'artwork', height: 700, border: true, bright: 104, sat: 165, vig: 45 }],
  ['Black & white', { layout: 'featured', height: 800, sat: 0, vig: 35, grain: 30 }],
  ['Dream', { layout: 'artwork', height: 500, bright: 112, sat: 125, blur: 2, vig: 15 }]
].map(([name, set]) => [name, { ...NEUTRAL, ...set, gap: set.layout === 'workshop' ? 4 : 8 }]);

function setControls(values) {
  for (const [id, v] of Object.entries(values)) {
    if (typeof v === 'boolean') $(id).checked = v;
    else $(id).value = v;
  }
}

// Renders every idea on the current image, then restores the settings.
function renderIdeas() {
  const keys = Object.keys(IDEAS[0][1]);
  const before = Object.fromEntries(keys.map(k => [k, $(k).type === 'checkbox' ? $(k).checked : $(k).value]));
  const { panX, panY, view } = state, sliding = slideStart;
  state.view = 'profile';
  slideStart = -1e9;
  still = true;
  IDEAS.forEach(([, set], i) => {
    setControls(set);
    if (state.image) renderArt();
    renderFinal();
    const left = drawStage();
    const ctx = $('ideas').children[i].firstChild.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage($('stage'), 474 - left, 206, 676, 869, 0, 0, 224, 288);
    Object.assign(state, { panX, panY });
  });
  setControls(before);
  state.view = view;
  slideStart = sliding;
  still = false;
  if (state.image) renderArt();
  renderFinal();
  drawStage();
}

let ideasTimer;
function refreshIdeas() {
  if (!state.started) return;
  clearTimeout(ideasTimer);
  ideasTimer = setTimeout(renderIdeas, slid() < 1 ? 700 : 200);
}

// The most vivid color in the image, used for the border.
function vividColor(image) {
  const c = makeCanvas(32, 32), ctx = c.getContext('2d');
  ctx.drawImage(image, 0, 0, 32, 32);
  const d = ctx.getImageData(0, 0, 32, 32).data;
  let best = [255, 255, 255], score = 40;
  for (let i = 0; i < d.length; i += 4) {
    const p = [d[i], d[i + 1], d[i + 2]], max = Math.max(...p), s = (max - Math.min(...p)) * max / 255;
    if (s > score) { score = s; best = p.map(v => v * 255 / max); }
  }
  return css(best);
}

/* ---------- Updates ---------- */

let level = 0, queued = false;
function update(from = 'stage') {
  if (!state.started) return;
  level = Math.max(level, { stage: 1, final: 2, art: 3 }[from]);
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    const l = level;
    queued = false;
    level = 0;
    if (l > 2) renderArt();
    if (l > 1) renderFinal();
    if (state.mode === 'avatar') renderAvatar();
    else drawStage();
    paintMood();
    syncUi();
  });
}

// The editor takes its light from the picture being edited.
function paintMood() {
  const ctx = $('mood').getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(state.mode === 'avatar' ? avatarCrop().src : final, 0, 0, 48, 30);
}

const UNITS = { zoom: '×', avZoom: '×', avBright: '%', avSat: '%', textY: '%', bright: '%', sat: '%', vig: '%', grain: '%', motionAmount: '%', motionSpeed: ' / 5' };

function syncUi() {
  const editing = state.page === 'editor', avatar = state.mode === 'avatar';
  document.body.classList.toggle('editing', editing);
  $('empty').hidden = state.page !== 'home';
  $('pageGuide').hidden = state.page !== 'guide';
  $('editor').hidden = !editing;
  $('source').hidden = editing;
  $('downloads').hidden = !editing || avatar;
  $('saveAvatarMain').hidden = !editing || !avatar;
  ['ideas', 'stageShowcase', 'panelShowcase'].forEach(id => { $(id).hidden = avatar; });
  ['frames', 'stageAvatar', 'panelAvatar'].forEach(id => { $(id).hidden = !avatar; });
  const here = editing ? (avatar ? '#avatar' : '#showcase') : state.page === 'guide' ? '#guide' : '';
  document.querySelectorAll('.nav a').forEach(a => {
    if (a.getAttribute('href') === here) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  $('avZoom').value = avatarCrop().zoom;
  $('avColor').value = avatarColor();
  $('avArtwork').hidden = !av.image;
  $('avSource').textContent = t(av.image ? 'Using a separate image.' : 'Using your showcase artwork. You can choose a different image just for the profile picture.');
  [...$('frames').children].forEach(b => b.setAttribute('aria-pressed', b.dataset.frame === av.frame));
  document.querySelectorAll('[data-nick]').forEach(n => { n.textContent = $('text').value.trim() || t('Your nickname'); });
  [...$('ideas').children].forEach((b, i) => b.setAttribute('aria-pressed', state.idea === i));
  const moves = motion.key !== 'none';
  [...$('motions').children].forEach(b => b.setAttribute('aria-pressed', b.dataset.motion === motion.key));
  $('motionControls').hidden = $('saveStill').hidden = !moves;
  $('motionColorRow').hidden = !MOTIONS[motion.key][1];
  $('motionColor').value = motionColor();
  $('motionPause').textContent = t(motion.paused ? 'Play preview' : 'Pause preview');
  if (!exporting) $('savePieces').firstChild.data = t(moves ? 'Download GIFs' : 'Download pieces');
  if (editing && !avatar) {
    if (!$('pane-motion').hidden) drawMotionThumbs();
    playMotion();
  }
  $('bgRow').hidden = !state.image;
  document.querySelectorAll('.panel input[type=range]').forEach(i => {
    i.closest('label').querySelector('output').textContent = i.value + (UNITS[i.id] || ' px');
    i.style.setProperty('--fill', `${(i.value - i.min) / (i.max - i.min) * 100}%`);
  });
  document.querySelectorAll('[data-layout]').forEach(b => b.setAttribute('aria-pressed', b.dataset.layout === $('layout').value));
  const all = pieces(), size = p => `${p.out} × ${Math.round(p.h * p.out / p.w)} px`;
  $('sizes').textContent = all.length === 1 ? t('You get one piece, {0}.', size(all[0]))
    : all.length === 2 ? t('You get two pieces, {0} and {1}.', size(all[0]), size(all[1]))
    : `${t('You get five pieces, {0} each.', size(all[0]))} ${t('Steam\'s upload page no longer accepts them for the Workshop showcase.')}`;
  document.querySelectorAll('[data-style]').forEach(b => b.setAttribute('aria-pressed', state.started && !state.image && b.dataset.style === state.style));
  document.querySelectorAll('[data-palette]').forEach(b => b.setAttribute('aria-pressed', PALETTES[b.dataset.palette][1].join() === state.colors.join()));
  document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === state.view));
  document.querySelectorAll('#colors input').forEach((i, k) => { i.value = state.colors[k]; });
  $('zoomRow').hidden = $('flip').hidden = !state.image;
  $('colorSection').hidden = $('shuffle').hidden = !state.started || !!state.image;
  $('stage').classList.toggle('draggable', !!state.image);
  $('hint').textContent = t(!state.started ? ''
    : !state.image ? 'Pick an idea or adjust the controls.'
    : $('hasBg').checked ? 'To line up with your background, use the original Steam file and keep zoom at 1×.'
    : 'Drag the preview to reposition the image.');
}

/* ---------- Export ---------- */

const toBlob = canvas => new Promise((resolve, reject) => canvas.toBlob(
  blob => (blob ? resolve(blob) : reject(new Error(t('The PNG could not be created.')))), 'image/png'));

function saveBlob(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

const save = async (canvas, name) => saveBlob(await toBlob(canvas), `${name}.png`);

const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1;
  return n;
});

function crc32(bytes) {
  let c = -1;
  for (const b of bytes) c = CRC[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

// Minimal ZIP without compression: PNG files are already compressed.
function zip(files) {
  const parts = [], central = [];
  let offset = 0;
  const record = fields => {
    const v = new DataView(new ArrayBuffer(fields.reduce((n, [size]) => n + size, 0)));
    let at = 0;
    for (const [size, value] of fields) {
      if (size === 2) v.setUint16(at, value, true);
      else v.setUint32(at, value, true);
      at += size;
    }
    return new Uint8Array(v.buffer);
  };
  for (const { name, bytes } of files) {
    const label = new TextEncoder().encode(name);
    // Version, flags, method, time, date (1 Jan 1980), CRC, sizes, name and extra lengths.
    const common = [[2, 20], [2, 0], [2, 0], [2, 0], [2, 33], [4, crc32(bytes)],
      [4, bytes.length], [4, bytes.length], [2, label.length], [2, 0]];
    const local = record([[4, 0x04034b50], ...common]);
    parts.push(local, label, bytes);
    central.push(record([[4, 0x02014b50], [2, 20], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, offset]]), label);
    offset += local.length + label.length + bytes.length;
  }
  const size = central.reduce((n, p) => n + p.length, 0);
  const end = record([[4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, size], [4, offset], [2, 0]]);
  return new Blob([...parts, ...central, end], { type: 'application/zip' });
}

function pieceCanvas(p, all) {
  const k = p.out / p.w, c = makeCanvas(p.out, Math.round(p.h * k));
  drawPiece(c.getContext('2d'), p, 0, 0, k, all);
  return c;
}

let sayTimer;
function say(message, link, href) {
  clearTimeout(sayTimer);
  $('status').textContent = message;
  if (link) $('status').append(Object.assign(document.createElement('a'), { href, textContent: link, onclick: () => say('') }));
  if (message) sayTimer = setTimeout(() => { $('status').textContent = ''; }, link ? 14000 : 7000);
}

async function report(job, done, link, href) {
  $('more').open = false;
  try {
    await job();
    say(typeof done === 'function' ? done() : t(done), link && t(link), href);
  } catch (e) {
    say(t('Download failed. {0}', e.message));
  }
}

// One file as it is, several in a ZIP.
function savePieces(files, type) {
  if (files.length === 1) return saveBlob(new Blob([files[0].bytes], { type }), files[0].name);
  saveBlob(zip(files), 'showcase-pieces.zip');
}
const UPLOAD_HELP = ['See how to put it on Steam', '#guide-upload'];

const saveStill = () => report(async () => {
  const all = pieces();
  savePieces(await Promise.all(all.map(async p => ({
    name: `${p.name}.png`,
    bytes: new Uint8Array(await (await toBlob(pieceCanvas(p, all))).arrayBuffer())
  }))), 'image/png');
}, 'Download started.', ...UPLOAD_HELP);

async function saveMoving() {
  if (exporting) return;
  const all = pieces(), box = showcase(), button = $('savePieces');
  const from = makeCanvas(box.w, box.h);
  from.getContext('2d', { willReadFrequently: true }).drawImage(final, -box.x, -box.y);
  const progress = v => {
    button.firstChild.data = t('Making GIFs {0}%', Math.round(v * 100));
    button.style.setProperty('--done', `${v * 100}%`);
  };
  let largest = 0;
  // Nothing may change until every frame is drawn.
  exporting = button.disabled = $('editor').inert = true;
  button.classList.add('busy');
  progress(0);
  say('');
  await report(async () => {
    const files = await makeGifs(all.map(p => ({
      width: p.out,
      height: Math.round(p.h * p.out / p.w),
      draw: (ctx, at) => drawPiece(ctx, p, 0, 0, p.out / p.w, all, { at, from, left: box.x, top: box.y })
    })), SPEEDS[num('motionSpeed') - 1], progress);
    largest = Math.max(...files.map(f => f.length));
    savePieces(files.map((bytes, i) => ({ name: `${all[i].name}.gif`, bytes })), 'image/gif');
  }, () => t('Download started. The largest GIF is {0} MB.', (largest / 1e6).toLocaleString(lang, { maximumFractionDigits: 1 })), ...UPLOAD_HELP);
  exporting = button.disabled = $('editor').inert = false;
  button.classList.remove('busy');
  syncUi();
}
$('savePieces').onclick = () => (motion.key === 'none' ? saveStill() : saveMoving());
$('saveStill').onclick = saveStill;
$('saveArt').onclick = () => report(() => save(final, 'full-image'), 'Download started.');
$('saveAvatar').onclick = $('saveAvatarMain').onclick = () => report(() => save(avatarCanvas(), 'profile-picture'), 'Download started.', 'See how to put it on Steam', '#guide-picture');

/* ---------- Controls ---------- */

const caption = text => Object.assign(document.createElement('span'), { textContent: text });

// The palette each scene is pictured with.
const SCENE_PALETTE = { mountains: 0, nebula: 4, synthwave: 0, aurora: 1, waves: 3, city: 2 };
const scenes = {};

function pickScene(key) {
  if (exporting) return;
  state.image = null;
  if (!av.image) centerAvatar();
  $('file').value = '';
  $('hasBg').checked = false;
  if (!state.started || state.style !== key) slidePieces();
  state.started = true;
  state.style = key;
  // A scene opens in the colors of its picture, unless the user chose their own.
  if (!state.ownColors) state.colors = [...PALETTES[SCENE_PALETTE[key]][1]];
  update('art');
  refreshIdeas();
}

for (const [key, [label]] of Object.entries(STYLES)) {
  for (const place of ['scenes', 'styles']) {
    const b = Object.assign(document.createElement('button'), { type: 'button' });
    b.append(makeCanvas(320, 200), caption(label));
    b.onclick = () => { pickScene(key); go('showcase'); };
    if (place === 'styles') b.dataset.style = key;
    else b.onpointerenter = b.onfocus = () => showScene(key);
    $(place).append(b);
  }
}

// First screen: a Steam profile in front of a scene. Its pieces are windows onto
// the same picture, so they stay lined up with it wherever the profile moves.
const MOCK = {
  w: 660, h: 520, top: 184, tall: 312,
  artwork: [[23, 506], [537, 100]],
  featured: [[15, 630]]
};
const SCENE_LAYOUT = { mountains: 'artwork', nebula: 'featured', synthwave: 'artwork', aurora: 'artwork', waves: 'featured', city: 'featured' };
const SCENE_MOTION = { mountains: 'petals', nebula: 'stars', synthwave: 'border', aurora: 'snow', waves: 'rain', city: 'embers' };
const LONG_AGO = -1e9;
const hero = { key: 'synthwave', before: null, changed: LONG_AGO, born: LONG_AGO, x: 0, y: 0, toX: 0, toY: 0, queued: false };

function requestHero() {
  if (hero.queued) return;
  hero.queued = true;
  requestAnimationFrame(drawHero);
}

function drawHero() {
  hero.queued = false;
  const canvas = $('hero'), scene = scenes[hero.key], w = canvas.clientWidth, h = canvas.clientHeight;
  if (!scene || !w) return;
  const dpr = Math.min(2, devicePixelRatio), cw = Math.round(w * dpr), ch = Math.round(h * dpr);
  if (canvas.width !== cw || canvas.height !== ch) Object.assign(canvas, { width: cw, height: ch });
  const ctx = canvas.getContext('2d'), now = performance.now(), since = now - hero.changed;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingQuality = 'high';
  hero.x += (hero.toX - hero.x) * 0.1;
  hero.y += (hero.toY - hero.y) * 0.1;

  // Where the profile rests, then where it is now.
  const cell = $('mock').getBoundingClientRect(), box = canvas.getBoundingClientRect();
  const k = Math.min(cell.width / MOCK.w, cell.height / MOCK.h, 1.2);
  const restX = cell.left - box.left + (cell.width - MOCK.w * k) / 2;
  const restY = cell.top - box.top + (cell.height - MOCK.h * k) / 2;
  const px = restX + hero.x - (1 - ease((now - hero.born) / 1400)) * 160, py = restY + hero.y;

  // Every scene covers the screen with its focal point behind the pieces.
  const place = s => {
    const z = Math.max(w / s.width, h / s.height) * 1.06, sw = s.width * z, sh = s.height * z;
    const x = clamp(restX + MOCK.w * k / 2 - s.focus[0] * sw, w - sw, 0);
    const y = clamp(restY + (MOCK.top + MOCK.tall / 2) * k - s.focus[1] * sh, h - sh, 0);
    return [x, y, sw, sh];
  };
  const old = since < 1000 && scenes[hero.before];
  ctx.globalAlpha = 1;
  if (old) ctx.drawImage(old, ...place(old));
  ctx.globalAlpha = old ? ease(since / 700) : 1;
  ctx.drawImage(scene, ...place(scene));
  ctx.globalAlpha = 1;

  // Dim the scene so the pieces stand out and the words stay readable.
  ctx.fillStyle = 'rgba(10,16,24,.4)';
  ctx.fillRect(0, 0, w, h);
  const shade = (x0, y0, x1, y1, stops) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    stops.forEach(([at, c]) => g.addColorStop(at, c));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  };
  if (w > 980) shade(w * 0.45, 0, w, 0, [[0, 'rgba(16,24,34,0)'], [0.45, 'rgba(16,24,34,.72)'], [1, 'rgba(16,24,34,.86)']]);
  shade(0, h * 0.6, 0, h, [[0, 'rgba(27,40,56,0)'], [1, '#1b2838']]);

  ctx.save();
  ctx.translate(px, py);
  ctx.scale(k, k);
  ctx.shadowColor = 'rgba(0,0,0,.6)';
  ctx.shadowBlur = 50 * dpr;
  ctx.fillStyle = 'rgba(14,22,32,.8)';
  ctx.fillRect(0, 0, MOCK.w, MOCK.h);
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#53a4c4';
  ctx.fillRect(21, 21, 104, 104);
  const side = scene.width * 420 / W;
  ctx.drawImage(scene, scene.focus[0] * scene.width - side / 2, scene.focus[1] * scene.height - side / 2, side, side, 24, 24, 98, 98);
  label(ctx, t('Your nickname'), 146, 52, 28, '#ffffff');
  ctx.fillStyle = 'rgba(255,255,255,.16)';
  ctx.fillRect(146, 80, 230, 9);
  ctx.fillRect(146, 102, 170, 9);
  levelAndEdit(ctx, 498, 52);
  showcaseBox(ctx, 7, 142, 646, 366, TITLES[SCENE_LAYOUT[hero.key]]);

  const paused = $('scenes').classList.contains('paused');
  const pieces = (s, open) => MOCK[SCENE_LAYOUT[s === scene ? hero.key : hero.before]].forEach(([x, wide], i) => {
    const tall = MOCK.tall * open(i);
    if (!tall) return;
    const [sx, sy, sw, sh] = place(s);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, i % 2 ? MOCK.top + MOCK.tall - tall : MOCK.top, wide, tall);
    ctx.clip();
    ctx.drawImage(s, (sx - px) / k, (sy - py) / k, sw / k, sh / k);
    if (s === scene && !calm.matches) {
      const key = SCENE_MOTION[hero.key], own = MOTIONS[key][1], row = MOCK[SCENE_LAYOUT[hero.key]], end = row[row.length - 1];
      drawMotion(ctx, key, { x: row[0][0], y: MOCK.top, w: end[0] + end[1] - row[0][0], h: MOCK.tall }, paused ? 0.3 : now / 1600 % 1, {
        amount: 0.6, color: hex(own === 'auto' ? PALETTES[SCENE_PALETTE[hero.key]][1][3] : own)
      });
    }
    ctx.restore();
  });
  if (old) {
    ctx.globalAlpha = 1 - ease(since / 400);
    pieces(old, () => 1);
    ctx.globalAlpha = 1;
  }
  pieces(scene, i => ease((since - i * 80) / 640));
  ctx.restore();

  if (since < 1000 || now - hero.born < 1400 || Math.hypot(hero.toX - hero.x, hero.toY - hero.y) > 0.1) requestHero();
  else if (!calm.matches && !paused) setTimeout(requestHero, 38);
}

function showScene(key) {
  if (!scenes[key]) return;
  Object.keys(STYLES).forEach((k, i) => $('scenes').children[i].classList.toggle('on', k === key));
  if (key === hero.key) return;
  hero.before = hero.key;
  hero.key = key;
  hero.changed = calm.matches ? LONG_AGO : performance.now();
  requestHero();
}

function nextScene() {
  const keys = Object.keys(STYLES), at = keys.indexOf(hero.key);
  const next = [...keys.slice(at + 1), ...keys.slice(0, at)].find(k => scenes[k]);
  if (next) showScene(next);
  else setTimeout(nextScene, 1000);
}
$('scenes').addEventListener('animationend', nextScene);
$('pause').onclick = () => {
  const paused = $('scenes').classList.toggle('paused');
  $('pause').setAttribute('aria-pressed', paused);
  requestHero();
};
$('empty').addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse' || calm.matches) return;
  hero.toX = (e.clientX / innerWidth - 0.5) * 60;
  hero.toY = (e.clientY / innerHeight - 0.5) * 32;
  requestHero();
});
$('empty').addEventListener('pointerleave', () => { hero.toX = hero.toY = 0; requestHero(); });
new ResizeObserver(requestHero).observe($('hero'));

// Draws one scene at a time so the page stays responsive.
async function drawScenes() {
  const keys = Object.keys(STYLES), full = makeCanvas(W, H), ctx = full.getContext('2d');
  const first = hero.key;
  for (const key of [first, ...keys.filter(k => k !== first)]) {
    await new Promise(done => setTimeout(done, 20));
    const rand = rng(7);
    ctx.clearRect(0, 0, W, H);
    const [fx, fy] = STYLES[key][1](ctx, PALETTES[SCENE_PALETTE[key]][1].map(hex), rand, makeNoise(rand));
    const scene = scenes[key] = Object.assign(makeCanvas(1600, 1000), { focus: [fx / W, fy / H] });
    scene.getContext('2d').drawImage(full, 0, 0, 1600, 1000);
    for (const place of ['scenes', 'styles']) {
      const thumb = $(place).children[keys.indexOf(key)].firstChild.getContext('2d');
      thumb.imageSmoothingQuality = 'high';
      thumb.drawImage(scene, 0, 0, 320, 200);
    }
    if (key !== first) continue;
    if (!calm.matches) hero.born = hero.changed = performance.now();
    showScene(key);
    requestHero();
    // The guide is illustrated with the same scene.
    scene.toBlob(blob => {
      if (blob) document.documentElement.style.setProperty('--scene', `url(${URL.createObjectURL(blob)})`);
    }, 'image/jpeg', 0.85);
  }
}
drawScenes();
// The browser can drop every drawing, for example when a laptop wakes up.
$('hero').addEventListener('contextrestored', () => { drawScenes(); update('art'); refreshIdeas(); });

PALETTES.forEach(([name, cols], i) => {
  const b = Object.assign(document.createElement('button'), { type: 'button' });
  b.dataset.palette = i;
  b.style.background = `linear-gradient(90deg, ${cols.map((c, k) => `${c} ${k * 20}% ${k * 20 + 20}%`).join(',')})`;
  b.onclick = () => { state.colors = [...cols]; state.ownColors = true; update('art'); refreshIdeas(); };
  $('palettes').append(b);
});
state.colors.forEach((_, i) => {
  const input = Object.assign(document.createElement('input'), { type: 'color' });
  input.oninput = () => { state.colors[i] = input.value; state.ownColors = true; update('art'); refreshIdeas(); };
  $('colors').append(input);
});

IDEAS.forEach(([name, set], i) => {
  const b = Object.assign(document.createElement('button'), { type: 'button' });
  b.append(makeCanvas(224, 288), caption(name));
  b.onclick = () => { setControls(set); state.idea = i; update('art'); slidePieces(); };
  $('ideas').append(b);
});

for (const [key, [name]] of Object.entries(MOTIONS)) {
  const b = Object.assign(document.createElement('button'), { type: 'button' });
  b.dataset.motion = key;
  b.append(makeCanvas(200, 125), caption(name));
  b.onclick = () => { motion.key = key; motion.color = null; update(); };
  $('motions').append(b);
}
['motionAmount', 'motionSpeed'].forEach(id => $(id).addEventListener('input', () => update()));
$('motionColor').addEventListener('input', () => { motion.color = $('motionColor').value; update(); });
$('motionPause').onclick = () => { motion.paused = !motion.paused; update(); };

document.querySelectorAll('[data-view]').forEach(b => { b.onclick = () => { state.view = b.dataset.view; update(); }; });
$('shuffle').onclick = () => { state.seed = Math.floor(Math.random() * 1e9); update('art'); refreshIdeas(); };
// With an uploaded image, changing the showcase also changes the framing.
['height', 'border', 'offX', 'offY', 'gap'].forEach(id => $(id).addEventListener('input', () => { state.idea = null; update('art'); }));
['text', 'font', 'textY'].forEach(id => $(id).addEventListener('input', () => { update(); refreshIdeas(); }));
$('hasBg').addEventListener('input', () => {
  state.panX = state.panY = 0;
  update('art');
  refreshIdeas();
});
document.querySelectorAll('[data-layout]').forEach(b => {
  b.onclick = () => {
    $('layout').value = b.dataset.layout;
    $('gap').value = b.dataset.layout === 'workshop' ? 4 : 8;
    state.idea = null;
    update('art');
    slidePieces();
  };
});

const tabs = [...document.querySelectorAll('[role=tab]')];
function openTab(tab) {
  tabs.forEach(t => {
    t.setAttribute('aria-selected', t === tab);
    t.tabIndex = t === tab ? 0 : -1;
    $(t.getAttribute('aria-controls')).hidden = t !== tab;
  });
  syncUi();
}
tabs.forEach((tab, i) => {
  tab.onclick = () => openTab(tab);
  tab.onkeydown = e => {
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const next = tabs[(to + tabs.length) % tabs.length];
    openTab(next);
    next.focus();
  };
});

addEventListener('click', e => { if (!$('more').contains(e.target)) $('more').open = false; });
addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !$('more').open) return;
  $('more').open = false;
  $('more').querySelector('summary').focus();
});
['bright', 'sat', 'blur', 'vig', 'grain'].forEach(id => $(id).addEventListener('input', () => { state.idea = null; update('final'); }));
$('zoom').addEventListener('input', () => { state.zoom = num('zoom'); update('art'); refreshIdeas(); });

// Very large photos are scaled down to keep editing responsive.
function toCanvas(source, mirror = false) {
  const k = Math.min(1, 4096 / Math.max(source.width, source.height));
  const c = makeCanvas(Math.max(1, Math.round(source.width * k)), Math.max(1, Math.round(source.height * k)));
  const ctx = c.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  if (mirror) {
    ctx.translate(c.width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(source, 0, 0, c.width, c.height);
  return c;
}

$('flip').onclick = () => {
  state.image = toCanvas(state.image, true);
  state.panX *= -1;
  update('art');
  refreshIdeas();
};
$('reset').onclick = () => {
  const { bright, sat, blur, vig, grain } = NEUTRAL;
  setControls({ bright, sat, blur, vig, grain });
  state.idea = null;
  update('final');
};

let loadId = 0;
async function loadImage(file) {
  if (!file || exporting) return;
  const id = ++loadId, forAvatar = state.page === 'editor' && state.mode === 'avatar';
  try {
    const bitmap = await createImageBitmap(file);
    if (id !== loadId) return;
    if (forAvatar) {
      av.image = toCanvas(bitmap);
      av.accent = vividColor(av.image);
      centerAvatar();
      say('');
      update();
      return;
    }
    state.image = toCanvas(bitmap);
    if (!av.image) centerAvatar();
    state.zoom = $('zoom').value = 1;
    state.panX = state.panY = 0;
    state.accent = vividColor(state.image);
    state.started = true;
    state.idea = 0;
    setControls(IDEAS[0][1]);
    // 1920 × 1200 is the classic Steam background size; the user can untick it.
    $('hasBg').checked = state.image.width === 1920 && state.image.height === 1200;
    say('');
    update('art');
    slidePieces();
    refreshIdeas();
    go('showcase');
  } catch {
    say(t('This file could not be opened. Try a JPG, PNG or WebP image.'));
  }
}
$('choose').onclick = $('chooseHome').onclick = $('avChoose').onclick = () => $('file').click();
$('file').onchange = e => {
  loadImage(e.target.files[0]);
  e.target.value = '';  // so the same file can be chosen again
};
addEventListener('paste', e => {
  const file = [...e.clipboardData.files].find(f => f.type.startsWith('image/'));
  if (file) loadImage(file);
});
addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('dropping'); });
addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('dropping'); });
addEventListener('drop', e => {
  e.preventDefault();
  document.body.classList.remove('dropping');
  loadImage(e.dataTransfer.files[0]);
});

let drag = null;
$('stage').addEventListener('pointerdown', e => {
  if (!state.image) return;
  drag = [e.clientX, e.clientY];
  $('stage').setPointerCapture(e.pointerId);
});
$('stage').addEventListener('pointermove', e => {
  if (!drag) return;
  const k = $('stage').width / $('stage').clientWidth;
  state.panX += (e.clientX - drag[0]) * k;
  state.panY += (e.clientY - drag[1]) * k;
  drag = [e.clientX, e.clientY];
  update('art');
});
['pointerup', 'pointercancel'].forEach(t => $('stage').addEventListener(t, () => {
  if (drag) refreshIdeas();
  drag = null;
}));

/* ---------- Profile picture controls ---------- */

for (const [key, [label]] of Object.entries(FRAMES)) {
  const b = Object.assign(document.createElement('button'), { type: 'button' });
  b.dataset.frame = key;
  b.append(makeCanvas(200, 200), caption(label));
  b.onclick = () => { av.frame = key; update(); };
  $('frames').append(b);
}
$('avZoom').addEventListener('input', () => zoomAvatar(num('avZoom')));
$('avCenter').onclick = () => { centerAvatar(); update(); };
$('avArtwork').onclick = () => { av.image = null; centerAvatar(); update(); };
$('avColor').addEventListener('input', () => {
  av.color = $('avColor').value;
  // A color needs a frame to show up in.
  if (av.frame === 'clean') av.frame = 'line';
  update();
});
['avBright', 'avSat'].forEach(id => $(id).addEventListener('input', () => update()));

let avDrag = null;
$('avBig').addEventListener('pointerdown', e => {
  avDrag = [e.clientX, e.clientY];
  $('avBig').setPointerCapture(e.pointerId);
});
$('avBig').addEventListener('pointermove', e => {
  if (!avDrag) return;
  const k = avatarCrop().s / $('avBig').clientWidth;
  moveAvatar((avDrag[0] - e.clientX) * k, (avDrag[1] - e.clientY) * k);
  avDrag = [e.clientX, e.clientY];
});
['pointerup', 'pointercancel'].forEach(t => $('avBig').addEventListener(t, () => { avDrag = null; }));
$('avBig').addEventListener('wheel', e => {
  e.preventDefault();
  zoomAvatar(avatarCrop().zoom * Math.exp(-clamp(e.deltaY, -100, 100) * 0.0012));
}, { passive: false });
$('avBig').addEventListener('keydown', e => {
  const move = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
  if (!move) return;
  e.preventDefault();
  const step = avatarCrop().s * 0.03;
  moveAvatar(move[0] * step, move[1] * step);
});

/* ---------- Pages: the address says which one is open ---------- */

function route() {
  const at = location.hash.slice(1);
  if (at.startsWith('guide')) state.page = 'guide';
  else if (at === 'avatar') {
    if (!state.started) pickScene('nebula');
    state.page = 'editor';
    state.mode = 'avatar';
  } else if (at === 'showcase' && state.started) {
    state.page = 'editor';
    state.mode = 'showcase';
  } else state.page = 'home';
  syncUi();
  update();
  const section = at.startsWith('guide-') && $(at);
  if (section) section.scrollIntoView();
  else scrollTo(0, 0);
}
function go(at) {
  if (location.hash === `#${at}`) route();
  else location.hash = at;
}
addEventListener('hashchange', route);

// The guide is rewritten when the language changes, so this listens from outside it.
$('pageGuide').addEventListener('click', async e => {
  const button = e.target.closest('[data-copy]');
  if (!button) return;
  const code = button.parentElement.querySelector('code');
  try {
    await navigator.clipboard.writeText(code.textContent);
    say(t('Line copied. Paste it only on Steam\'s upload page.'));
  } catch {
    getSelection().selectAllChildren(code);
    say(t('Press Ctrl+C to copy the selected line.'));
  }
});

/* ---------- Translating the page ---------- */

// Remembers every English text once; switching language only rewrites them.
const TEXTS = [], GUIDE_EN = $('pageGuide').innerHTML, TITLE_EN = document.title;
{
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const node = walk.currentNode, text = node.data.trim();
    if (!text || node.parentElement.closest('script, #pageGuide, .langs')) continue;
    TEXTS.push([text, v => { node.data = node.data.replace(node.data.trim(), () => v); }]);
  }
  document.querySelectorAll('[aria-label], [placeholder]').forEach(el => {
    if (el.closest('#pageGuide, [data-lang]')) return;
    for (const name of ['aria-label', 'placeholder']) {
      if (el.hasAttribute(name)) TEXTS.push([el.getAttribute(name), v => el.setAttribute(name, v)]);
    }
  });
  const about = document.querySelector('meta[name=description]');
  TEXTS.push([about.content, v => { about.content = v; }]);
}

function translate() {
  document.documentElement.lang = lang;
  document.title = t(TITLE_EN);
  document.body.dataset.drop = t('Drop the image to open it');
  TEXTS.forEach(([text, set]) => set(t(text)));
  $('pageGuide').innerHTML = lang === 'it' ? IT_GUIDE : GUIDE_EN;
  document.querySelectorAll('[data-palette]').forEach(b => {
    b.title = t(PALETTES[b.dataset.palette][0]);
    b.setAttribute('aria-label', t('{0} palette', b.title));
  });
  [...$('colors').children].forEach((c, i) => c.setAttribute('aria-label', t('Color {0} of 5, dark to light', i + 1)));
  document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === lang));
}

document.querySelectorAll('[data-lang]').forEach(b => {
  b.onclick = () => {
    lang = b.dataset.lang;
    try { localStorage.setItem('language', lang); } catch { /* the choice just lasts until the page closes */ }
    say('');
    translate();
    syncUi();
    update();
    requestHero();
    if (state.started) refreshIdeas();
  };
});
translate();
route();
