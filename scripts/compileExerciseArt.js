#!/usr/bin/env node
/* global __dirname, process */
/**
 * Build-time compiler for Workout Guide CC BY-SA 4.0 exercise art (302 exercises x 3 SVG frames).
 *
 * Usage:
 *   node scripts/compileExerciseArt.js [path/to/workout-guide-package]
 *   WORKOUT_GUIDE_ASSETS=path/to/workout-guide-package node scripts/compileExerciseArt.js
 *
 * The package directory must contain manifest.json and assets/<slug>/frame-{1,2,3}.svg. It defaults
 * to ../_reference/bryllim_workout-guide/packages/workout-guide, next to the repo root.
 *
 * Output (src/features/training/data):
 *   exerciseArtThumbs.ts  always bundled: frame 1 only, integer grid, specks removed, plus the per
 *                         exercise viewBox and the index of any skipped (too heavy) frame.
 *   exerciseArtFrames.ts  lazy detail frames (only the kept frames), 1-unit grid, relative commands.
 *   exerciseManifest.ts   per-exercise attribution metadata.
 *
 * Frame skip rule: a frame is dropped only when its line weight (ink area / half the outline
 * length, i.e. the mean stroke width) is >= 1.35x the median of the other frames. A heavier frame
 * makes the animation pulse thin/bold. At most one frame per exercise is dropped.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const WG_DIR = path.resolve(
  process.argv[2] ||
    process.env.WORKOUT_GUIDE_ASSETS ||
    path.join(ROOT, '..', '_reference', 'bryllim_workout-guide', 'packages', 'workout-guide')
);
const OUT_DATA_DIR = path.join(ROOT, 'src', 'features', 'training', 'data');
const PROTOTYPE_EX_FILE = path.join(
  ROOT,
  'docs',
  'training',
  'prototype',
  'js',
  'data',
  'exercises.js'
);

const SKIP_WEIGHT_RATIO = 1.35;
// 0.5 would be 12 MB for the kept frames (8 MB budget); 1 unit is ~0.3 dp at 128 dp and reads clean.
const DETAIL_GRID = 1;
const DETAIL_MIN_SUBPATH_UNITS = 2;
const THUMB_GRID = 1;
const THUMB_MIN_SUBPATH_UNITS = 10;
const FRAMES_BUDGET_BYTES = 8 * 1024 * 1024;
const THUMBS_BUDGET_BYTES = 2.5 * 1024 * 1024;

// ---------------------------------------------------------------------------------------------
// Source path parsing -> absolute subpaths made of L / C / Q segments
// ---------------------------------------------------------------------------------------------

const SVG_CMD_RE = /[MLHVCSQTAZmlhvcsqtaz]/;
const SVG_NUM_RE = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/;
const ARITY = {
  Z: 0,
  H: 1,
  V: 1,
  M: 2,
  L: 2,
  T: 2,
  S: 4,
  Q: 4,
  C: 6,
  A: 7,
};

function tokenize(d) {
  const tokens = [];
  let i = 0;
  let cmd = '';
  let argIdx = 0;
  while (i < d.length) {
    const ch = d[i];
    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' || ch === ',') {
      i++;
      continue;
    }
    if (SVG_CMD_RE.test(ch)) {
      cmd = ch;
      argIdx = 0;
      tokens.push({ cmd: ch });
      i++;
      continue;
    }
    if ((cmd === 'A' || cmd === 'a') && (argIdx % 7 === 3 || argIdx % 7 === 4)) {
      if (ch === '0' || ch === '1') {
        tokens.push({ num: Number(ch) });
        argIdx++;
        i++;
        continue;
      }
      throw new Error(`Invalid arc flag '${ch}' at index ${i}`);
    }
    const m = SVG_NUM_RE.exec(d.slice(i));
    if (!m) throw new Error(`Unexpected token '${ch}' at index ${i}`);
    tokens.push({ num: Number(m[0]) });
    argIdx++;
    i += m[0].length;
  }
  return tokens;
}

function arcToCubics(x1, y1, rx, ry, phiDeg, fa, fs_, x2, y2) {
  if (x1 === x2 && y1 === y2) return [];
  rx = Math.abs(rx);
  ry = Math.abs(ry);
  if (rx === 0 || ry === 0) return [{ t: 'L', p: [x2, y2] }];
  const phi = (phiDeg * Math.PI) / 180;
  const cosPhi = Math.cos(phi);
  const sinPhi = Math.sin(phi);
  const dx = (x1 - x2) / 2;
  const dy = (y1 - y2) / 2;
  const x1p = cosPhi * dx + sinPhi * dy;
  const y1p = -sinPhi * dx + cosPhi * dy;
  const lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lambda > 1) {
    const s = Math.sqrt(lambda);
    rx *= s;
    ry *= s;
  }
  const num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
  const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
  let coef = den === 0 ? 0 : Math.sqrt(Math.max(0, num / den));
  if (fa === fs_) coef = -coef;
  const cxp = (coef * rx * y1p) / ry;
  const cyp = (-coef * ry * x1p) / rx;
  const cx = cosPhi * cxp - sinPhi * cyp + (x1 + x2) / 2;
  const cy = sinPhi * cxp + cosPhi * cyp + (y1 + y2) / 2;
  const ang = (ux, uy, vx, vy) => {
    const a = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
    return a;
  };
  const th1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
  let dth = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
  if (!fs_ && dth > 0) dth -= 2 * Math.PI;
  else if (fs_ && dth < 0) dth += 2 * Math.PI;
  const n = Math.max(1, Math.ceil(Math.abs(dth) / (Math.PI / 2) - 1e-9));
  const step = dth / n;
  const k = (4 / 3) * Math.tan(step / 4);
  const out = [];
  let t = th1;
  const pt = a => {
    const c_ = Math.cos(a);
    const s_ = Math.sin(a);
    return [cx + rx * cosPhi * c_ - ry * sinPhi * s_, cy + rx * sinPhi * c_ + ry * cosPhi * s_];
  };
  const deriv = a => [
    -rx * cosPhi * Math.sin(a) - ry * sinPhi * Math.cos(a),
    -rx * sinPhi * Math.sin(a) + ry * cosPhi * Math.cos(a),
  ];
  for (let i = 0; i < n; i++) {
    const a0 = t;
    const a1 = t + step;
    const p0 = pt(a0);
    const p1 = i === n - 1 ? [x2, y2] : pt(a1);
    const d0 = deriv(a0);
    const d1 = deriv(a1);
    out.push({
      t: 'C',
      c1: [p0[0] + k * d0[0], p0[1] + k * d0[1]],
      c2: [p1[0] - k * d1[0], p1[1] - k * d1[1]],
      p: p1,
      smooth: false,
    });
    t = a1;
  }
  return out;
}

/** Returns [{ start:[x,y], segs:[{t:'L'|'C'|'Q', ...}] }]. Every subpath is treated as closed. */
function parseToSubpaths(d) {
  const tokens = tokenize(d);
  const subpaths = [];
  let sub = null;
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  let lastC2 = null; // previous cubic 2nd control (for S)
  let lastQ = null; // previous quad control (for T)

  const begin = () => {
    sub = { start: [cx, cy], segs: [] };
    subpaths.push(sub);
    sx = cx;
    sy = cy;
  };
  const ensure = () => {
    if (!sub) begin();
  };

  let i = 0;
  while (i < tokens.length) {
    const tok = tokens[i];
    if (!tok.cmd) throw new Error('Path data started without a command');
    const raw = tok.cmd;
    const up = raw.toUpperCase();
    const rel = raw !== up;
    i++;
    const arity = ARITY[up];
    if (arity === 0) {
      cx = sx;
      cy = sy;
      sub = null;
      lastC2 = null;
      lastQ = null;
      continue;
    }
    let first = true;
    while (i < tokens.length && tokens[i].num !== undefined) {
      const a = [];
      for (let k = 0; k < arity; k++) {
        const t = tokens[i + k];
        if (!t || t.num === undefined) throw new Error(`Command ${raw} has too few arguments`);
        a.push(t.num);
      }
      i += arity;
      const ox = rel ? cx : 0;
      const oy = rel ? cy : 0;
      if (up === 'M') {
        if (first) {
          cx = a[0] + ox;
          cy = a[1] + oy;
          sub = null;
          begin();
        } else {
          ensure();
          cx = a[0] + ox;
          cy = a[1] + oy;
          sub.segs.push({ t: 'L', p: [cx, cy] });
        }
        lastC2 = null;
        lastQ = null;
      } else if (up === 'L' || up === 'H' || up === 'V') {
        ensure();
        if (up === 'L') {
          cx = a[0] + ox;
          cy = a[1] + oy;
        } else if (up === 'H') cx = a[0] + (rel ? cx : 0);
        else cy = a[0] + (rel ? cy : 0);
        sub.segs.push({ t: 'L', p: [cx, cy] });
        lastC2 = null;
        lastQ = null;
      } else if (up === 'C' || up === 'S') {
        ensure();
        let c1;
        let c2;
        let p;
        let smooth = false;
        if (up === 'C') {
          c1 = [a[0] + ox, a[1] + oy];
          c2 = [a[2] + ox, a[3] + oy];
          p = [a[4] + ox, a[5] + oy];
          if (lastC2) {
            const rx_ = 2 * cx - lastC2[0];
            const ry_ = 2 * cy - lastC2[1];
            if (Math.abs(rx_ - c1[0]) < 0.01 && Math.abs(ry_ - c1[1]) < 0.01) smooth = true;
          }
        } else {
          c1 = lastC2 ? [2 * cx - lastC2[0], 2 * cy - lastC2[1]] : [cx, cy];
          c2 = [a[0] + ox, a[1] + oy];
          p = [a[2] + ox, a[3] + oy];
          smooth = !!lastC2;
        }
        sub.segs.push({ t: 'C', c1, c2, p, smooth });
        lastC2 = c2;
        lastQ = null;
        cx = p[0];
        cy = p[1];
      } else if (up === 'Q' || up === 'T') {
        ensure();
        let c;
        let p;
        if (up === 'Q') {
          c = [a[0] + ox, a[1] + oy];
          p = [a[2] + ox, a[3] + oy];
        } else {
          c = lastQ ? [2 * cx - lastQ[0], 2 * cy - lastQ[1]] : [cx, cy];
          p = [a[0] + ox, a[1] + oy];
        }
        sub.segs.push({ t: 'Q', c, p });
        lastQ = c;
        lastC2 = null;
        cx = p[0];
        cy = p[1];
      } else if (up === 'A') {
        ensure();
        const p = [a[5] + ox, a[6] + oy];
        for (const s of arcToCubics(cx, cy, a[0], a[1], a[2], a[3], a[4], p[0], p[1])) {
          sub.segs.push(s);
        }
        cx = p[0];
        cy = p[1];
        lastC2 = null;
        lastQ = null;
      }
      first = false;
    }
  }
  return subpaths.filter(s => s.segs.length > 0);
}

