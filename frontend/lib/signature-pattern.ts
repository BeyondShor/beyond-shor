/**
 * Turns a signature into its pattern: a sum of 6 to 17 plane waves. Such a sum is
 * a flat slice through a function that is periodic on a lattice with one dimension
 * per wave, i.e. a quasicrystal. The same
 * signature always gives the same picture, a different one a different picture.
 */

import { sha512 } from '@noble/hashes/sha2.js';

const TAU = 2 * Math.PI;
const PARAMS = 64;
const SYMMETRIES = [5, 7, 8, 9, 10, 11, 12];
const OVERTONES = [1.618, 1.414, 1.732, 2];

export interface SignaturePattern {
  /** Solid areas, viewBox 0 0 1000 1000, fill-rule evenodd */
  solid: string;
  /** Hatched areas, same coordinates */
  hatched: string;
  /** Direction of the hatching in degrees */
  angle: number;
  /** Number of waves, i.e. dimensions of the lattice the picture is a slice through */
  dimensions: number;
}

/** 64 parameters from the whole signature: one flipped bit changes all of them. */
function parameters(signatureHex: string): Uint8Array {
  const bytes = Uint8Array.from({ length: signatureHex.length >> 1 }, (_, i) => parseInt(signatureHex.slice(i * 2, i * 2 + 2), 16));
  return sha512(bytes);
}

type Wave = { fx: number; fy: number; phase: number; weight: number };

function waves(p: Uint8Array, scale: number) {
  const unit = (i: number) => p[i % PARAMS] / 255;
  const n = SYMMETRIES[p[0] % SYMMETRIES.length];
  const count = n % 2 ? n : n / 2;
  const turn = (p[1] / 256) * Math.PI;
  const overtone = OVERTONES[p[5] % OVERTONES.length];
  const list: Wave[] = [];
  for (let i = 0; i < count; i++) {
    const angle = turn + i * (n % 2 ? TAU / n : Math.PI / count);
    const q = 8 + 4 * i;
    const f = scale * (1 + (unit(q) - 0.5) * 0.06);
    list.push({
      fx: f * Math.cos(angle),
      fy: f * Math.sin(angle),
      phase: (unit(q + 1) - 0.5) * 0.7,
      weight: 1 + (unit(q + 2) - 0.5) * 1.1,
    });
    if (i % 2 === p[4] % 2) {
      const g = f * overtone;
      list.push({
        fx: g * Math.cos(angle + Math.PI / n),
        fy: g * Math.sin(angle + Math.PI / n),
        phase: (unit(q + 3) - 0.5) * 0.4,
        weight: 0.35 + 0.4 * unit(6),
      });
    }
  }
  return { list, cx: 0.5 + (unit(2) - 0.5) * 0.44, cy: 0.5 + (unit(3) - 0.5) * 0.44 };
}

/** Outlines of { z > level } as closed loops (marching squares on a padded grid). */
function outlines(z: Float64Array, side: number, level: number, sign: 1 | -1): string {
  const cell = 1000 / (side - 3);
  const at = (x: number, y: number) =>
    x === 0 || y === 0 || x === side - 1 || y === side - 1 ? -9 : sign * z[y * side + x] - level;
  // One crossing per grid edge: key = 2 * index for horizontal, + 1 for vertical edges
  const point = (key: number): [number, number] => {
    const i = key >> 1;
    const x = i % side;
    const y = (i - x) / side;
    const a = at(x, y);
    const b = key & 1 ? at(x, y + 1) : at(x + 1, y);
    const t = a / (a - b);
    return [(x - 1 + (key & 1 ? 0 : t)) * cell, (y - 1 + (key & 1 ? t : 0)) * cell];
  };
  const next = new Map<number, number>();
  for (let y = 0; y < side - 1; y++) {
    for (let x = 0; x < side - 1; x++) {
      const i = y * side + x;
      const tl = at(x, y) > 0;
      const tr = at(x + 1, y) > 0;
      const br = at(x + 1, y + 1) > 0;
      const bl = at(x, y + 1) > 0;
      const top = 2 * i;
      const left = 2 * i + 1;
      const right = 2 * (i + 1) + 1;
      const bottom = 2 * (i + side);
      // Inside stays on the right-hand side; saddles are always cut apart
      if (tl && !bl && !tr) next.set(top, left);
      if (tr && !tl && !br) next.set(right, top);
      if (br && !tr && !bl) next.set(bottom, right);
      if (bl && !br && !tl) next.set(left, bottom);
      if (tl && tr && !bl && !br) next.set(right, left);
      if (tr && br && !tl && !bl) next.set(bottom, top);
      if (br && bl && !tl && !tr) next.set(left, right);
      if (bl && tl && !tr && !br) next.set(top, bottom);
      if (!tl && tr && br && bl) next.set(left, top);
      if (tl && !tr && br && bl) next.set(top, right);
      if (tl && tr && !br && bl) next.set(right, bottom);
      if (tl && tr && br && !bl) next.set(bottom, left);
    }
  }
  let path = '';
  while (next.size > 0) {
    const start = next.keys().next().value as number;
    let key: number | undefined = start;
    let px = 0;
    let py = 0;
    let loop = '';
    let steps = 0;
    while (key !== undefined && next.has(key)) {
      const [fx, fy] = point(key);
      const x = Math.round(fx);
      const y = Math.round(fy);
      if (steps === 0) loop = `M${x} ${y}l`;
      else if (x !== px || y !== py) {
        const dy = y - py;
        loop += `${x - px}${dy < 0 ? '' : ' '}${dy} `;
      }
      px = x;
      py = y;
      steps++;
      const following: number | undefined = next.get(key);
      next.delete(key);
      key = following;
    }
    // a contour smaller than a pixel rounds to a single point: nothing to draw
    if (steps > 3 && !loop.endsWith('l')) path += `${loop.trimEnd()}z`;
  }
  return path;
}

/**
 * @param detail `full` for large pictures, `small` for thumbnails: a closer
 *   look at the same lattice, so that the shapes stay legible at 72 px.
 */
export function signaturePattern(signatureHex: string, detail: 'full' | 'small'): SignaturePattern {
  const p = parameters(signatureHex);
  const { list, cx, cy } = waves(p, detail === 'full' ? 5.2 : 2.9);
  const side = (detail === 'full' ? 88 : 34) + 3;
  const norm = Math.sqrt(list.reduce((s, w) => s + w.weight ** 2, 0) / 2);
  const z = new Float64Array(side * side);
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const u = (x - 1) / (side - 3) - cx;
      const v = (y - 1) / (side - 3) - cy;
      let sum = 0;
      for (const w of list) sum += w.weight * Math.cos(TAU * (w.fx * u + w.fy * v) + w.phase);
      z[y * side + x] = sum / norm;
    }
  }
  const above = (level: number) => outlines(z, side, level, 1);
  return {
    solid: above(0.75) + above(1.5) + above(2) + outlines(z, side, 1.45, -1),
    hatched: above(-0.55) + above(0.45),
    angle: Math.round((p[7] / 255) * 180),
    dimensions: list.length,
  };
}
