import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import * as THREE from "three";
import { limb } from "./loft";

export interface HandPose {
  /** the wrist */
  wrist: THREE.Vector3;
  /** direction the fingers point */
  dir: THREE.Vector3;
  /** direction the palm faces */
  palm: THREE.Vector3;
  /** 0 straight … 1 curled: index, middle, ring, little, thumb */
  curl: ArrayLike<number>;
}

export interface HandHandle {
  apply: (p: HandPose) => void;
  setVisible: (v: boolean) => void;
}

export interface ArmPose {
  shoulder: THREE.Vector3;
  pole: THREE.Vector3;
  hand: HandPose;
}

export interface ArmHandle {
  apply: (p: ArmPose) => void;
}

export interface Skin {
  color: string;
  roughness?: number;
  emissive?: string;
  emissiveIntensity?: number;
  opacity?: number;
}

export interface SleeveSpec {
  color: string;
  /** how much of the upper arm / forearm the sleeve covers, 0…1 */
  upper: number;
  fore: number;
  /** ring at the end of the sleeve */
  cuff?: string;
  kid?: boolean;
  /** woollen cloth with a soft sheen */
  wool?: boolean;
}

const Y = new THREE.Vector3(0, 1, 0);
const FINGERS = [
  { x: 0.27, len: 0.84, r: 0.088 },
  { x: 0.09, len: 0.94, r: 0.092 },
  { x: -0.09, len: 0.86, r: 0.088 },
  { x: -0.26, len: 0.68, r: 0.078 },
];

const taperCache = new Map<string, THREE.BufferGeometry>();
/** a finger bone: rounded at both ends and slimmer toward the tip */
function bone(len: number, r0: number, r1: number) {
  const k = `${len.toFixed(3)}_${r0.toFixed(3)}_${r1.toFixed(3)}`;
  let g = taperCache.get(k);
  if (!g) {
    const pts = [
      new THREE.Vector2(0.001, -r0),
      new THREE.Vector2(r0 * 0.72, -r0 * 0.7),
      new THREE.Vector2(r0, 0),
      new THREE.Vector2((r0 + r1) / 2 + 0.004, len * 0.5),
      new THREE.Vector2(r1, len),
      new THREE.Vector2(r1 * 0.72, len + r1 * 0.7),
      new THREE.Vector2(0.001, len + r1),
    ];
    g = new THREE.LatheGeometry(pts, 12);
    taperCache.set(k, g);
  }
  return g;
}

function useSkin(skin: Skin) {
  return useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: skin.color,
        roughness: skin.roughness ?? 0.58,
        emissive: skin.emissive ?? skin.color,
        emissiveIntensity: skin.emissive ? (skin.emissiveIntensity ?? 0) : 0.05,
        transparent: (skin.opacity ?? 1) < 1,
        opacity: skin.opacity ?? 1,
      }),
    [skin.color, skin.roughness, skin.emissive, skin.emissiveIntensity, skin.opacity],
  );
}