// ---------------------------------------------------------------------------------------------
// Geometry measurement
// ---------------------------------------------------------------------------------------------

function flatten(sub) {
  const pts = [sub.start.slice()];
  let [cx, cy] = sub.start;
  for (const s of sub.segs) {
    if (s.t === 'L') {
      pts.push(s.p.slice());
    } else if (s.t === 'C') {
      for (let k = 1; k <= 8; k++) {
        const t = k / 8;
        const u = 1 - t;
        pts.push([
          u * u * u * cx + 3 * u * u * t * s.c1[0] + 3 * u * t * t * s.c2[0] + t * t * t * s.p[0],
          u * u * u * cy + 3 * u * u * t * s.c1[1] + 3 * u * t * t * s.c2[1] + t * t * t * s.p[1],
        ]);
      }
    } else {
      for (let k = 1; k <= 6; k++) {
        const t = k / 6;
        const u = 1 - t;
        pts.push([
          u * u * cx + 2 * u * t * s.c[0] + t * t * s.p[0],
          u * u * cy + 2 * u * t * s.c[1] + t * t * s.p[1],
        ]);
      }
    }
    cx = s.p[0];
    cy = s.p[1];
  }
  return pts;
}

function polyStats(pts) {
  let area = 0;
  let perim = 0;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    area += x1 * y2 - x2 * y1;
    perim += Math.hypot(x2 - x1, y2 - y1);
    if (x1 < minX) minX = x1;
    if (x1 > maxX) maxX = x1;
    if (y1 < minY) minY = y1;
    if (y1 > maxY) maxY = y1;
  }
  return { area: Math.abs(area) / 2, perim, minX, minY, maxX, maxY };
}

