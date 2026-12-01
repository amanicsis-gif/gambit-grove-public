import { useMemo } from "react";
import * as THREE from "three";
import { grid, lookup, smoothRows } from "./loft";
import type { Persona } from "./personas";
import type { SleeveSpec } from "./ArmRig";

const PT = 2.6;
const TORSO = smoothRows(
  [
    [-1.6, 1.55, 1.0, 0.9],
    [0.4, 1.5, 0.96, 0.86],
    [2.4, 1.62, 1.0, 0.9],
    [4.1, 1.88, 1.08, 0.92],
    [5.3, 2.1, 1.0, 0.86],
    [5.95, 2.02, 0.88, 0.77],
    [6.4, 1.45, 0.72, 0.66],
    [6.75, 0.8, 0.6, 0.56],
    [6.95, 0.52, 0.52, 0.5],
  ],
  5,
);

export const bodyW = (p: Persona) => p.bodyW ?? 1;
const sstep = (x: number) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};
/** how far the shoulder line sits below the default (0 for most coaches) */
export const shoulderDrop = (p: Persona) => 0.65 * (p.slope ?? 0);
/** head height above the hips, and its size */
export const headLayout = (p: Persona) => ({ y: 8.4 + ((p.neck ?? 1) - 1) * 0.6, scale: p.kid ? 1.22 : 1.1 });

export function sleeveSpec(p: Persona): SleeveSpec {
  if (p.shortSleeves) return { color: p.jacket, upper: 0.5, fore: 0, kid: p.kid };
  if (p.rolled) return { color: p.jacket, upper: 1, fore: 0.2, cuff: p.trim, kid: p.kid };
  return { color: p.jacket, upper: 1, fore: 1, wool: p.wool, cuff: p.outfit === "suit" ? p.collar : p.outfit === "robe" ? p.trim : p.outfit === "zip" || p.outfit === "hoodie" ? p.collar : p.trim, kid: p.kid };
}

const shade = (c: string, k: number, to = "#000000") => new THREE.Color(c).lerp(new THREE.Color(to), k);

