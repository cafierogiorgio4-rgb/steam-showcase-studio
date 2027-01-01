'use strict';

/* ---------- Moving effects ---------- */
// An effect draws one moment of a loop on top of the picture. `at` runs from 0 to 1,
// and 1 looks exactly like 0. `box` is the whole showcase, so every piece shows its
// own part of the same movement.

const TURN = Math.PI * 2;
const FRAMES_PER_LOOP = 40;
const SPEEDS = [7, 5, 4, 3, 2];  // hundredths of a second per frame, from slow to fast

// Particles travel in chains: during one loop each one reaches the place of the next,
// so the movement never jumps. `u` is how far along its path a particle is.
function chains(rand, at, count, links, draw) {
  for (let i = 0; i < count; i++) {
    const s = [rand(), rand(), rand(), rand()], n = links[0] + Math.floor(rand() * (links[1] - links[0] + 1));
    for (let k = 0; k < n; k++) draw(((k + at) / n + s[3]) % 1, s);
  }
}

// A soft dot, drawn once for each color and then only scaled.
const dots = {};
function dot(ctx, x, y, r, color, alpha) {
  const key = color.join();
  if (!dots[key]) {
    const c = dots[key] = makeCanvas(64, 64), g = c.getContext('2d');
    const fill = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    [[0, 1], [0.18, 0.75], [0.45, 0.2], [1, 0]].forEach(([p, a]) => fill.addColorStop(p, css(color, a)));
    g.fillStyle = fill;
    g.fillRect(0, 0, 64, 64);
  }
  ctx.globalAlpha = alpha;
  ctx.drawImage(dots[key], x - r, y - r, r * 2, r * 2);
}