/** A hand with a cupped palm, knuckles, tapered fingers with nails, and a thumb — all of which can curl. */
export function HandView({ handleRef, mirror, skin, castShadow = true, hidden = false, size = 1 }: { handleRef: MutableRefObject<HandHandle | null>; mirror: boolean; skin: Skin; castShadow?: boolean; hidden?: boolean; size?: number }) {
  const root = useRef<THREE.Group>(null);
  const fingers = useRef<{ a: THREE.Group | null; b: THREE.Group | null; c: THREE.Group | null }[]>(FINGERS.map(() => ({ a: null, b: null, c: null })));
  const thumb = useRef<{ a: THREE.Group | null; b: THREE.Group | null }>({ a: null, b: null });
  const mat = useSkin(skin);
  const nailMat = useMemo(() => new THREE.MeshStandardMaterial({ color: new THREE.Color(skin.color).lerp(new THREE.Color("#ffe6dc"), 0.5), roughness: 0.3, transparent: (skin.opacity ?? 1) < 1, opacity: skin.opacity ?? 1 }), [skin.color, skin.opacity]);
  const ball = useMemo(() => new THREE.SphereGeometry(1, 16, 12), []);
  const m = useMemo(() => new THREE.Matrix4(), []);
  const tmp = useMemo(() => ({ x: new THREE.Vector3(), y: new THREE.Vector3(), z: new THREE.Vector3() }), []);

  useEffect(() => {
    handleRef.current = {
      setVisible: (v) => {
        if (root.current) root.current.visible = v;
      },
      apply: (p) => {
        const g = root.current;
        if (!g) return;
        const { x, y, z } = tmp;
        y.copy(p.dir).normalize();
        x.crossVectors(y, p.palm);
        if (x.lengthSq() < 1e-5) x.set(1, 0, 0);
        x.normalize();
        z.crossVectors(x, y).normalize();
        m.makeBasis(x, y, z);
        g.quaternion.setFromRotationMatrix(m);
        g.position.copy(p.wrist);
        for (let i = 0; i < 4; i++) {
          const c = p.curl[i] ?? 0;
          const f = fingers.current[i];
          if (f.a) {
            f.a.rotation.x = c * 1.15;
            f.a.rotation.z = (i - 1.5) * 0.06 * (1 - c);
          }
          if (f.b) f.b.rotation.x = c * 1.35;
          if (f.c) f.c.rotation.x = c * 0.9;
        }
        const tc = p.curl[4] ?? 0;
        if (thumb.current.a) thumb.current.a.rotation.set(0.15 + tc * 0.85, 0, -0.75 + tc * 0.15, "ZXY");
        if (thumb.current.b) thumb.current.b.rotation.x = tc * 0.7;
      },
    };
    return () => {
      handleRef.current = null;
    };
  }, [handleRef, m, tmp]);

  return (
    <group ref={root} visible={!hidden}>
      <group scale={[mirror ? -size : size, size, size]}>
        {/* wrist, palm, heel and thumb pad */}
        <mesh geometry={ball} material={mat} position={[0, 0.0, 0]} scale={[0.22, 0.3, 0.19]} castShadow={castShadow} />
        <mesh geometry={ball} material={mat} position={[0, 0.4, -0.01]} scale={[0.4, 0.42, 0.16]} castShadow={castShadow} />
        <mesh geometry={ball} material={mat} position={[0.06, 0.58, 0]} scale={[0.37, 0.3, 0.15]} castShadow={castShadow} />
        <mesh geometry={ball} material={mat} position={[0.2, 0.28, 0.06]} scale={[0.17, 0.24, 0.11]} castShadow={castShadow} />
        {[0.27, 0.09, -0.09, -0.26].map((x, i) => (
          <mesh key={i} geometry={ball} material={mat} position={[x, 0.76, -0.045]} scale={[0.095, 0.075, 0.075]} />
        ))}
        {FINGERS.map((f, i) => {
          const l1 = f.len * 0.46;
          const l2 = f.len * 0.3;
          const l3 = f.len * 0.24;
          return (
            <group key={i} ref={(o) => { fingers.current[i].a = o; }} position={[f.x, 0.77, 0]}>
              <mesh geometry={bone(l1, f.r, f.r * 0.9)} material={mat} castShadow={castShadow} />
              <group ref={(o) => { fingers.current[i].b = o; }} position={[0, l1, 0]}>
                <mesh geometry={bone(l2, f.r * 0.9, f.r * 0.8)} material={mat} castShadow={castShadow} />
                <group ref={(o) => { fingers.current[i].c = o; }} position={[0, l2, 0]}>
                  <mesh geometry={bone(l3, f.r * 0.8, f.r * 0.68)} material={mat} castShadow={castShadow} />
                  <mesh geometry={ball} material={nailMat} position={[0, l3 * 0.62, -f.r * 0.62]} scale={[f.r * 0.5, l3 * 0.32, f.r * 0.2]} />
                </group>
              </group>
            </group>
          );
        })}
        <group ref={(o) => { thumb.current.a = o; }} position={[0.3, 0.2, 0.03]}>
          <mesh geometry={bone(0.4, 0.115, 0.1)} material={mat} castShadow={castShadow} />
          <group ref={(o) => { thumb.current.b = o; }} position={[0, 0.4, 0]}>
            <mesh geometry={bone(0.32, 0.1, 0.088)} material={mat} castShadow={castShadow} />
            <mesh geometry={ball} material={nailMat} position={[0, 0.25, -0.06]} scale={[0.055, 0.09, 0.025]} />
          </group>
        </group>
      </group>
    </group>
  );
}

