import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Ornate Staunton-style pieces. Each piece is two merged shapes:
 *  - body: the main carved form (lathe-turned body, battlements, knight head)
 *  - trim: the decorative metalwork (rings, pearls, crowns, mane, crosses)
 * Merging keeps the board light: 2 draw calls per piece.
 */
type G = THREE.BufferGeometry;
type P = [number, number];
type T = { x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number; sx?: number; sy?: number; sz?: number };

const TAU = Math.PI * 2;
const v2 = (pts: P[]) => pts.map(([x, y]) => new THREE.Vector2(x, y));
const smooth = (pts: P[], n = 6) => new THREE.SplineCurve(v2(pts)).getPoints((pts.length - 1) * n);
const clean = (pts: THREE.Vector2[]) =>
  pts.map((p) => new THREE.Vector2(Math.max(0, p.x), p.y)).filter((p, i, a) => i === 0 || p.distanceTo(a[i - 1]) > 1e-4);
const lathe = (...parts: THREE.Vector2[][]): G => new THREE.LatheGeometry(clean(parts.flat()), 40);

const place = (g: G, t: T = {}): G => {
  g.applyMatrix4(
    new THREE.Matrix4().compose(
      new THREE.Vector3(t.x ?? 0, t.y ?? 0, t.z ?? 0),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(t.rx ?? 0, t.ry ?? 0, t.rz ?? 0)),
      new THREE.Vector3(t.sx ?? 1, t.sy ?? 1, t.sz ?? 1),
    ),
  );
  return g;
};

/** Place at radius R around the vertical axis (angle a), tipped outward by `lean`. */
const radial = (g: G, a: number, R: number, y: number, lean = 0): G => {
  const m = new THREE.Matrix4()
    .makeRotationY(-a)
    .multiply(new THREE.Matrix4().makeTranslation(R, y, 0))
    .multiply(new THREE.Matrix4().makeRotationZ(-lean));
  g.applyMatrix4(m);
  return g;
};

const ring = (y: number, R: number, r: number, t: T = {}): G => place(new THREE.TorusGeometry(R, r, 6, 36), { y, rx: Math.PI / 2, ...t });
const ball = (x: number, y: number, z: number, r: number): G => place(new THREE.SphereGeometry(r, 10, 7), { x, y, z });
const pearls = (y: number, R: number, n: number, r: number, off = 0): G[] =>
  Array.from({ length: n }, (_, i) => {
    const a = off + (i / n) * TAU;
    return ball(Math.cos(a) * R, y, Math.sin(a) * R, r);
  });

/** a thin vertical rib that follows a turned profile — the ivory stripes on the crowns */
const rib = (pts: P[], a: number, off: number, rad: number): G => {
  const sm = smooth(pts, 4);
  const curve = new THREE.CatmullRomCurve3(sm.map((p) => new THREE.Vector3(Math.cos(a) * (p.x + off), p.y, Math.sin(a) * (p.x + off))));
  return new THREE.TubeGeometry(curve, sm.length * 2, rad, 5, false);
};
const ribs = (pts: P[], n: number, off = 0.005, rad = 0.0075, start = 0): G[] => Array.from({ length: n }, (_, i) => rib(pts, start + (i / n) * TAU, off, rad));

const merge = (gs: G[]): G => {
  const allIndexed = gs.every((g) => g.index);
  const flat = gs.map((g) => {
    const n = allIndexed || !g.index ? g : g.toNonIndexed();
    for (const k of Object.keys(n.attributes)) if (k !== "position" && k !== "normal" && k !== "uv") n.deleteAttribute(k);
    n.clearGroups();
    return n;
  });
  const out = mergeGeometries(flat, false);
  gs.forEach((g) => g.dispose());
  return out as G;
};

