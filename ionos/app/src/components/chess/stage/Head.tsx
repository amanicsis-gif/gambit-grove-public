import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import * as THREE from "three";
import { grid, keys, lookup, sgnPow, smoothRows } from "./loft";
import type { HairStyle, Persona } from "./personas";

export interface FaceState {
  /** eye turn, radians */
  ix: number;
  iy: number;
  blink: number;
  smile: number;
  mouth: number;
  brow: number;
  tilt: number;
}
export interface HeadHandle {
  apply: (s: FaceState) => void;
}

const P = 2.3;
const E = 2 / P;
const TAU = Math.PI * 2;
const ss = (x: number, a: number, b: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// ---- the skull: a smooth loft of rounded cross-sections, chin to crown -------------
const BASE: number[][] = [
  [-1.14, 0.05, 0.18, 0.08],
  [-1.1, 0.26, 0.4, 0.24],
  [-1.02, 0.44, 0.6, 0.42],
  [-0.86, 0.62, 0.76, 0.62],
  [-0.62, 0.82, 0.88, 0.8],
  [-0.32, 0.93, 0.96, 0.92],
  [-0.02, 0.97, 1.0, 1.0],
  [0.3, 0.97, 1.03, 1.03],
  [0.62, 0.92, 0.92, 1.0],
  [0.92, 0.76, 0.72, 0.88],
  [1.1, 0.5, 0.46, 0.6],
  [1.19, 0.16, 0.14, 0.18],
  [1.21, 0.01, 0.01, 0.01],
];

function skullRows(p: Persona) {
  const f = { jaw: 1, chin: 0, cheek: 0, tall: 1, crown: 1, back: 1, ...p.face };
  const rows = BASE.map(([y, w, fr, b]) => {
    const lo = ss(-y, 0.2, 0.95);
    const ck = ss(y, -0.9, -0.5) * (1 - ss(y, -0.2, 0.3));
    const up = ss(y, -0.1, 0.9);
    return [y * f.tall, w * (1 + (f.jaw - 1) * lo + f.cheek * ck) * (1 + (f.crown - 1) * up), fr + f.chin * lo, b * (1 + (f.back - 1) * ss(y, -0.5, 0.5))];
  });
  return smoothRows(rows, 5);
}

type Rows = number[][];
const surfPt = (rows: Rows, y: number, a: number, out: THREE.Vector3) => {
  const [, w, f, b] = lookup(rows, y);
  const s = Math.sin(a);
  const c = Math.cos(a);
  out.set(w * sgnPow(s, E), y, (c >= 0 ? f : b) * sgnPow(c, E));
};
const zFace = (rows: Rows, x: number, y: number) => {
  const [, w, f] = lookup(rows, y);
  const r = Math.min(0.995, Math.abs(x) / w);
  return f * Math.pow(1 - Math.pow(r, P), 1 / P);
};
/** position + yaw that lies on the face surface */
const onFace = (rows: Rows, x: number, y: number, off = 0) => {
  const z = zFace(rows, x, y);
  const dz = zFace(rows, x + 0.04, y) - zFace(rows, x - 0.04, y);
  return { pos: [x, y, z + off] as [number, number, number], ry: Math.atan2(-dz, 0.08) };
};

function skullGeo(rows: Rows) {
  const K = 44;
  return grid(rows.length - 1, K, (j, k, o) => surfPt(rows, rows[j][0], Math.PI + (k / K) * TAU, o), true, true);
}

// ---- hair ---------------------------------------------------------------------------
interface HairDef {
  lo: [number, number][];
  hi?: [number, number][];
  th: number;
  vol?: number;
  flare?: number;
}
const HAIR: Partial<Record<HairStyle, HairDef>> = {
  crop: { lo: [[0, 0.8], [0.8, 0.6], [1.3, 0.2], [1.7, 0.3], [2.3, 0.0], [Math.PI, -0.55]], th: 0.075, vol: 0.06 },
  close: { lo: [[0, 0.86], [0.8, 0.66], [1.3, 0.3], [1.7, 0.35], [2.3, 0.05], [Math.PI, -0.5]], th: 0.04 },
  sweep: { lo: [[0, 0.62], [0.8, 0.5], [1.3, 0.15], [1.7, 0.3], [2.3, -0.05], [Math.PI, -0.5]], th: 0.1, vol: 0.14 },
  quiff: { lo: [[0, 0.82], [0.8, 0.62], [1.3, 0.2], [1.7, 0.3], [2.3, 0.0], [Math.PI, -0.55]], th: 0.085, vol: 0.12 },
  silver: { lo: [[0, 0.78], [0.8, 0.6], [1.3, 0.2], [1.7, 0.3], [2.3, -0.1], [Math.PI, -0.6]], th: 0.1, vol: 0.22 },
  curly: { lo: [[0, 0.8], [0.8, 0.62], [1.3, 0.25], [1.7, 0.32], [2.3, -0.1], [Math.PI, -0.4]], th: 0.04 },
  coily: { lo: [[0, 0.82], [0.8, 0.66], [1.3, 0.3], [1.7, 0.34], [2.3, 0.0], [Math.PI, -0.3]], th: 0.04 },
  elder: {
    lo: [[0, 0.6], [0.9, 0.6], [1.25, 0.25], [1.6, 0.0], [2.3, -0.25], [Math.PI, -0.4]],
    hi: [[0, 0.6], [0.9, 0.6], [1.25, 0.6], [1.6, 0.66], [2.3, 0.6], [Math.PI, 0.42]],
    th: 0.12,
  },
  bob: { lo: [[0, 0.6], [0.7, 0.5], [1.3, -0.4], [1.7, -0.75], [2.3, -0.85], [Math.PI, -0.85]], th: 0.1, vol: 0.08, flare: 0.2 },
  long: { lo: [[0, 0.7], [0.9, 0.4], [1.5, 0.1], [2.0, -0.3], [Math.PI, -0.95]], th: 0.1, vol: 0.05, flare: 0.22 },
};

function hairGeo(rows: Rows, d: HairDef) {
  const lo = keys(d.lo);
  const hi = d.hi ? keys(d.hi) : () => 1.19;
  const K = 56;
  const J = 26;
  const c = new THREE.Vector3(0, 0.1, 0);
  const g = grid(J, K, (j, k, o) => {
    const a = Math.PI + (k / K) * TAU;
    const aa = Math.abs(((a + Math.PI) % TAU) - Math.PI); // 0 = front … π = back
    const yb = lo(aa);
    const yt = Math.max(yb, hi(aa));
    const s = j / J;
    const y = yb + (yt - yb) * s;
    surfPt(rows, Math.min(1.15, y), a, o);
    o.y = y;
    const dir = o.clone().sub(c).normalize();
    const noise = 0.014 * Math.sin(a * 13 + s * 5) + 0.01 * Math.sin(a * 29 - s * 9) + 0.008 * Math.sin(a * 7 + y * 11);
    const top = ss(y, 0.5, 1.15) * (d.vol ?? 0) * (0.65 + 0.35 * Math.cos(aa));
    const edge = 0.55 + 0.45 * Math.pow(Math.sin(Math.PI * Math.min(1, s * 1.05)), 0.5);
    const fl = (d.flare ?? 0) * Math.max(0, -y);
    o.addScaledVector(dir, d.th * edge + top + noise + fl);
  }, true, true);
  return g;
}

// ---- a beard that hugs the jaw ------------------------------------------------------
function beardGeo(rows: Rows, kind: "full" | "long" | "short" | "stubble") {
  const th = kind === "stubble" ? 0.014 : kind === "short" ? 0.06 : 0.085;
  const len = kind === "long" ? 1.5 : kind === "full" ? 0.62 : kind === "short" ? 0.2 : 0;
  const A = 2.0;
  const K = 44;
  const J = 34;
  const yBot = -1.08 - len;
  const top = keys([[0, -0.42], [0.6, -0.3], [1.2, 0.02], [1.9, 0.22], [2.2, 0.24]]);
  return grid(
    J,
    K,
    (j, k, o) => {
      const a = -A + (k / K) * 2 * A;
      const aa = Math.abs(a);
      const yt = top(aa);
      const y = yt + (yBot - yt) * (j / J);
      const yy = Math.max(y, -1.04);
      surfPt(rows, yy, a, o);
      let sc = 1;
      let jut = 0;
      if (y < -1.04) {
        const u = Math.min(1, (-1.04 - y) / (len + 0.04));
        sc = Math.pow(Math.max(0, 1 - Math.pow(u, 1.5)), 0.75);
        jut = (kind === "long" ? 0.12 : 0.1) * Math.sin(Math.PI * Math.min(1, u * 1.1));
      }
      o.x *= sc;
      o.z = o.z * sc + Math.cos(a) * jut;
      o.y = y;
      const lump = kind === "stubble" ? 0 : 0.016 * Math.sin(a * 11 + y * 9) + 0.012 * Math.sin(a * 23 - y * 13);
      const edge = ss(j / J, 0, 0.12);
      const dx = o.x;
      const dz = o.z;
      const l = Math.hypot(dx, dz) || 1;
      o.x += (dx / l) * (th * edge + lump) * sc;
      o.z += (dz / l) * (th * edge + lump) * sc;
    },
    false,
    true,
  );
}

// ---- small helpers -------------------------------------------------------------------
function browShape(hw: number, th: number, arch: number) {
  const s = new THREE.Shape();
  s.moveTo(-hw, 0.0);
  s.quadraticCurveTo(0, arch * 1.5, hw, -0.015);
  s.quadraticCurveTo(hw * 0.1, arch * 0.95 - th, -hw, -th);
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: 0.035, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012, bevelSegments: 2, curveSegments: 8 });
}