function pointInPoly(x, y, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Mean stroke width of traced line art: even-odd ink area / (outline length / 2). */
function measureFrame(subpaths) {
  const polys = subpaths.map(flatten);
  const stats = polys.map(polyStats);
  let ink = 0;
  let perim = 0;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < polys.length; i++) {
    const st = stats[i];
    let depth = 0;
    const [px, py] = polys[i][0];
    for (let j = 0; j < polys.length; j++) {
      if (i === j) continue;
      const o = stats[j];
      if (px < o.minX || px > o.maxX || py < o.minY || py > o.maxY) continue;
      if (o.area < st.area) continue;
      if (pointInPoly(px, py, polys[j])) depth++;
    }
    ink += depth % 2 === 0 ? st.area : -st.area;
    perim += st.perim;
    if (st.minX < minX) minX = st.minX;
    if (st.minY < minY) minY = st.minY;
    if (st.maxX > maxX) maxX = st.maxX;
    if (st.maxY > maxY) maxY = st.maxY;
  }
  const weight = perim > 0 ? (2 * Math.max(0, ink)) / perim : 0;
  return { weight, bounds: { minX, minY, maxX, maxY }, stats };
}

function median(values) {
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function pickSkippedFrame(weights) {
  let best = null;
  let bestRatio = 0;
  weights.forEach((w, i) => {
    const others = weights.filter((_, j) => j !== i);
    const ratio = w / Math.max(1e-6, median(others));
    if (ratio >= SKIP_WEIGHT_RATIO && ratio > bestRatio) {
      best = i;
      bestRatio = ratio;
    }
  });
  return best;
}

function unionViewBox(boundsList) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const b of boundsList) {
    minX = Math.min(minX, b.minX);
    minY = Math.min(minY, b.minY);
    maxX = Math.max(maxX, b.maxX);
    maxY = Math.max(maxY, b.maxY);
  }
  if (!(maxX > minX) || !(maxY > minY)) return '0 0 512 512';
  const span = Math.max(maxX - minX, maxY - minY);
  const side = Math.min(512, Math.max(128, Math.ceil(span * 1.1)));
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const vx = Math.round(Math.max(0, Math.min(512 - side, cx - side / 2)));
  const vy = Math.round(Math.max(0, Math.min(512 - side, cy - side / 2)));
  return `${vx} ${vy} ${side} ${side}`;
}