export default function BodyView({ persona }: { persona: Persona }) {
  const bw = bodyW(persona);
  const sl = persona.slope ?? 0;
  const rows = useMemo(
    () =>
      TORSO.map(([y, w, f, b]) => {
        // a relaxed shoulder line: the widest rows sit lower and a little narrower
        const bump = sstep((y - 3.6) / 1.7) * (1 - sstep((y - 5.95) / 1.0));
        return [y - 0.5 * sl * bump, w * bw * (1 - 0.1 * sl * bump), f * (0.55 + 0.45 * bw), b * (0.55 + 0.45 * bw)];
      }),
    [bw, sl],
  );
  const torsoZ = (x: number, y: number) => {
    const [, W, Df] = lookup(rows, y);
    const r = Math.min(0.995, Math.abs(x) / W);
    return Df * Math.pow(1 - Math.pow(r, PT), 1 / PT);
  };

  const geo = useMemo(() => {
    const K = 40;
    const E = 2 / PT;
    const sg = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), E);
    const panel = (fa: (v: number) => number, fb: (v: number) => number, yTop: number, yBot: number, off: number, J = 8, K2 = 4) =>
      grid(
        J,
        K2,
        (j, k, o) => {
          const v = j / J;
          const y = yTop + (yBot - yTop) * v;
          const x = fa(v) + (fb(v) - fa(v)) * (k / K2);
          o.set(x, y, torsoZ(x, y) + off);
        },
        false,
      );
    return {
      torso: grid(rows.length - 1, K, (j, k, o) => {
        const [y, W, Df, Db] = rows[j];
        const a = Math.PI + (k / K) * Math.PI * 2;
        const c = Math.cos(a);
        o.set(W * sg(Math.sin(a)), y, (c >= 0 ? Df : Db) * sg(c));
      }, true, true),
      panel,
      sphere: new THREE.SphereGeometry(1, 20, 14),
      torus: new THREE.TorusGeometry(1, 0.1, 10, 36),
      furTorus: new THREE.TorusGeometry(1, 0.27, 14, 40),
      cone: new THREE.ConeGeometry(1, 1, 5),
      neck: new THREE.CylinderGeometry(0.46, 0.56, 1.6, 22, 1),
      collarOpen: new THREE.CylinderGeometry(0.66, 0.72, 0.55, 26, 1, true, 0.55, Math.PI * 2 - 1.1),
      capsule: new THREE.CapsuleGeometry(0.035, 1, 4, 8),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows]);

  const m = useMemo(
    () => ({
      cloth: persona.wool
        ? new THREE.MeshPhysicalMaterial({ color: persona.jacket, roughness: 0.9, sheen: 0.8, sheenRoughness: 0.6, sheenColor: new THREE.Color("#8a8f9e") })
        : new THREE.MeshStandardMaterial({ color: persona.jacket, roughness: 0.78, metalness: 0.0 }),
      lapel: persona.wool
        ? new THREE.MeshPhysicalMaterial({ color: shade(persona.jacket, 0.18), roughness: 0.82, sheen: 0.6, sheenRoughness: 0.5, sheenColor: new THREE.Color("#8a8f9e"), side: THREE.DoubleSide })
        : new THREE.MeshStandardMaterial({ color: shade(persona.jacket, 0.22), roughness: 0.7, side: THREE.DoubleSide }),
      under: new THREE.MeshStandardMaterial({ color: persona.under, roughness: persona.wool ? 0.9 : 0.8, side: THREE.DoubleSide }),
      collar: new THREE.MeshStandardMaterial({ color: persona.collar, roughness: 0.75, side: THREE.DoubleSide }),
      trim: new THREE.MeshStandardMaterial({ color: persona.trim, roughness: 0.4, metalness: persona.outfit === "robe" || persona.outfit === "suit" ? 0.5 : 0.05, side: THREE.DoubleSide }),
      gold: new THREE.MeshStandardMaterial({ color: "#e2b44e", roughness: 0.3, metalness: 0.85, side: THREE.DoubleSide }),
      tie: new THREE.MeshStandardMaterial({ color: persona.tie ?? persona.bowtie ?? "#222", roughness: persona.wool ? 0.62 : 0.5, side: THREE.DoubleSide }),
      fur: new THREE.MeshStandardMaterial({ color: persona.fur ?? "#d8ccb8", roughness: 0.95 }),
      skin: new THREE.MeshStandardMaterial({ color: persona.skin, roughness: persona.skinRough ?? 0.56, emissive: persona.skin, emissiveIntensity: 0.05 }),
      dark: new THREE.MeshStandardMaterial({ color: shade(persona.jacket, 0.35), roughness: 0.85, side: THREE.DoubleSide }),
    }),
    [persona],
  );

  const o = persona.outfit;
  const nk = persona.kid ? 0.88 : 1;
  const vHalf = (v: number) => 0.62 * (1 - v * 0.92);

  return (
    <group>
      <mesh geometry={geo.torso} material={m.cloth} castShadow receiveShadow />
      <mesh geometry={geo.neck} material={m.skin} position={[0, 7.1, 0.04]} scale={[nk, 1 + ((persona.neck ?? 1) - 1) * 0.5, nk]} castShadow />

      {(o === "suit" || o === "robe") && <mesh geometry={geo.panel((v) => -vHalf(v), (v) => vHalf(v), 6.82, o === "robe" ? 5.8 : 5.0, 0.035)} material={o === "robe" ? m.under : m.collar} />}
      {o === "suit" &&
        [-1, 1].map((sx) => (
          <mesh key={sx} geometry={geo.panel((v) => sx * (vHalf(v) + 0.02), (v) => sx * (vHalf(v) + 0.36 + 0.3 * Math.sin(Math.PI * Math.min(1, v * 1.15))), 6.78, 4.9, 0.06)} material={m.lapel} />
        ))}
      {o === "suit" && persona.tie && (
        <group>
          <mesh geometry={geo.panel((v) => -(0.1 + 0.08 * v), (v) => 0.1 + 0.08 * v, 6.5, 4.2, 0.07)} material={m.tie} />
          <mesh geometry={geo.sphere} material={m.tie} position={[0, 6.52, torsoZ(0, 6.52) + 0.1]} scale={[0.19, 0.15, 0.1]} />
        </group>
      )}
      {o === "suit" && persona.bowtie && (
        <group position={[0, 6.62, torsoZ(0, 6.62) + 0.13]}>
          {[-1, 1].map((sx) => (
            <mesh key={sx} geometry={geo.cone} material={m.tie} position={[sx * 0.27, 0, 0]} rotation={[0, 0, (sx * -Math.PI) / 2]} scale={[0.2, 0.36, 0.12]} />
          ))}
          <mesh geometry={geo.sphere} material={m.tie} scale={0.1} />
        </group>
      )}
      {o === "suit" &&
        [3.3, 2.5].map((y) => <mesh key={y} geometry={geo.sphere} material={m.trim} position={[0.12, y, torsoZ(0.12, y) + 0.04]} scale={0.1} />)}
      {(o === "suit" || o === "shirt") && <mesh geometry={geo.torus} material={m.collar} position={[0, persona.slope ? 6.78 : 6.82, 0.02]} rotation={[Math.PI / 2, 0, 0]} scale={persona.slope ? [0.62, 0.58, 1.05] : [0.64, 0.6, 1.6]} />}

      {o === "tee" && (
        <group>
          <mesh geometry={geo.torus} material={m.dark} position={[0, 6.8, 0.04]} rotation={[Math.PI / 2 - 0.12, 0, 0]} scale={[0.7, 0.62, 1.5]} />
          <mesh geometry={geo.panel((v) => -0.5 * (1 - v * 0.9), (v) => 0.5 * (1 - v * 0.9), 6.9, 6.2, 0.02, 4, 4)} material={m.skin} />
        </group>
      )}

      {o === "zip" && (
        <group>
          <mesh geometry={geo.collarOpen} material={m.dark} position={[0, 6.85, 0.02]} />
          <mesh geometry={geo.panel((v) => -(0.22 * (1 - v)), (v) => 0.22 * (1 - v), 6.8, 6.0, 0.03, 4, 4)} material={m.under} />
          <mesh geometry={geo.panel(() => -0.03, () => 0.03, 6.3, 1.2, 0.05, 10, 1)} material={m.trim} />
          <mesh geometry={geo.sphere} material={m.gold} position={[0, 6.3, torsoZ(0, 6.3) + 0.08]} scale={[0.07, 0.12, 0.04]} />
          {[-1, 1].map((sx) => (
            <mesh key={sx} geometry={geo.panel(() => sx * 1.55, () => sx * 1.62, 5.6, 1.4, 0.0, 6, 1)} material={m.trim} />
          ))}
        </group>
      )}

      {o === "hoodie" && (
        <group>
          <mesh geometry={geo.torus} material={m.cloth} position={[0, 6.95, -0.25]} rotation={[Math.PI / 2 - 0.55, 0, 0]} scale={[0.95, 0.9, 2.9]} castShadow />
          <mesh geometry={geo.torus} material={m.dark} position={[0, 6.8, 0.04]} rotation={[Math.PI / 2 - 0.12, 0, 0]} scale={[0.72, 0.64, 1.4]} />
          {[-1, 1].map((sx) => (
            <group key={sx} position={[sx * 0.3, 5.55, torsoZ(sx * 0.3, 5.55) + 0.06]}>
              <mesh geometry={geo.capsule} material={m.trim} scale={[1, 1.5, 1]} />
              <mesh geometry={geo.sphere} material={m.trim} position={[0, -0.78, 0]} scale={[0.06, 0.1, 0.06]} />
            </group>
          ))}
        </group>
      )}

      {o === "shirt" && (
        <group>
          {[-1, 1].map((sx) => (
            <mesh key={sx} geometry={geo.panel((v) => sx * (0.05 + 0.12 * v), (v) => sx * (0.62 - 0.3 * v), 6.95, 6.05, 0.06)} material={m.lapel} />
          ))}
          <mesh geometry={geo.panel(() => -0.45, () => 0.45, 6.2, 6.1, 0.0, 1, 1)} material={m.under} visible={false} />
          <mesh geometry={geo.panel(() => -0.06, () => 0.06, 6.1, 2.2, 0.035, 10, 1)} material={m.dark} />
          {[5.5, 4.6, 3.7, 2.8].map((y) => (
            <mesh key={y} geometry={geo.sphere} material={m.trim} position={[0, y, torsoZ(0, y) + 0.06]} scale={0.065} />
          ))}
          <mesh geometry={geo.panel(() => 0.78, () => 1.3, 4.9, 4.2, 0.03, 3, 3)} material={m.dark} />
        </group>
      )}

      {o === "robe" && (
        <group>
          <mesh geometry={geo.furTorus} material={m.fur} position={[0, 6.1, 0.02]} rotation={[Math.PI / 2, 0, 0]} scale={[1.4, 1.0, 1.3]} castShadow />
          {[-1, 1].map((sx) => (
            <mesh key={sx} geometry={geo.panel(() => sx * 0.7, () => sx * 0.88, 5.6, 1.2, 0.05, 8, 1)} material={m.gold} />
          ))}
          <mesh geometry={geo.sphere} material={m.gold} position={[0, 4.6, torsoZ(0, 4.6) + 0.07]} scale={[0.15, 0.15, 0.08]} />
        </group>
      )}
    </group>
  );
}
