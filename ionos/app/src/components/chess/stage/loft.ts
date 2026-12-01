import * as THREE from "three";

/** Smooth interpolation through a table of rows (uniform Catmull-Rom on every column). */
function catmull(vals: number[], t: number) {
  const n = vals.length - 1;
  const i = Math.min(n - 1, Math.max(0, Math.floor(t)));
  const u = t - i;
  const p0 = vals[Math.max(0, i - 1)];
  const p1 = vals[i];
  const p2 = vals[i + 1];
  const p3 = vals[Math.min(n, i + 2)];
  return 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u * u * u);
}

export function smoothRows(rows: number[][], per = 6): number[][] {
  const n = rows.length - 1;
  const cols = rows[0].map((_, c) => rows.map((r) => r[c]));
  const out: number[][] = [];
  for (let i = 0; i <= n * per; i++) out.push(cols.map((col) => catmull(col, i / per)));
  return out;
}

/** Look a value up in a smooth table that is sorted by its first column. */
export function lookup(rows: number[][], y: number): number[] {
  const n = rows.length;
  if (y <= rows[0][0]) return rows[0];
  if (y >= rows[n - 1][0]) return rows[n - 1];
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (rows[mid][0] <= y) lo = mid;
    else hi = mid;
  }
  const a = rows[lo];
  const b = rows[hi];
  const f = (y - a[0]) / (b[0] - a[0] || 1);
  return a.map((v, i) => v + (b[i] - v) * f);
}

/** Interpolate keyframes [[x, v], …] smoothly (x increasing). */
export function keys(kf: [number, number][]) {
  const rows = smoothRows(kf, 8);
  return (x: number) => lookup(rows, x)[1];
}

export const sgnPow = (v: number, e: number) => Math.sign(v) * Math.pow(Math.abs(v), e);

/** Build an indexed grid mesh: J+1 rows × K(+1) columns. */
export function grid(J: number, K: number, fn: (j: number, k: number, out: THREE.Vector3) => void, closed = true, flip = false): THREE.BufferGeometry {
  const cols = closed ? K : K + 1;
  const pos = new Float32Array((J + 1) * cols * 3);
  const uv = new Float32Array((J + 1) * cols * 2);
  const v = new THREE.Vector3();
  for (let j = 0; j <= J; j++) {
    for (let k = 0; k < cols; k++) {
      fn(j, k, v);
      const i = j * cols + k;
      pos[i * 3] = v.x;
      pos[i * 3 + 1] = v.y;
      pos[i * 3 + 2] = v.z;
      uv[i * 2] = k / K;
      uv[i * 2 + 1] = j / J;
    }
  }
  const idx: number[] = [];
  for (let j = 0; j < J; j++) {
    for (let k = 0; k < K; k++) {
      const k1 = closed ? (k + 1) % K : k + 1;
      const a = j * cols + k;
      const b = j * cols + k1;
      const c = (j + 1) * cols + k;
      const d = (j + 1) * cols + k1;
      if (flip) idx.push(a, b, c, b, d, c);
      else idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A radial profile (lathe) of unit height along +Y with absolute radii: [t 0..1, radius]. */
export function limb(profile: [number, number][], t0 = 0, t1 = 1, seg = 24): THREE.BufferGeometry {
  const f = keys(profile);
  const pts: THREE.Vector2[] = [new THREE.Vector2(0.001, t0)];
  const n = 14;
  for (let i = 0; i <= n; i++) {
    const t = t0 + ((t1 - t0) * i) / n;
    pts.push(new THREE.Vector2(Math.max(0.001, f(t)), t));
  }
  pts.push(new THREE.Vector2(0.001, t1));
  return new THREE.LatheGeometry(pts, seg);
}