// ---------------------------------------------------------------------------------------------
// Emission: grid quantised, relative commands, no leading zeros
// ---------------------------------------------------------------------------------------------

function emitPath(subpaths, grid, validate = true) {
  const q = v => Math.round(v / grid);
  const fmt = n => {
    let s = grid === 1 ? String(n) : String(n * grid);
    if (s.startsWith('0.')) s = s.slice(1);
    else if (s.startsWith('-0.')) s = '-' + s.slice(2);
    return s === '-0' ? '0' : s;
  };
  let out = '';
  let prevCmd = '';
  const put = (cmd, nums) => {
    const omit =
      (cmd === prevCmd && cmd !== 'm' && cmd !== 'z') || (prevCmd === 'm' && cmd === 'l');
    if (!omit) out += cmd;
    for (const n of nums) {
      const s = fmt(n);
      const last = out[out.length - 1];
      if (!SVG_CMD_RE.test(last) && !s.startsWith('-')) out += ' ';
      out += s;
    }
    prevCmd = cmd;
  };
  let cx = 0;
  let cy = 0; // current quantised point (grid units)
  let first = true;
  for (const sub of subpaths) {
    const sx = q(sub.start[0]);
    const sy = q(sub.start[1]);
    const body = [];
    let px = sx;
    let py = sy;
    let prevC2 = null; // previous emitted cubic 2nd control, grid units, absolute
    for (const s of sub.segs) {
      const ex = q(s.p[0]);
      const ey = q(s.p[1]);
      if (s.t === 'L') {
        const dx = ex - px;
        const dy = ey - py;
        if (dx !== 0 || dy !== 0) {
          if (dy === 0) body.push(['h', [dx]]);
          else if (dx === 0) body.push(['v', [dy]]);
          else body.push(['l', [dx, dy]]);
        }
        prevC2 = null;
      } else if (s.t === 'C') {
        const c1x = q(s.c1[0]);
        const c1y = q(s.c1[1]);
        const c2x = q(s.c2[0]);
        const c2y = q(s.c2[1]);
        if (ex === px && ey === py && c1x === px && c1y === py && c2x === px && c2y === py) {
          prevC2 = null;
        } else if (s.smooth && prevC2) {
          body.push(['s', [c2x - px, c2y - py, ex - px, ey - py]]);
          prevC2 = [c2x, c2y];
        } else {
          body.push(['c', [c1x - px, c1y - py, c2x - px, c2y - py, ex - px, ey - py]]);
          prevC2 = [c2x, c2y];
        }
      } else {
        const cqx = q(s.c[0]);
        const cqy = q(s.c[1]);
        if (!(ex === px && ey === py && cqx === px && cqy === py)) {
          body.push(['q', [cqx - px, cqy - py, ex - px, ey - py]]);
        }
        prevC2 = null;
      }
      px = ex;
      py = ey;
    }
    if (body.length === 0) continue;
    if (first) {
      put('M', [sx, sy]);
      first = false;
    } else {
      put('m', [sx - cx, sy - cy]);
    }
    for (const [cmd, nums] of body) put(cmd, nums);
    put('z', []);
    cx = sx;
    cy = sy;
  }
  if (validate) validateEmitted(out);
  return out;
}