const MOTIONS = {
  none: ['None'],

  snow: ['Snow', '#ffffff', ({ ctx, box, at, rand, amount, color, area }) => {
    chains(rand, at, 5 + amount * 68 * area, [4, 7], (u, [a, b, c]) => {
      const x = box.x + a * box.w + Math.sin(TURN * (u * 2 + c)) * 16;
      dot(ctx, x, box.y - 12 + u * (box.h + 24), 2.6 + b * b * 9, color, 0.6 + c * 0.4);
    });
  }],

  rain: ['Rain', '#cfe6ff', ({ ctx, box, at, rand, amount, color, area }) => {
    ctx.strokeStyle = css(color);
    ctx.lineWidth = 1.5;
    chains(rand, at, 12 + amount * 190 * area, [1, 2], (u, [a, b, c]) => {
      const long = 16 + b * 34, y = box.y - long + u * (box.h + long * 2);
      const x = box.x + a * (box.w + box.h * 0.15) - (y - box.y) * 0.15;
      ctx.globalAlpha = 0.2 + c * 0.45;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - long * 0.15, y + long);
      ctx.stroke();
    });
  }],

  petals: ['Petals', '#ffb3d1', ({ ctx, box, at, rand, amount, color, area }) => {
    chains(rand, at, 2 + amount * 15 * area, [4, 6], (u, [a, b, c]) => {
      const size = 6 + b * 8, turn = TURN * (u * 2 + c);
      ctx.save();
      ctx.translate(box.x - 30 + a * box.w + u * 90 + Math.sin(turn) * 22, box.y - 16 + u * (box.h + 32));
      ctx.rotate(turn);
      ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(turn * 1.5 + a * 3)));
      ctx.globalAlpha = 0.75 + c * 0.25;
      ctx.fillStyle = css(mixRgb(color, [255, 255, 255], a * 0.45));
      ctx.beginPath();
      ctx.moveTo(-size, 0);
      ctx.bezierCurveTo(-size * 0.4, -size * 0.9, size * 0.8, -size * 0.7, size * 0.8, -size * 0.12);
      ctx.lineTo(size * 0.55, 0);
      ctx.lineTo(size * 0.8, size * 0.12);
      ctx.bezierCurveTo(size * 0.8, size * 0.7, -size * 0.4, size * 0.9, -size, 0);
      ctx.fill();
      ctx.restore();
    });
  }],

  embers: ['Embers', '#ff9a3d', ({ ctx, box, at, rand, amount, color, area }) => {
    ctx.globalCompositeOperation = 'lighter';
    const core = mixRgb(color, [255, 255, 255], 0.65);
    chains(rand, at, 3 + amount * 26 * area, [3, 5], (u, [a, b, c]) => {
      const x = box.x + a * box.w + Math.sin(TURN * (u * 2 + b)) * 20 + (c - 0.5) * 60 * u;
      const y = box.y + box.h + 8 - u * box.h * (0.45 + c * 0.6), life = Math.sin(Math.PI * u), r = 1 + b * 2.2;
      dot(ctx, x, y, r * 5, color, life * 0.7);
      dot(ctx, x, y, r * 1.8, core, life);
    });
  }],

  stars: ['Stars', '#ffffff', ({ ctx, box, at, rand, amount, color, area }) => {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 8 + amount * 150 * area; i++) {
      const x = box.x + rand() * box.w, y = box.y + rand() * box.h, big = rand() ** 3, phase = rand();
      const light = Math.max(0, Math.sin(TURN * (at + phase))) ** 2, r = (6 + big * 24) * (0.6 + light * 0.4);
      if (light < 0.01) continue;
      dot(ctx, x, y, r * 0.55, color, light);
      if (big < 0.12) continue;
      ctx.fillStyle = css(color);
      ctx.globalAlpha = light * 0.9;
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const d = k % 2 ? r * 0.07 : r, turn = k * TURN / 8;
        ctx.lineTo(x + Math.cos(turn) * d, y + Math.sin(turn) * d);
      }
      ctx.fill();
    }
  }],

  sheen: ['Light sweep', '#ffffff', ({ ctx, box, at, amount, color }) => {
    const wide = 50 + box.w * 0.16, lean = box.h * 0.35, p = at / 0.65;
    if (p >= 1) return;
    const x = box.x - wide - lean + p * (box.w + wide * 2 + lean);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.2 + amount * 0.55;
    // The gradient runs across the band, which leans to the right.
    const t = lean / box.h, k = 1 / (1 + t * t);
    const g = ctx.createLinearGradient(x, box.y + box.h, x + wide * k, box.y + box.h + wide * k * t);
    g.addColorStop(0, css(color, 0));
    g.addColorStop(0.5, css(color, 0.8));
    g.addColorStop(0.56, css(color, 0.45));
    g.addColorStop(1, css(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x, box.y + box.h);
    ctx.lineTo(x + wide, box.y + box.h);
    ctx.lineTo(x + wide + lean, box.y);
    ctx.lineTo(x + lean, box.y);
    ctx.fill();
  }],

  glitch: ['Glitch', null, ({ ctx, box, at, amount, paint }) => {
    const frame = Math.floor(at * FRAMES_PER_LOOP + 0.001) % FRAMES_PER_LOOP;
    if (!(frame < 6 || (frame > 16 && frame < 22) || (frame > 26 && frame < 29))) return;
    const rand = rng((frame >> 1) * 97 + 5), reach = 8 + amount * 46;
    const strip = (y, h, dx, tint) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(box.x, y, box.w, h);
      ctx.clip();
      ctx.save();
      ctx.translate(dx, 0);
      paint();
      ctx.globalCompositeOperation = 'lighten';
      ctx.globalAlpha = 0.5;
      ctx.translate(dx * 0.6, 0);
      paint();
      ctx.restore();
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = tint;
      ctx.fillRect(box.x, y, box.w, h);
      ctx.restore();
    };
    for (let i = 0; i < 4 + amount * 9; i++) {
      const h = box.h * (0.008 + rand() ** 2 * 0.1), y = box.y + rand() * (box.h - h);
      strip(y, h, (rand() - 0.5) * 2 * reach, ['rgba(0,220,255,.3)', 'rgba(255,0,120,.3)', 'rgba(0,0,0,0)'][Math.floor(rand() * 3)]);
    }
  }],

  border: ['Border light', 'auto', ({ ctx, box, at, amount, color, scale }) => {
    const round = (box.w + box.h) * 2, inset = 3 * scale;
    const point = d => {
      d = ((d % round) + round) % round;
      if (d < box.w) return [box.x + d, box.y + inset];
      d -= box.w;
      if (d < box.h) return [box.x + box.w - inset, box.y + d];
      d -= box.h;
      if (d < box.w) return [box.x + box.w - d, box.y + box.h - inset];
      return [box.x + inset, box.y + box.h - (d - box.w)];
    };
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = css(color, 0.35);
    ctx.lineWidth = 2 * scale;
    ctx.strokeRect(box.x + inset, box.y + inset, box.w - inset * 2, box.h - inset * 2);
    const core = mixRgb(color, [255, 255, 255], 0.7), steps = 60, tail = round * (0.08 + amount * 0.2);
    for (let light = 0; light < 2; light++) {
      for (let i = steps; i >= 0; i--) {
        const [x, y] = point((light + at) / 2 * round - i / steps * tail), fade = (1 - i / steps) ** 1.6;
        dot(ctx, x, y, 26 * scale * (0.4 + fade * 0.6), color, fade * 0.35);
        if (!i) continue;
        ctx.globalAlpha = fade;
        ctx.strokeStyle = css(core);
        ctx.lineWidth = 4 * scale;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(...point((light + at) / 2 * round - (i - 1) / steps * tail));
        ctx.stroke();
      }
    }
  }]
};