// ---- shared foot: a rounded plinth, a cove, a gold rim and a row of pearls
const foot = (k: number): P[] => ([[0, 0], [0.36, 0], [0.385, 0.012], [0.39, 0.035], [0.375, 0.06], [0.35, 0.07]] as P[]).map(([r, h]) => [r * k, h]);
const cove = (k: number): P[] => ([[0.35, 0.07], [0.31, 0.088], [0.285, 0.125], [0.27, 0.175]] as P[]).map(([r, h]) => [r * k, h]);
const baseBody = (k: number) => [...v2(foot(k)), ...smooth(cove(k), 5)];
const baseTrim = (k: number): G[] => [ring(0.036, 0.39 * k, 0.015), ring(0.18, 0.268 * k, 0.024), ...pearls(0.115, 0.3 * k, 24, 0.021)];

const pawn = () => {
  const body = [
    lathe(
      baseBody(0.9),
      smooth([[0.243, 0.175], [0.17, 0.25], [0.13, 0.34], [0.112, 0.415]], 5),
      v2([[0.19, 0.425], [0.2, 0.445], [0.19, 0.47], [0.13, 0.49], [0.105, 0.51], [0, 0.52]]),
    ),
    ball(0, 0.64, 0, 0.14),
  ];
  const trim = [...baseTrim(0.9), ...pearls(0.447, 0.2, 18, 0.019), ...pearls(0.3, 0.145, 14, 0.015), ...ribs([[0.13, 0.34], [0.112, 0.415]], 12, 0.004, 0.006), ring(0.5, 0.126, 0.02), ring(0.555, 0.12, 0.014)];
  return { body: merge(body), trim: merge(trim) };
};

const rook = () => {
  const body: G[] = [
    lathe(
      baseBody(1),
      smooth([[0.27, 0.175], [0.225, 0.235], [0.2, 0.33], [0.195, 0.5], [0.21, 0.56]], 5),
      v2([[0.25, 0.585], [0.29, 0.6], [0.295, 0.64], [0.295, 0.8], [0.215, 0.8], [0.215, 0.73], [0, 0.73]]),
    ),
  ];
  for (let i = 0; i < 8; i++) body.push(radial(new THREE.BoxGeometry(0.085, 0.11, 0.13), ((i + 0.5) / 8) * TAU, 0.255, 0.855));
  const trim = [
    ...baseTrim(1),
    ring(0.5, 0.2, 0.02),
    ...pearls(0.34, 0.208, 20, 0.02),
    ...ribs([[0.222, 0.245], [0.2, 0.33], [0.196, 0.45]], 14, 0.004, 0.007),
    ring(0.6, 0.29, 0.02),
    ring(0.68, 0.297, 0.012),
    ring(0.76, 0.297, 0.012),
    ring(0.8, 0.298, 0.014),
  ];
  for (let i = 0; i < 8; i++) trim.push(radial(ball(0, 0, 0, 0.022), ((i + 0.5) / 8) * TAU, 0.255, 0.925));
  return { body: merge(body), trim: merge(trim) };
};

const bishop = () => {
  const body = [
    lathe(
      baseBody(1),
      smooth([[0.27, 0.175], [0.2, 0.25], [0.145, 0.4], [0.115, 0.55]], 5),
      v2([[0.19, 0.575], [0.205, 0.6], [0.19, 0.625], [0.125, 0.645]]),
      smooth([[0.125, 0.645], [0.14, 0.68], [0.185, 0.76], [0.197, 0.82], [0.172, 0.9], [0.11, 0.965], [0.05, 0.998], [0, 1.01]], 5),
    ),
  ];
  const trim = [
    ...baseTrim(1),
    ...pearls(0.6, 0.208, 18, 0.018),
    ring(0.568, 0.185, 0.018),
    ring(0.648, 0.13, 0.021),
    ring(0.74, 0.19, 0.013),
    ring(0.9, 0.165, 0.012),
    ...ribs([[0.14, 0.68], [0.185, 0.76], [0.197, 0.82], [0.172, 0.9], [0.11, 0.965]], 18, 0.005, 0.007, 0.17),
    ...ribs([[0.2, 0.25], [0.145, 0.4], [0.118, 0.54]], 12, 0.004, 0.007),
    ball(0, 1.04, 0, 0.056),
    ring(1.0, 0.052, 0.014),
    // the mitre's diagonal slit
    place(new THREE.BoxGeometry(0.022, 0.26, 0.43), { x: 0.045, y: 0.85, rz: -0.62 }),
  ];
  return { body: merge(body), trim: merge(trim) };
};