const L1 = 3.7;
const L2 = 3.9;

function placeFrom(obj: THREE.Object3D | null, a: THREE.Vector3, b: THREE.Vector3, d: THREE.Vector3) {
  if (!obj) return;
  d.subVectors(b, a);
  const len = Math.max(0.001, d.length());
  d.divideScalar(len);
  obj.position.copy(a);
  obj.quaternion.setFromUnitVectors(Y, d);
  obj.scale.set(1, len, 1);
}

const UP: [number, number][] = [[0, 0.5], [0.16, 0.6], [0.45, 0.5], [0.8, 0.41], [1, 0.38]];
const FO: [number, number][] = [[0, 0.38], [0.18, 0.4], [0.5, 0.31], [0.85, 0.22], [1, 0.2]];
const loose = (p: [number, number][], k: number): [number, number][] => p.map(([t, r]) => [t, (r * 1.12 + 0.025) * k]);
const slim = (p: [number, number][], k: number): [number, number][] => p.map(([t, r]) => [t, r * k]);

/** A dressed arm: shoulder → elbow → wrist, solved so the hand lands exactly where it is asked to. */
export function ArmView({ handleRef, mirror, skin, sleeve, handSize = 1, reach = 1, cap = 1 }: { handleRef: MutableRefObject<ArmHandle | null>; mirror: boolean; skin: Skin; sleeve: SleeveSpec; handSize?: number; /** arm length scale */ reach?: number; /** shoulder cap size scale */ cap?: number }) {
  const upper = useRef<THREE.Group>(null);
  const fore = useRef<THREE.Group>(null);
  const elbow = useRef<THREE.Mesh>(null);
  const shoulder = useRef<THREE.Mesh>(null);
  const cuffM = useRef<THREE.Mesh>(null);
  const hemM = useRef<THREE.Mesh>(null);
  const hand = useRef<HandHandle | null>(null);
  const t = useMemo(() => ({ d: new THREE.Vector3(), sw: new THREE.Vector3(), p: new THREE.Vector3(), e: new THREE.Vector3(), w: new THREE.Vector3(), q: new THREE.Vector3() }), []);
  const k = sleeve.kid ? 0.84 : 1;
  const skinMat = useSkin(skin);
  const sleeveMat = useMemo(
    () =>
      sleeve.wool
        ? new THREE.MeshPhysicalMaterial({ color: sleeve.color, roughness: 0.9, sheen: 0.8, sheenRoughness: 0.6, sheenColor: new THREE.Color("#8a8f9e") })
        : new THREE.MeshStandardMaterial({ color: sleeve.color, roughness: 0.78 }),
    [sleeve.color, sleeve.wool],
  );
  const cuffMat = useMemo(() => new THREE.MeshStandardMaterial({ color: sleeve.cuff ?? sleeve.color, roughness: 0.7 }), [sleeve.cuff, sleeve.color]);
  const ball = useMemo(() => new THREE.SphereGeometry(1, 20, 14), []);
  const ring = useMemo(() => new THREE.TorusGeometry(1, 0.15, 8, 28).rotateX(Math.PI / 2), []);
  const g = useMemo(
    () => ({
      skinU: limb(slim(UP, 0.9 * k), 0, 1, 20),
      skinF: limb(slim(FO, 0.95 * k), 0, 1, 20),
      slvU: sleeve.upper > 0.02 ? limb(loose(UP, k), 0, Math.min(1, sleeve.upper), 24) : null,
      slvF: sleeve.fore > 0.02 ? limb(loose(FO, k), 0, Math.min(1, sleeve.fore), 24) : null,
    }),
    [k, sleeve.upper, sleeve.fore],
  );
  const hemAt = sleeve.fore > 0.02 ? null : Math.min(1, sleeve.upper);
  const radAt = (prof: [number, number][], tt: number) => {
    for (let i = 1; i < prof.length; i++) if (tt <= prof[i][0]) return prof[i - 1][1] + ((prof[i][1] - prof[i - 1][1]) * (tt - prof[i - 1][0])) / (prof[i][0] - prof[i - 1][0]);
    return prof[prof.length - 1][1];
  };

  useEffect(() => {
    handleRef.current = {
      apply: (p) => {
        const { sw, p: pp, e, w, d, q } = t;
        const S = p.shoulder;
        const W = p.hand.wrist;
        sw.subVectors(W, S);
        let dist = sw.length();
        const full = (L1 + L2) * reach;
        let kk = 1;
        if (dist > full * 0.995) kk = Math.min(1.2, dist / (full * 0.995));
        const l1 = L1 * reach * kk;
        const l2 = L2 * reach * kk;
        dist = Math.min(dist, (l1 + l2) * 0.999);
        dist = Math.max(dist, 0.4);
        sw.normalize();
        const a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
        const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
        pp.copy(p.pole);
        pp.addScaledVector(sw, -pp.dot(sw));
        if (pp.lengthSq() < 1e-5) pp.set(mirror ? 1 : -1, -0.3, 0);
        pp.normalize();
        e.copy(S).addScaledVector(sw, a).addScaledVector(pp, h);
        w.copy(S).addScaledVector(sw, dist);
        placeFrom(upper.current, S, e, d);
        placeFrom(fore.current, e, w, d);
        if (elbow.current) elbow.current.position.copy(e);
        if (shoulder.current) shoulder.current.position.copy(S);
        if (cuffM.current) {
          d.subVectors(w, e).normalize();
          q.lerpVectors(e, w, Math.min(1, sleeve.fore));
          cuffM.current.position.copy(q);
          cuffM.current.quaternion.setFromUnitVectors(Y, d);
          const r = radAt(loose(FO, k), Math.min(1, sleeve.fore)) * 0.98;
          cuffM.current.scale.set(r, 1, r);
        }
        if (hemM.current && hemAt !== null) {
          d.subVectors(e, S).normalize();
          q.lerpVectors(S, e, hemAt);
          hemM.current.position.copy(q);
          hemM.current.quaternion.setFromUnitVectors(Y, d);
          const r = radAt(loose(UP, k), hemAt) * 0.98;
          hemM.current.scale.set(r, 1, r);
        }
        const hp = p.hand;
        hand.current?.apply({ wrist: w, dir: hp.dir, palm: hp.palm, curl: hp.curl });
      },
    };
    return () => {
      handleRef.current = null;
    };
  }, [handleRef, mirror, t, sleeve.fore, hemAt, k, reach]);

  return (
    <group>
      <mesh ref={shoulder} geometry={ball} material={sleeve.upper > 0.02 ? sleeveMat : skinMat} scale={0.54 * k * cap} castShadow />
      <group ref={upper}>
        <mesh geometry={g.skinU} material={skinMat} castShadow />
        {g.slvU && <mesh geometry={g.slvU} material={sleeveMat} castShadow />}
      </group>
      <mesh ref={elbow} geometry={ball} material={sleeve.fore > 0.02 ? sleeveMat : skinMat} scale={(sleeve.fore > 0.02 ? 0.43 : 0.36) * k} castShadow />
      <group ref={fore}>
        <mesh geometry={g.skinF} material={skinMat} castShadow />
        {g.slvF && <mesh geometry={g.slvF} material={sleeveMat} castShadow />}
      </group>
      {sleeve.fore > 0.02 && <mesh ref={cuffM} geometry={ring} material={cuffMat} castShadow />}
      {hemAt !== null && sleeve.upper > 0.02 && <mesh ref={hemM} geometry={ring} material={sleeveMat} castShadow />}
      <HandView handleRef={hand} mirror={mirror} skin={skin} size={handSize} />
    </group>
  );
}