// `paint` draws the picture under the effect again, for the effects that move it.
function drawMotion(ctx, key, box, at, { amount, color, paint, scale = 1 }) {
  ctx.save();
  MOTIONS[key][2]({ ctx, box, at, amount, color, paint, scale, rand: rng(11), area: box.w * box.h / 430000 });
  ctx.restore();
}

/* ---------- GIF files ---------- */

// Up to `size` colors that stand for all the pixels in the samples.
function makePalette(samples, size) {
  const sums = new Float64Array(32768 * 4);
  for (const px of samples) {
    for (let i = 0; i < px.length; i += 4) {
      const b = ((px[i] >> 3) << 10 | (px[i + 1] >> 3) << 5 | px[i + 2] >> 3) * 4;
      sums[b]++;
      sums[b + 1] += px[i];
      sums[b + 2] += px[i + 1];
      sums[b + 3] += px[i + 2];
    }
  }
  const colors = [];  // [how many, r, g, b]
  for (let b = 0; b < sums.length; b += 4) {
    const n = sums[b];
    if (n) colors.push([n, sums[b + 1] / n, sums[b + 2] / n, sums[b + 3] / n]);
  }
  // Keep splitting the group whose colors differ most.
  const group = list => {
    let n = 0;
    const mean = [0, 0, 0], spread = [0, 0, 0];
    for (const c of list) { n += c[0]; for (let k = 0; k < 3; k++) mean[k] += c[0] * c[k + 1]; }
    for (let k = 0; k < 3; k++) mean[k] /= n;
    for (const c of list) for (let k = 0; k < 3; k++) spread[k] += c[0] * (c[k + 1] - mean[k]) ** 2;
    const axis = spread.indexOf(Math.max(...spread));
    return { list, mean, axis, error: list.length > 1 ? spread[0] + spread[1] + spread[2] : 0 };
  };
  const groups = [group(colors)];
  while (groups.length < size) {
    let worst = 0;
    groups.forEach((g, i) => { if (g.error > groups[worst].error) worst = i; });
    const { list, mean, axis, error } = groups[worst];
    if (!error) break;
    groups.splice(worst, 1, group(list.filter(c => c[axis + 1] <= mean[axis])), group(list.filter(c => c[axis + 1] > mean[axis])));
  }
  let palette = groups.map(g => g.mean), miss = 0;
  for (let round = 0; round < 3; round++) {
    const next = palette.map(() => [0, 0, 0, 0]);
    let error = 0, all = 0;
    for (const c of colors) {
      const i = nearest(palette, c[1], c[2], c[3]), p = palette[i], to = next[i];
      error += c[0] * ((c[1] - p[0]) ** 2 + (c[2] - p[1]) ** 2 + (c[3] - p[2]) ** 2);
      all += c[0];
      to[0] += c[0];
      for (let k = 1; k < 4; k++) to[k] += c[0] * c[k];
    }
    palette = next.map((s, i) => (s[0] ? [s[1] / s[0], s[2] / s[0], s[3] / s[0]] : palette[i]));
    miss = Math.sqrt(error / all / 3);
  }
  return { palette: palette.map(c => c.map(Math.round)), miss };
}