const crownBody = (bell: P[], rim: P[]) =>
  lathe(
    baseBody(1),
    smooth([[0.27, 0.175], [0.21, 0.25], [0.155, 0.45], [0.125, 0.64]], 5),
    v2([[0.2, 0.665], [0.225, 0.69], [0.205, 0.72], [0.135, 0.745]]),
    smooth(bell, 5),
    v2(rim),
  );

const queen = () => {
  const body: G[] = [
    crownBody(
      [[0.135, 0.745], [0.15, 0.8], [0.19, 0.9], [0.235, 1.0]],
      [[0.26, 1.04], [0.265, 1.065], [0.25, 1.08], [0.2, 1.074], [0.1, 1.06], [0, 1.055]],
    ),
  ];
  const trim: G[] = [
    ...baseTrim(1),
    ...pearls(0.69, 0.226, 20, 0.017),
    ring(0.745, 0.14, 0.02),
    ring(0.57, 0.16, 0.012),
    ring(0.9, 0.2, 0.013),
    ring(1.0, 0.237, 0.017),
    ring(1.045, 0.263, 0.017),
    ...ribs([[0.15, 0.8], [0.19, 0.9], [0.235, 1.0]], 20, 0.005, 0.008),
    ...ribs([[0.21, 0.25], [0.155, 0.45], [0.126, 0.64]], 14, 0.004, 0.007),
    ball(0, 1.125, 0, 0.062),
    ball(0, 1.2, 0, 0.026),
  ];
  const n = 9;
  const lean = 0.28;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    body.push(radial(new THREE.ConeGeometry(0.03, 0.13, 10).translate(0, 0.065, 0), a, 0.232, 1.07, lean));
    trim.push(radial(new THREE.SphereGeometry(0.036, 12, 10).translate(0, 0.15, 0), a, 0.232, 1.07, lean));
  }
  return { body: merge(body), trim: merge(trim) };
};

const king = () => {
  const body: G[] = [
    crownBody(
      [[0.135, 0.745], [0.155, 0.8], [0.2, 0.9], [0.24, 1.0]],
      [[0.26, 1.04], [0.265, 1.065], [0.235, 1.08], [0.1, 1.08], [0, 1.08]],
    ),
  ];
  const trim: G[] = [
    ...baseTrim(1),
    ...pearls(0.69, 0.226, 20, 0.017),
    ring(0.745, 0.14, 0.02),
    ring(0.57, 0.16, 0.012),
    ring(0.9, 0.2, 0.013),
    ring(1.0, 0.24, 0.017),
    ring(1.048, 0.262, 0.017),
    ...ribs([[0.155, 0.8], [0.2, 0.9], [0.24, 1.0]], 20, 0.005, 0.008),
    ...ribs([[0.21, 0.25], [0.155, 0.45], [0.126, 0.64]], 14, 0.004, 0.007),
    ...pearls(1.07, 0.255, 18, 0.019),
    // crossed arches of the crown
    place(new THREE.TorusGeometry(0.2, 0.024, 10, 36, Math.PI), { y: 1.07, sy: 0.82 }),
    place(new THREE.TorusGeometry(0.2, 0.024, 10, 36, Math.PI), { y: 1.07, sy: 0.82, ry: Math.PI / 2 }),
    ball(0, 1.245, 0, 0.05),
    // the cross
    place(new THREE.BoxGeometry(0.046, 0.19, 0.046), { y: 1.35 }),
    place(new THREE.BoxGeometry(0.15, 0.046, 0.046), { y: 1.385 }),
    ball(0, 1.45, 0, 0.026),
    ball(0.075, 1.385, 0, 0.026),
    ball(-0.075, 1.385, 0, 0.026),
  ];
  return { body: merge(body), trim: merge(trim) };
};