function validateEmitted(d) {
  const tokens = tokenize(d);
  let cmd = '';
  let count = 0;
  const check = () => {
    if (!cmd) return;
    const ar = ARITY[cmd.toUpperCase()];
    if (ar === 0 ? count !== 0 : count === 0 || count % ar !== 0) {
      throw new Error(`Emitted path has bad arity for ${cmd}: ${count}`);
    }
  };
  for (const t of tokens) {
    if (t.cmd) {
      check();
      cmd = t.cmd;
      count = 0;
    } else {
      if (!Number.isFinite(t.num)) throw new Error('Non finite number in emitted path');
      count++;
    }
  }
  check();
  if (!/^M/.test(d)) throw new Error('Emitted path must start with M');
}

function dropSpecks(subpaths, minUnits) {
  return subpaths.filter(sub => {
    const st = polyStats(flatten(sub));
    return Math.max(st.maxX - st.minX, st.maxY - st.minY) >= minUnits;
  });
}

function getCorePrioritySlugs() {
  const raw = fs.readFileSync(PROTOTYPE_EX_FILE, 'utf8');
  return new Set([...raw.matchAll(/\bex\(\s*'([^']+)'/g)].map(m => m[1]));
}

function run() {
  const manifestPath = path.join(WG_DIR, 'manifest.json');
  if (!fs.existsSync(manifestPath)) {
    throw new Error(
      `Workout Guide manifest not found at ${manifestPath}. Pass the package directory as an argument or set WORKOUT_GUIDE_ASSETS.`
    );
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const priority = getCorePrioritySlugs();

  const records = [];
  const ratios = [];
  for (const entry of manifest) {
    const slug = entry.slug;
    const parsed = [];
    let valid = true;
    for (const idx of [1, 2, 3]) {
      const svgPath = path.join(WG_DIR, 'assets', slug, `frame-${idx}.svg`);
      if (!fs.existsSync(svgPath)) {
        valid = false;
        break;
      }
      const svg = fs.readFileSync(svgPath, 'utf8');
      const rawPaths = [...svg.matchAll(/<path[^>]*\sd="([^"]+)"/g)].map(m => m[1]);
      if (rawPaths.length === 0) {
        valid = false;
        break;
      }
      const subpaths = rawPaths.flatMap(parseToSubpaths);
      parsed.push({ subpaths, ...measureFrame(subpaths) });
    }
    if (!valid || parsed.length !== 3) continue;

    const weights = parsed.map(p => p.weight);
    const skipIdx = pickSkippedFrame(weights);
    const keptIdx = [0, 1, 2].filter(i => i !== skipIdx);
    const viewBox = unionViewBox(keptIdx.map(i => parsed[i].bounds));
    ratios.push(Math.max(...weights) / Math.min(...weights));

    const detail = keptIdx.map(i =>
      emitPath(dropSpecks(parsed[i].subpaths, DETAIL_MIN_SUBPATH_UNITS), DETAIL_GRID)
    );
    const thumb = emitPath(
      dropSpecks(parsed[keptIdx[0]].subpaths, THUMB_MIN_SUBPATH_UNITS),
      THUMB_GRID
    );

    records.push({
      slug,
      name: entry.name,
      exerciseType: entry.exerciseType || 'weight_reps',
      equipment: entry.equipment || 'Bodyweight',
      primaryMuscle: entry.primaryMuscle || 'Full Body',
      secondaryMuscles: Array.isArray(entry.secondaryMuscles) ? entry.secondaryMuscles : [],
      isStretch: !!entry.isStretch,
      detail,
      thumb,
      skipIdx,
      viewBox,
      attribution: {
        creator: entry.attribution?.creator || 'Bryl Lim',
        creatorUrl: entry.attribution?.creatorUrl || 'https://bryllim.com',
        license: entry.attribution?.license || 'CC BY-SA 4.0',
        licenseUrl:
          entry.attribution?.licenseUrl || 'https://creativecommons.org/licenses/by-sa/4.0/',
        sourceName: entry.attribution?.source?.name || null,
        sourceUrl: entry.attribution?.source?.url || null,
        changes: entry.attribution?.source?.changes || null,
      },
    });
  }

  // isCore marks the ~120 priority exercises (kept in the manifest for catalog metadata).
  const coreSlugs = new Set();
  for (const r of records) if (priority.has(r.slug)) coreSlugs.add(r.slug);
  for (const r of records) {
    if (coreSlugs.size >= 120) break;
    if (!r.isStretch && !coreSlugs.has(r.slug)) coreSlugs.add(r.slug);
  }
  for (const r of records) {
    if (coreSlugs.size >= 120) break;
    coreSlugs.add(r.slug);
  }

  const frames = {};
  const thumbs = {};
  const viewBoxes = {};
  const skipped = {};
  const manifestOut = [];
  for (const r of records) {
    frames[r.slug] = r.detail;
    thumbs[r.slug] = r.thumb;
    viewBoxes[r.slug] = r.viewBox;
    if (r.skipIdx !== null) skipped[r.slug] = r.skipIdx;
    manifestOut.push({
      slug: r.slug,
      name: r.name,
      exerciseType: r.exerciseType,
      equipment: r.equipment,
      primaryMuscle: r.primaryMuscle,
      secondaryMuscles: r.secondaryMuscles,
      isStretch: r.isStretch,
      isCore: coreSlugs.has(r.slug),
      attribution: r.attribution,
    });
  }

  fs.mkdirSync(OUT_DATA_DIR, { recursive: true });
  const thumbsFile = path.join(OUT_DATA_DIR, 'exerciseArtThumbs.ts');
  const framesFile = path.join(OUT_DATA_DIR, 'exerciseArtFrames.ts');
  const manifestFile = path.join(OUT_DATA_DIR, 'exerciseManifest.ts');

  fs.writeFileSync(
    thumbsFile,
    `/* eslint-disable */\n// Auto-generated by scripts/compileExerciseArt.js — Workout Guide CC BY-SA 4.0 (${Object.keys(thumbs).length} thumbnails)\n// Line art is redrawn on a coarser grid and specks are removed; see THIRD_PARTY_NOTICES.md.\nexport type ExerciseArtFrames = readonly string[];\n\n/** First kept frame of every exercise, always bundled. */\nexport const EXERCISE_ART_THUMBS: Record<string, string> = ${JSON.stringify(thumbs)};\n\n/** Square viewBox covering every kept frame of the exercise. */\nexport const EXERCISE_ART_VIEWBOX: Record<string, string> = ${JSON.stringify(viewBoxes)};\n\n/** Index (0-2) of the source frame left out because its lines are much heavier than the others. */\nexport const EXERCISE_ART_SKIPPED_FRAME: Record<string, 0 | 1 | 2> = ${JSON.stringify(skipped)};\n`,
    'utf8'
  );
  fs.writeFileSync(
    framesFile,
    `/* eslint-disable */\n// Auto-generated by scripts/compileExerciseArt.js — Workout Guide CC BY-SA 4.0 (${Object.keys(frames).length} exercises, kept frames only)\n// Load lazily through exerciseCatalog; do not import from UI code.\nexport const EXERCISE_ART_FRAMES: Record<string, readonly string[]> = ${JSON.stringify(frames)};\n`,
    'utf8'
  );
  fs.writeFileSync(
    manifestFile,
    `/* eslint-disable */\n// Auto-generated by scripts/compileExerciseArt.js — Verified CC BY-SA 4.0 attribution metadata (${manifestOut.length} exercises)\nexport interface ExerciseArtAttribution {\n  creator: string;\n  creatorUrl: string;\n  license: string;\n  licenseUrl: string;\n  sourceName: string | null;\n  sourceUrl: string | null;\n  changes: string | null;\n}\n\nexport interface ExerciseManifestEntry {\n  slug: string;\n  name: string;\n  exerciseType: string;\n  equipment: string;\n  primaryMuscle: string;\n  secondaryMuscles: string[];\n  isStretch: boolean;\n  isCore: boolean;\n  attribution: ExerciseArtAttribution;\n}\n\nexport const EXERCISE_MANIFEST: ExerciseManifestEntry[] = ${JSON.stringify(manifestOut, null, 2)};\n`,
    'utf8'
  );

  const mb = n => (n / (1024 * 1024)).toFixed(2);
  const framesBytes = fs.statSync(framesFile).size;
  const thumbsBytes = fs.statSync(thumbsFile).size;
  const manifestBytes = fs.statSync(manifestFile).size;
  const skipCount = Object.keys(skipped).length;
  const frameTotal = records.length * 3 - skipCount;

  console.log(`Compiled ${records.length} exercises from ${WG_DIR}`);
  console.log(
    `Frames: ${frameTotal} kept, ${skipCount} skipped (weight >= ${SKIP_WEIGHT_RATIO}x median of the others)`
  );
  const bySkip = [0, 1, 2].map(i => Object.values(skipped).filter(v => v === i).length);
  console.log(`Skipped by frame index: f1=${bySkip[0]} f2=${bySkip[1]} f3=${bySkip[2]}`);
  console.log(
    `Size (raw): frames=${mb(framesBytes)} MB, thumbs=${mb(thumbsBytes)} MB, manifest=${mb(manifestBytes)} MB`
  );
  console.log(
    `Budgets: frames <= ${mb(FRAMES_BUDGET_BYTES)} MB, thumbs <= ${mb(THUMBS_BUDGET_BYTES)} MB`
  );
  if (framesBytes > FRAMES_BUDGET_BYTES) {
    throw new Error(
      `Detail art exceeds ${mb(FRAMES_BUDGET_BYTES)} MB raw budget (${mb(framesBytes)} MB)`
    );
  }
  if (thumbsBytes > THUMBS_BUDGET_BYTES) {
    throw new Error(
      `Thumbnails exceed ${mb(THUMBS_BUDGET_BYTES)} MB raw budget (${mb(thumbsBytes)} MB)`
    );
  }
}

if (require.main === module) run();

module.exports = {
  parseToSubpaths,
  measureFrame,
  emitPath,
  flatten,
  polyStats,
  median,
  pickSkippedFrame,
};