function nearest(palette, r, g, b) {
  let best = 0, least = Infinity;
  for (let i = 0; i < palette.length; i++) {
    const p = palette[i], x = p[0] - r, y = p[1] - g, z = p[2] - b, d = x * x * 2 + y * y * 4 + z * z;
    if (d < least) { least = d; best = i; }
  }
  return best;
}

// A file that grows as bytes are added.
function byteWriter() {
  let bytes = new Uint8Array(1 << 18), at = 0;
  const byte = v => {
    if (at === bytes.length) {
      const more = new Uint8Array(at * 2);
      more.set(bytes);
      bytes = more;
    }
    bytes[at++] = v;
  };
  return {
    byte,
    short: v => { byte(v & 255); byte(v >> 8); },
    text: s => { for (const c of s) byte(c.charCodeAt(0)); },
    size: () => at,
    done: () => bytes.slice(0, at)
  };
}

// LZW compression, as GIF expects it. The table remembers which round wrote each
// entry, so starting again does not mean clearing it.
const lzwTable = new Int32Array(1 << 20);
let lzwRound = 0;
function writeLzw(out, pixels) {
  const block = new Uint8Array(255);
  let used = 0, held = 0, bits = 0, width = 9, next = 258;
  const flush = () => {
    if (!used) return;
    out.byte(used);
    for (let i = 0; i < used; i++) out.byte(block[i]);
    used = 0;
  };
  const put = code => {
    held |= code << bits;
    bits += width;
    while (bits >= 8) {
      block[used++] = held & 255;
      held >>>= 8;
      bits -= 8;
      if (used === 255) flush();
    }
  };
  const restart = () => {
    put(256);
    width = 9;
    next = 258;
    if (++lzwRound >= 1 << 19) { lzwTable.fill(0); lzwRound = 1; }
  };
  out.byte(8);
  restart();
  let code = pixels[0];
  for (let i = 1; i < pixels.length; i++) {
    const v = pixels[i], key = code << 8 | v, found = lzwTable[key];
    if (found >>> 12 === lzwRound) { code = found & 4095; continue; }
    put(code);
    if (next < 4096) {
      lzwTable[key] = lzwRound << 12 | next++;
      if (next > 1 << width && width < 12) width++;
    } else restart();
    code = v;
  }
  put(code);
  // The reader has one more entry by now, which can make its codes longer.
  if (next === 1 << width && width < 12) width++;
  put(257);
  if (bits) block[used++] = held & 255;
  flush();
  out.byte(0);
}

// Lets the page breathe between frames, even when it is in the background.
const breather = new MessageChannel();
const breathe = () => new Promise(done => { breather.port1.onmessage = done; breather.port2.postMessage(0); });