function rectFrame(hw: number, hh: number, rad: number, th: number) {
  const rr = (w: number, h: number, r: number, path: THREE.Path | THREE.Shape) => {
    path.moveTo(-w + r, -h);
    path.lineTo(w - r, -h);
    path.quadraticCurveTo(w, -h, w, -h + r);
    path.lineTo(w, h - r);
    path.quadraticCurveTo(w, h, w - r, h);
    path.lineTo(-w + r, h);
    path.quadraticCurveTo(-w, h, -w, h - r);
    path.lineTo(-w, -h + r);
    path.quadraticCurveTo(-w, -h, -w + r, -h);
  };
  const s = new THREE.Shape();
  rr(hw, hh, rad, s);
  const hole = new THREE.Path();
  rr(hw - th, hh - th, Math.max(0.01, rad - th * 0.5), hole);
  s.holes.push(hole);
  return new THREE.ExtrudeGeometry(s, { depth: 0.035, bevelEnabled: false });
}

function irisTexture(color: string) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const base = new THREE.Color(color);
  const light = base.clone().lerp(new THREE.Color("#ffffff"), 0.35).getStyle();
  const dark = base.clone().lerp(new THREE.Color("#000000"), 0.55).getStyle();
  const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, light);
  grad.addColorStop(0.55, color);
  grad.addColorStop(0.9, dark);
  grad.addColorStop(1, "#0a0807");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = "rgba(255,255,255,0.16)";
  g.lineWidth = 1;
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * TAU;
    g.beginPath();
    g.moveTo(64 + Math.cos(a) * 22, 64 + Math.sin(a) * 22);
    g.lineTo(64 + Math.cos(a) * 54, 64 + Math.sin(a) * 54);
    g.stroke();
  }
  g.fillStyle = "#050404";
  g.beginPath();
  g.arc(64, 64, 24, 0, TAU);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function blushTexture(color: string) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  const col = new THREE.Color(color);
  const rgb = `${Math.round(col.r * 255)},${Math.round(col.g * 255)},${Math.round(col.b * 255)}`;
  grad.addColorStop(0, `rgba(${rgb},0.75)`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function irisCap(R: number, ir: number) {
  const J = 5;
  const K = 28;
  const g = grid(J, K, (j, k, o) => {
    const rho = (ir * j) / J;
    const a = (k / K) * TAU;
    o.set(Math.cos(a) * rho, Math.sin(a) * rho, Math.sqrt(R * R - rho * rho) + 0.003);
  });
  const pos = g.getAttribute("position");
  const uv = g.getAttribute("uv");
  for (let i = 0; i < pos.count; i++) uv.setXY(i, 0.5 + (pos.getX(i) / ir) * 0.5, 0.5 + (pos.getY(i) / ir) * 0.5);
  return g;
}

const N_MOUTH = 18;
function stripGeo() {
  const g = new THREE.BufferGeometry();
  const n = (N_MOUTH + 1) * 2;
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const nr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) nr[i * 3 + 2] = 1;
  g.setAttribute("normal", new THREE.BufferAttribute(nr, 3));
  const idx: number[] = [];
  for (let i = 0; i < N_MOUTH; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  g.setIndex(idx);
  return g;
}

interface Props {
  persona: Persona;
  handleRef: MutableRefObject<HeadHandle | null>;
}

export default function HeadView({ persona, handleRef }: Props) {
  const kid = !!persona.kid;
  const ek = persona.eye ?? 1;
  const rows = useMemo(() => skullRows(persona), [persona]);
  const R = 0.148 * ek;
  const eyeX = kid ? 0.4 : 0.37 + 0.01 * (ek - 1);
  const eyeY = kid ? 0.03 : 0.14;
  const eyeZ = zFace(rows, eyeX, eyeY) - R * 0.38;
  const browY0 = eyeY + R * 1.75;
  const my = kid ? -0.56 : -0.62;
  const mw = kid ? 0.25 : 0.27;
  const bz = persona.beard && persona.beard !== "stubble" ? (persona.beard === "short" ? 0.06 : 0.085) : 0;
  const ns = persona.nose?.size ?? 1;
  const nl = persona.nose?.len ?? 1;
  const noseTipY = kid ? -0.2 * nl - 0.02 : -0.28 * nl;

  const geo = useMemo(() => {
    const hd = persona.hairStyle !== "bald" ? HAIR[persona.hairStyle] : undefined;
    return {
      skull: skullGeo(rows),
      hair: hd ? hairGeo(rows, hd) : null,
      beard: persona.beard ? beardGeo(rows, persona.beard) : null,
      sphere: new THREE.SphereGeometry(1, 26, 18),
      lidU: new THREE.SphereGeometry(R * 1.08, 24, 14, 0, Math.PI, 0, Math.PI / 2),
      lidL: new THREE.SphereGeometry(R * 1.08, 24, 14, 0, Math.PI, Math.PI / 2, Math.PI / 2),
      lash: new THREE.TorusGeometry(R * 1.085, 0.011 + 0.005 * ek, 5, 24, Math.PI).rotateX(Math.PI / 2),
      cap: irisCap(R * 1.0, R * 0.56),
      brow: browShape(persona.bushy ? 0.27 : 0.23, persona.bushy ? (kid ? 0.06 : 0.085) : 0.05, persona.bushy ? 0.085 : 0.06),
      torus: new THREE.TorusGeometry(1, 0.08, 8, 36),
      cone: new THREE.ConeGeometry(1, 1, 6),
      band: new THREE.CylinderGeometry(1, 0.94, 1, 28, 1, true),
      disc: new THREE.CircleGeometry(1, 16),
      plane: new THREE.PlaneGeometry(1, 1),
      rect: persona.glasses === "rect" ? rectFrame(Math.max(0.27, R * 1.45), Math.max(0.27, R * 1.45) * 0.78, 0.07, 0.035) : null,
      upper: stripGeo(),
      lower: stripGeo(),
      inside: stripGeo(),
      teeth: stripGeo(),
    };
  }, [rows, persona, R, ek]);

  const mats = useMemo(() => {
    const skin = new THREE.Color(persona.skin);
    return {
      skin: new THREE.MeshStandardMaterial({ color: persona.skin, roughness: persona.skinRough ?? 0.56, emissive: persona.skin, emissiveIntensity: 0.06 }),
      lip: new THREE.MeshStandardMaterial({ color: skin.clone().lerp(new THREE.Color("#b03848"), 0.55), roughness: 0.4 }),
      inside: new THREE.MeshBasicMaterial({ color: "#2a0c10", side: THREE.DoubleSide }),
      teeth: new THREE.MeshStandardMaterial({ color: "#f6f1e6", roughness: 0.3, side: THREE.DoubleSide }),
      white: new THREE.MeshStandardMaterial({ color: "#f3efe7", roughness: 0.22 }),
      iris: new THREE.MeshStandardMaterial({ map: irisTexture(persona.iris), roughness: 0.2 }),
      glint: new THREE.MeshBasicMaterial({ color: "#ffffff" }),
      lash: new THREE.MeshStandardMaterial({ color: "#1c1210", roughness: 0.6 }),
      hair: new THREE.MeshStandardMaterial({ color: persona.hair ?? "#222", roughness: 0.5, side: THREE.DoubleSide }),
      stubble: new THREE.MeshStandardMaterial({ color: persona.hair ?? "#222", roughness: 0.9, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }),
      brow: new THREE.MeshStandardMaterial({ color: persona.brow, roughness: 0.8 }),
      blush: new THREE.MeshBasicMaterial({ map: blushTexture(persona.cheeks ?? "#e48a80"), transparent: true, depthWrite: false }),
      freckle: new THREE.MeshBasicMaterial({ color: new THREE.Color(persona.skin).lerp(new THREE.Color("#6b3a1c"), 0.55) }),
      frame: new THREE.MeshStandardMaterial({ color: persona.glasses === "rect" ? "#1d1d22" : "#3a2a1a", roughness: 0.35, metalness: 0.6 }),
      lens: new THREE.MeshPhysicalMaterial({ color: "#dff0ff", transparent: true, opacity: 0.1, roughness: 0, clearcoat: 1, depthWrite: false }),
      gold: new THREE.MeshStandardMaterial({ color: "#e2b44e", roughness: 0.25, metalness: 0.85, side: THREE.DoubleSide }),
      ruby: new THREE.MeshStandardMaterial({ color: "#b3202f", roughness: 0.2, metalness: 0.3 }),
      earIn: new THREE.MeshStandardMaterial({ color: skin.clone().lerp(new THREE.Color("#8a3a30"), 0.25), roughness: 0.6 }),
      nostril: new THREE.MeshBasicMaterial({ color: skin.clone().lerp(new THREE.Color("#2a0f0a"), 0.6) }),
    };
  }, [persona]);

  const refs = useRef({
    ball: [null, null] as (THREE.Group | null)[],
    up: [null, null] as (THREE.Group | null)[],
    brow: [null, null] as (THREE.Mesh | null)[],
  });
  const mouth = useRef({ upper: null as THREE.Mesh | null, lower: null as THREE.Mesh | null, inside: null as THREE.Mesh | null, teeth: null as THREE.Mesh | null });

  const openAngle = -1.05 + 0.62 * (persona.lid ?? 0.1);

  useEffect(() => {
    const setStrip = (m: THREE.Mesh | null, top: (t: number) => number, bot: (t: number) => number, dz: number, inset = 1) => {
      if (!m) return;
      const pa = (m.geometry as THREE.BufferGeometry).getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i <= N_MOUTH; i++) {
        const t = -1 + (2 * i) / N_MOUTH;
        const x = t * mw * inset;
        const yt = top(t);
        const yb = bot(t);
        pa.setXYZ(i * 2, x, yt, zFace(rows, x, yt) + dz + bz);
        pa.setXYZ(i * 2 + 1, x, yb, zFace(rows, x, yb) + dz + bz);
      }
      pa.needsUpdate = true;
    };
    const lipU = kid ? 0.03 : 0.04;
    const lipL = kid ? 0.05 : 0.066;
    handleRef.current = {
      apply: (s) => {
        const r = refs.current;
        for (let i = 0; i < 2; i++) {
          const side = i === 0 ? 1 : -1;
          const b = r.ball[i];
          if (b) b.rotation.set(-s.iy, s.ix, 0);
          const u = r.up[i];
          if (u) u.rotation.x = openAngle + (0.68 - openAngle) * s.blink - s.brow * 0.12;
          const br = r.brow[i];
          if (br) {
            br.position.y = browY0 - eyeY + s.brow * 0.1 - 0.05 * Math.max(0, s.tilt);
            br.rotation.z = s.tilt * 0.38 * side;
          }
        }
        const sm = Math.max(-0.8, Math.min(1, s.smile));
        const open = Math.max(0, s.mouth);
        const mid = (t: number) => my + sm * 0.11 * (t * t - 0.4);
        const sh = (t: number) => Math.pow(Math.max(0, 1 - t * t), 0.6);
        const opn = (t: number) => (open * 0.26 + 0.012) * (1 - t * t);
        setStrip(mouth.current.upper, (t) => mid(t) + lipU * sh(t), (t) => mid(t), 0.018);
        setStrip(mouth.current.lower, (t) => mid(t) - opn(t), (t) => mid(t) - opn(t) - lipL * Math.pow(Math.max(0, 1 - t * t), 0.5), 0.016);
        setStrip(mouth.current.inside, (t) => mid(t), (t) => mid(t) - opn(t), 0.004, 0.97);
        setStrip(mouth.current.teeth, (t) => mid(t) - 0.004, (t) => mid(t) - Math.min(opn(t), 0.07), 0.007, 0.8);
        if (mouth.current.inside) mouth.current.inside.visible = true;
        if (mouth.current.teeth) mouth.current.teeth.visible = open > 0.06;
      },
    };
    handleRef.current.apply({ ix: 0, iy: 0, blink: 0, smile: persona.mood ?? 0.15, mouth: 0, brow: 0, tilt: persona.tilt ?? 0 });
    return () => {
      handleRef.current = null;
    };
  }, [handleRef, rows, mw, my, bz, kid, browY0, eyeY, openAngle, persona]);

  const earY = -0.08;
  const earW = lookup(rows, earY)[1];
  const hairColored = !!persona.hair;
  const noseZ = (y: number, x = 0) => zFace(rows, x, y);
  const blush = persona.cheeks ? onFace(rows, 0.58, kid ? -0.3 : -0.34, 0.012) : null;
  const freckles = useMemo(() => {
    if (!persona.freckles) return [];
    const out: { x: number; y: number; r: number }[] = [];
    for (let i = 0; i < 14; i++) {
      const side = i % 2 ? 1 : -1;
      const u = (i * 0.618) % 1;
      out.push({ x: side * (0.1 + u * 0.5), y: -0.12 - ((i * 0.37) % 1) * 0.2 - Math.abs(u - 0.5) * 0.1, r: 0.012 + ((i * 0.13) % 1) * 0.01 });
    }
    return out;
  }, [persona.freckles]);

  const curls = useMemo(() => {
    if (persona.hairStyle !== "curly" && persona.hairStyle !== "coily") return [];
    const coily = persona.hairStyle === "coily";
    const lo = keys(HAIR[persona.hairStyle]!.lo);
    const out: { p: THREE.Vector3; r: number }[] = [];
    const tmp = new THREE.Vector3();
    const c = new THREE.Vector3(0, 0.1, 0);
    let seed = 7;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const n = coily ? 230 : 170;
    for (let i = 0; i < n; i++) {
      const a = rnd() * TAU - Math.PI;
      const aa = Math.abs(a);
      const yb = lo(aa) + 0.1;
      const y = yb + Math.pow(rnd(), 0.8) * (1.17 - yb);
      surfPt(rows, Math.min(1.1, y), a, tmp);
      tmp.y = y;
      const dir = tmp.clone().sub(c).normalize();
      const r = (coily ? 0.12 : 0.15) * (0.8 + rnd() * 0.5);
      tmp.addScaledVector(dir, r * (coily ? 0.55 : 0.6));
      out.push({ p: tmp.clone(), r });
    }
    return out;
  }, [persona.hairStyle, rows]);
  const lines = useMemo(() => {
    if (!persona.wrinkles) return null;
    const tube = (pts: [number, number][], r = 0.0085) =>
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, zFace(rows, x, y) + 0.004))), 24, r, 4, false);
    const out: THREE.BufferGeometry[] = [];
    // forehead: three soft, slightly arched creases
    [0.46, 0.6, 0.74].forEach((y, i) => {
      const hw = 0.46 - i * 0.07;
      out.push(tube([[-hw, y - 0.02], [-hw * 0.5, y + 0.012], [0, y + 0.02], [hw * 0.5, y + 0.012], [hw, y - 0.02]], 0.0075));
    });
    for (const sx of [-1, 1]) {
      // fine lines at the outer corner of each eye
      for (const d of [-1, 0, 1]) out.push(tube([[sx * (eyeX + R * 1.75), eyeY + d * 0.035], [sx * (eyeX + R * 1.75 + 0.1), eyeY + d * 0.085 - 0.01], [sx * (eyeX + R * 1.75 + 0.17), eyeY + d * 0.13 - 0.02]], 0.0065));
      // smile line from the nose to the corner of the mouth
      out.push(tube([[sx * 0.2, noseTipY + 0.02], [sx * 0.3, noseTipY - 0.14], [sx * (mw + 0.07), my + 0.04]], 0.0085));
    }
    return out;
  }, [persona.wrinkles, rows, eyeX, eyeY, R, noseTipY, mw, my]);
  const lineMat = useMemo(() => new THREE.MeshStandardMaterial({ color: new THREE.Color(persona.skin).lerp(new THREE.Color("#5a2f24"), 0.3), roughness: 0.8 }), [persona.skin]);
  const curlRef = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const m = curlRef.current;
    if (!m) return;
    const o = new THREE.Object3D();
    curls.forEach((c, i) => {
      o.position.copy(c.p);
      o.scale.setScalar(c.r);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  }, [curls]);

  const stylePieces = persona.hairStyle;

  return (
    <group>
      <mesh geometry={geo.skull} material={mats.skin} castShadow receiveShadow />

      {/* ears */}
      {[-1, 1].map((sx) => (
        <group key={sx} position={[sx * (earW - 0.01), earY, -0.1]} rotation={[0, sx * 0.25, sx * -0.1]}>
          <mesh geometry={geo.sphere} material={mats.skin} scale={[0.07, kid ? 0.2 : 0.22, 0.15]} castShadow />
          <mesh geometry={geo.sphere} material={mats.earIn} position={[sx * 0.025, 0, 0.01]} scale={[0.035, 0.13, 0.08]} />
        </group>
      ))}

      {/* nose */}
      <group>
        <mesh geometry={geo.sphere} material={mats.skin} position={[0, (eyeY + noseTipY) / 2 - 0.02, noseZ(-0.05) + (kid ? 0.0 : 0.03) * ns]} rotation={[-0.32, 0, 0]} scale={[(kid ? 0.07 : 0.075) * ns, 0.19 * (0.5 + 0.5 * nl) + 0.1, (kid ? 0.055 : 0.1) * ns]} castShadow />
        <mesh geometry={geo.sphere} material={mats.skin} position={[0, noseTipY, noseZ(noseTipY) + 0.075 * ns]} scale={[0.12 * ns, 0.1 * ns, 0.11 * ns]} castShadow />
        {[-1, 1].map((sx) => (
          <group key={sx}>
            <mesh geometry={geo.sphere} material={mats.skin} position={[sx * 0.09 * ns, noseTipY + 0.02, noseZ(noseTipY + 0.02, sx * 0.09 * ns) + 0.02 * ns]} scale={[0.065 * ns, 0.06 * ns, 0.065 * ns]} castShadow />
            <mesh geometry={geo.sphere} material={mats.nostril} position={[sx * 0.05 * ns, noseTipY - 0.06 * ns, noseZ(noseTipY) + 0.1 * ns]} scale={[0.03 * ns, 0.018 * ns, 0.03 * ns]} />
          </group>
        ))}
      </group>

      {/* eyes */}
      {[1, -1].map((side, i) => (
        <group key={side} position={[side * eyeX, eyeY, eyeZ]}>
          <group ref={(o) => { refs.current.ball[i] = o; }}>
            <mesh geometry={geo.sphere} material={mats.white} scale={R} />
            <mesh geometry={geo.cap} material={mats.iris} />
          </group>
          <mesh geometry={geo.sphere} material={mats.glint} position={[R * 0.3, R * 0.34, R * 0.93]} scale={R * 0.17} />
          <mesh geometry={geo.sphere} material={mats.glint} position={[-R * 0.22, -R * 0.26, R * 0.95]} scale={R * 0.07} />
          <group ref={(o) => { refs.current.up[i] = o; }} rotation={[openAngle, 0, 0]}>
            <mesh geometry={geo.lidU} material={mats.skin} castShadow />
            <mesh geometry={geo.lash} material={mats.lash} />
          </group>
          <mesh geometry={geo.lidL} material={mats.skin} rotation={[0.66, 0, 0]} />
          <mesh
            ref={(o) => { refs.current.brow[i] = o; }}
            geometry={geo.brow}
            material={mats.brow}
            position={[side * 0.005, browY0 - eyeY, zFace(rows, side * eyeX, browY0) - eyeZ + 0.02]}
            scale={[side, 1, 1]}
          />
        </group>
      ))}

      {/* glasses */}
      {persona.glasses && (
        <group>
          {[-1, 1].map((sx) => {
            const z = zFace(rows, sx * eyeX, eyeY) + 0.1;
            return (
              <group key={sx} position={[sx * eyeX, eyeY, z]} rotation={[0, sx * -0.12, 0]}>
                {persona.glasses === "round" ? <mesh geometry={geo.torus} material={mats.frame} scale={[R * 1.6, R * 1.6, 1]} /> : <mesh geometry={geo.rect!} material={mats.frame} position={[0, 0, -0.015]} />}
                <mesh geometry={geo.disc} material={mats.lens} scale={[persona.glasses === "round" ? R * 1.55 : Math.max(0.27, R * 1.45) - 0.02, persona.glasses === "round" ? R * 1.55 : (Math.max(0.27, R * 1.45) - 0.02) * 0.78, 1]} />
              </group>
            );
          })}
          <mesh geometry={geo.sphere} material={mats.frame} position={[0, eyeY + 0.04, zFace(rows, 0, eyeY) + 0.14]} scale={[0.11, 0.022, 0.022]} />
          {[-1, 1].map((sx) => (
            <mesh key={sx} geometry={geo.sphere} material={mats.frame} position={[sx * (earW + 0.01), eyeY, 0.34]} scale={[0.02, 0.02, 0.72]} />
          ))}
        </group>
      )}

      {lines && lines.map((g, i) => <mesh key={i} geometry={g} material={lineMat} />)}

      {blush && [-1, 1].map((sx) => {
        const f = onFace(rows, sx * 0.58, kid ? -0.3 : -0.34, 0.014);
        return <mesh key={sx} geometry={geo.plane} material={mats.blush} position={f.pos} rotation={[0, f.ry, 0]} scale={[0.5, 0.36, 1]} />;
      })}
      {freckles.map((f, i) => {
        const p = onFace(rows, f.x, f.y, 0.008);
        return <mesh key={i} geometry={geo.disc} material={mats.freckle} position={p.pos} rotation={[0, p.ry, 0]} scale={f.r} />;
      })}

      {/* mouth */}
      {bz > 0 && <mesh geometry={geo.sphere} material={mats.skin} position={[0, my - 0.03, zFace(rows, 0, my) + bz - 0.008]} scale={[mw * 1.3, 0.18, 0.02]} />}
      <mesh ref={(o) => { mouth.current.inside = o; }} geometry={geo.inside} material={mats.inside} frustumCulled={false} />
      <mesh ref={(o) => { mouth.current.teeth = o; }} geometry={geo.teeth} material={mats.teeth} frustumCulled={false} />
      <mesh ref={(o) => { mouth.current.upper = o; }} geometry={geo.upper} material={mats.lip} frustumCulled={false} />
      <mesh ref={(o) => { mouth.current.lower = o; }} geometry={geo.lower} material={mats.lip} frustumCulled={false} />

      {/* moustache */}
      {persona.mustache && (
        <group position={[0, my + (kid ? 0.16 : 0.17), zFace(rows, 0, my + 0.17) + bz + 0.05]}>
          {[-1, 1].map((sx) => {
            const big = persona.mustache === "curl" || persona.mustache === "walrus";
            return (
              <group key={sx}>
                <mesh geometry={geo.sphere} material={mats.hair} position={[sx * 0.14, 0.0, 0]} rotation={[0, sx * 0.35, sx * -0.18]} scale={big ? [0.19, 0.075, 0.1] : [0.16, 0.055, 0.08]} castShadow />
                <mesh geometry={geo.sphere} material={mats.hair} position={[sx * 0.3, big ? -0.03 : -0.015, -0.02]} rotation={[0, sx * 0.7, sx * (persona.mustache === "curl" ? 0.5 : -0.4)]} scale={big ? [0.17, 0.06, 0.085] : [0.12, 0.045, 0.07]} castShadow />
                {persona.mustache === "curl" && <mesh geometry={geo.torus} material={mats.hair} position={[sx * 0.46, 0.0, -0.04]} rotation={[0, sx * 0.9, 0]} scale={0.08} />}
              </group>
            );
          })}
        </group>
      )}

      {/* beard */}
      {geo.beard && <mesh geometry={geo.beard} material={persona.beard === "stubble" ? mats.stubble : mats.hair} castShadow />}

      {/* hair */}
      {hairColored && geo.hair && <mesh geometry={geo.hair} material={mats.hair} castShadow />}
      {curls.length > 0 && <instancedMesh ref={curlRef} args={[geo.sphere, mats.hair, curls.length]} castShadow />}
      {stylePieces === "quiff" && (
        <group>
          <mesh geometry={geo.sphere} material={mats.hair} position={[0.12, 1.1, 0.6]} rotation={[0.7, 0, -0.35]} scale={[0.4, 0.2, 0.46]} castShadow />
        </group>
      )}
      {stylePieces === "sweep" && (
        <mesh geometry={geo.sphere} material={mats.hair} position={[-0.22, 0.92, 0.84]} rotation={[0.5, 0, 0.5]} scale={[0.42, 0.15, 0.3]} castShadow />
      )}
      {stylePieces === "silver" && (
        <mesh geometry={geo.sphere} material={mats.hair} position={[0, 1.12, 0.1]} rotation={[0.2, 0, 0]} scale={[0.62, 0.3, 0.8]} castShadow />
      )}
      {stylePieces === "bob" && (
        <group>
          <mesh geometry={geo.sphere} material={mats.hair} position={[0, -0.45, -0.72]} scale={[0.92, 0.7, 0.3]} castShadow />
        </group>
      )}
      {stylePieces === "long" && (
        <group>
          <mesh geometry={geo.sphere} material={mats.hair} position={[0, -1.0, -0.72]} scale={[0.95, 1.5, 0.38]} castShadow />
          {[-1, 1].map((sx) => (
            <mesh key={sx} geometry={geo.sphere} material={mats.hair} position={[sx * 0.95, -0.8, -0.18]} scale={[0.17, 1.1, 0.4]} castShadow />
          ))}
        </group>
      )}
      {stylePieces === "elder" && (
        <>
          {[-1, 1].map((sx) => (
            <mesh key={sx} geometry={geo.sphere} material={mats.hair} position={[sx * 0.84, 0.52, -0.12]} rotation={[0, 0, sx * -0.4]} scale={[0.18, 0.27, 0.27]} castShadow />
          ))}
        </>
      )}

      {persona.crown && (
        <group position={[0, 0.98, 0.0]} rotation={[-0.2, 0, 0]}>
          <mesh geometry={geo.band} material={mats.gold} scale={[0.78, 0.34, 0.8]} castShadow />
          {[0, 1, 2, 3, 4, 5, 6].map((k) => {
            const a = (k / 7) * TAU;
            return (
              <group key={k} position={[Math.sin(a) * 0.78, 0.17, Math.cos(a) * 0.8]}>
                <mesh geometry={geo.cone} material={mats.gold} position={[0, 0.15, 0]} scale={[0.12, 0.3, 0.12]} castShadow />
                <mesh geometry={geo.sphere} material={mats.gold} position={[0, 0.33, 0]} scale={0.05} />
              </group>
            );
          })}
          <mesh geometry={geo.sphere} material={mats.ruby} position={[0, 0.0, 0.81]} scale={[0.07, 0.07, 0.04]} />
        </group>
      )}
    </group>
  );
}