// ---- knight: a carved horse head with a braided mane, bridle ring and gem eyes
const KNIGHT_SCALE = 0.86;
const KNIGHT_Y = 0.24;
const knight = () => {
  const s = new THREE.Shape();
  const sp = (pts: P[]) => s.splineThru(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  s.moveTo(-0.22, 0);
  s.lineTo(0.2, 0);
  sp([[0.2, 0.06], [0.15, 0.17], [0.14, 0.27], [0.2, 0.34], [0.29, 0.38], [0.35, 0.41], [0.386, 0.46], [0.376, 0.53], [0.33, 0.57], [0.26, 0.6], [0.205, 0.66], [0.19, 0.72]]);
  s.lineTo(0.15, 0.89);
  s.lineTo(0.09, 0.78);
  sp([[0.0, 0.735], [-0.1, 0.665], [-0.19, 0.52], [-0.24, 0.36], [-0.256, 0.2], [-0.232, 0.07]]);
  s.closePath();
  const head = new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.045, bevelSize: 0.035, bevelSegments: 6, curveSegments: 14 });
  head.translate(0, 0, -0.1);
  place(head, { y: KNIGHT_Y, sx: KNIGHT_SCALE, sy: KNIGHT_SCALE, sz: KNIGHT_SCALE });

  const at = (x: number, y: number): [number, number] => [x * KNIGHT_SCALE, y * KNIGHT_SCALE + KNIGHT_Y];
  const body: G[] = [
    lathe(baseBody(1), smooth([[0.27, 0.175], [0.255, 0.2]], 2), v2([[0.245, 0.225], [0.235, 0.25], [0.2, 0.262], [0, 0.265]])),
    head,
  ];
  const trim: G[] = [...baseTrim(1), ring(0.255, 0.238, 0.02)];

  // mane: a row of gold flames down the neck
  const crest: P[] = [[0.0, 0.752], [-0.06, 0.715], [-0.12, 0.65], [-0.17, 0.57], [-0.21, 0.48], [-0.24, 0.39], [-0.255, 0.3], [-0.26, 0.21]];
  crest.forEach(([x, y], i) => {
    const a = crest[Math.max(0, i - 1)];
    const b = crest[Math.min(crest.length - 1, i + 1)];
    const tx = b[0] - a[0], ty = b[1] - a[1];
    const len = Math.hypot(tx, ty);
    const nx = ty / len, ny = -tx / len; // points up/outward
    const [px, py] = at(x, y);
    const h = 0.12 - i * 0.004;
    const cone = new THREE.ConeGeometry(0.036, h, 10).translate(0, h / 2, 0);
    trim.push(place(cone, { x: px + nx * 0.015, y: py + ny * 0.015, rz: Math.atan2(-nx, ny) }));
  });

  // gem eyes, nostrils and a bridle ring on both cheeks
  for (const sd of [-1, 1]) {
    const z = sd * 0.118;
    const [ex, ey] = at(0.165, 0.585);
    trim.push(ball(ex, ey, z, 0.033));
    const [nx, ny] = at(0.368, 0.5);
    trim.push(ball(nx, ny, sd * 0.1, 0.019));
    const [cx, cy] = at(0.215, 0.47);
    trim.push(place(new THREE.TorusGeometry(0.055, 0.011, 8, 28), { x: cx, y: cy, z: sd * 0.12 }));
    const [gx, gy] = at(0.215, 0.47);
    trim.push(ball(gx, gy, sd * 0.125, 0.016));
  }
  return { body: merge(body), trim: merge(trim) };
};

const builders: Record<string, () => { body: G; trim: G }> = { p: pawn, r: rook, n: knight, b: bishop, q: queen, k: king };
const cache = new Map<string, { body: G; trim: G }>();

export function getPieceGeometry(type: string) {
  let g = cache.get(type);
  if (!g) {
    g = builders[type]();
    cache.set(type, g);
  }
  return g;
}