// Only the pixels that change are stored after the first frame. Changes smaller than
// `tolerance` are skipped: nobody sees them and they would make the file much bigger.
async function makeGif({ width, height, frames, delay, colors, tolerance, draw, onFrame, limit }) {
  const canvas = makeCanvas(width, height), ctx = canvas.getContext('2d', { willReadFrequently: true });
  const pixelsAt = i => {
    ctx.clearRect(0, 0, width, height);
    draw(ctx, i / frames);
    return ctx.getImageData(0, 0, width, height).data;
  };
  const { palette, miss } = makePalette([0, 0.2, 0.4, 0.6, 0.8].map(p => pixelsAt(Math.round(p * frames))), colors);
  const KEEP = 255, match = new Int16Array(1 << 18).fill(-1), strength = clamp(miss * 2.6, 1.5, 22);
  const pattern = Float32Array.from({ length: 64 }, (_, i) => {
    let v = 0;
    for (let b = 0, x = i & 7, y = i >> 3; b < 3; b++) v = v * 4 + (((x >> b) & 1) ^ ((y >> b) & 1)) * 2 + ((y >> b) & 1);
    return ((v + 0.5) / 64 - 0.5) * strength;
  });

  const out = byteWriter();
  out.text('GIF89a');
  out.short(width);
  out.short(height);
  out.byte(0xF7);  // 256 colors for the whole file
  out.short(0);
  for (let i = 0; i < 256; i++) (palette[i] || [0, 0, 0]).forEach(out.byte);
  out.short(0xFF21);
  out.byte(11);
  out.text('NETSCAPE2.0');
  out.byte(3);
  out.byte(1);
  out.short(0);  // repeat forever
  out.byte(0);

  const shown = new Uint8ClampedArray(width * height * 4), index = new Uint8Array(width * height);
  for (let f = 0; f < frames; f++) {
    const px = pixelsAt(f);
    let left = width, right = -1, top = height, bottom = -1;
    for (let y = 0, i = 0, j = 0; y < height; y++) {
      for (let x = 0; x < width; x++, i += 4, j++) {
        const r = px[i], g = px[i + 1], b = px[i + 2];
        if (f && Math.abs(r - shown[i]) + Math.abs(g - shown[i + 1]) + Math.abs(b - shown[i + 2]) <= tolerance) {
          index[j] = KEEP;
          continue;
        }
        shown[i] = r;
        shown[i + 1] = g;
        shown[i + 2] = b;
        const d = pattern[(y & 7) << 3 | x & 7];
        const R = clamp(r + d, 0, 255) >> 2, G = clamp(g + d, 0, 255) >> 2, B = clamp(b + d, 0, 255) >> 2, key = R << 12 | G << 6 | B;
        if (match[key] < 0) match[key] = nearest(palette, R * 4 + 2, G * 4 + 2, B * 4 + 2);
        index[j] = match[key];
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        bottom = y;
      }
    }
    if (right < 0) left = right = top = bottom = 0;
    const w = right - left + 1, h = bottom - top + 1, part = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) part.set(index.subarray((top + y) * width + left, (top + y) * width + right + 1), y * w);
    out.short(0xF921);
    out.byte(4);
    out.byte(f ? 5 : 4);  // leave the frame in place; later frames have see-through pixels
    out.short(delay);
    out.byte(KEEP);
    out.byte(0);
    out.byte(0x2C);
    [left, top, w, h].forEach(out.short);
    out.byte(0);
    writeLzw(out, part);
    if (out.size() > limit) return null;
    onFrame();
    await breathe();
  }
  out.byte(0x3B);
  return out.done();
}

// Steam accepts up to 5 MB per file. Each attempt is lighter than the one before, and
// all the pieces use the same one: with different frames they would drift apart.
const GIF_LIMIT = 4.8e6;
const GIF_ATTEMPTS = [
  { frames: 40, colors: 255, tolerance: 5 },
  { frames: 40, colors: 200, tolerance: 20 },
  { frames: 30, colors: 160, tolerance: 30 },
  { frames: 20, colors: 96, tolerance: 40 },
  { frames: 12, colors: 64, tolerance: 54 }
];

async function makeGifs(pictures, delay, onProgress) {
  for (const attempt of GIF_ATTEMPTS) {
    const files = [], total = pictures.length * attempt.frames;
    let done = 0;
    const onFrame = () => onProgress(++done / total);
    for (const p of pictures) {
      const file = await makeGif({ ...p, ...attempt, delay: Math.round(delay * FRAMES_PER_LOOP / attempt.frames), limit: GIF_LIMIT, onFrame });
      if (!file) break;
      files.push(file);
    }
    if (files.length === pictures.length) return files;
  }
  throw new Error(t('The pieces are too heavy for Steam. Lower the height or the amount of motion.'));
}
