import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { HandView, type HandHandle } from "./ArmRig";
import { sqXZ, type MoveDirector } from "./director";

const V = THREE.Vector3;
const OPEN = [0.15, 0.2, 0.25, 0.3, 0.15];
const PINCH = [0.62, 0.45, 0.5, 0.55, 0.55];
const ss = (x: number) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/** The player's own glowing hand, which slides in from their side of the table to carry the piece they chose. */
export default function PlayerHands({ director, orientation }: { director: MoveDirector; orientation: "w" | "b" }) {
  const hands = [useRef<HandHandle | null>(null), useRef<HandHandle | null>(null)];
  const cuffs = [useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null)];
  const skin = useMemo(() => ({ color: "#f3c690", emissive: "#ffb454", emissiveIntensity: 0.28, opacity: 0.9, roughness: 0.5 }), []);
  const cuffGeo = useMemo(() => new THREE.TorusGeometry(0.42, 0.07, 8, 28), []);
  const sleeveGeo = useMemo(() => new THREE.CylinderGeometry(0.42, 0.62, 5, 20, 1, true), []);
  const sleeveMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#f3c690", emissive: "#ffb454", emissiveIntensity: 0.3, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }), []);
  const sleeves = [useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null)];
  const cuffMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#e0aa45", metalness: 0.7, roughness: 0.3, emissive: "#8a5a12", emissiveIntensity: 0.35 }), []);
  const s = useRef({
    jobId: -1,
    side: 0,
    start: new V(),
    last: new V(),
    leave: 9,
    pos: new V(),
    dir: new V(),
    palm: new V(),
    wrist: new V(),
    curl: [...OPEN],
    tmp: new V(),
  });

  useFrame((_, delta) => {
    const st = s.current;
    const dt = Math.min(delta, 0.05);
    const u = orientation === "w" ? 1 : -1;
    const job = director.current && director.current.who === "me" ? director.current : null;
    if (job) {
      if (job.id !== st.jobId) {
        st.jobId = job.id;
        const [fx] = sqXZ(job.from);
        st.side = fx * u >= -0.9 ? 0 : 1;
        st.start.set(fx * 0.6 + (st.side === 0 ? 2.4 : -2.4) * u, 3.4, 7.4 * u);
      }
      st.pos.lerpVectors(st.start, job.grip, job.blend);
      st.last.copy(st.pos);
      st.leave = 0;
      for (let i = 0; i < 5; i++) st.curl[i] = OPEN[i] + (PINCH[i] - OPEN[i]) * job.pinch;
    } else if (st.leave < 0.5) {
      st.leave += dt;
      st.pos.lerpVectors(st.last, st.start, ss(st.leave / 0.5));
      for (let i = 0; i < 5; i++) st.curl[i] += (OPEN[i] - st.curl[i]) * 0.2;
    }
    const show = !!job || st.leave < 0.5;
    for (let i = 0; i < 2; i++) {
      const on = show && st.side === i;
      hands[i].current?.setVisible(on);
      if (cuffs[i].current) cuffs[i].current!.visible = on;
      if (sleeves[i].current) sleeves[i].current!.visible = on;
    }
    if (!show) return;
    st.dir.set(0, -0.8, -0.6 * u).normalize();
    st.palm.set(0, -0.3, -0.85 * u).normalize();
    st.wrist.copy(st.pos).addScaledVector(st.dir, -1.4);
    const i = st.side;
    hands[i].current?.apply({ wrist: st.wrist, dir: st.dir, palm: st.palm, curl: st.curl });
    const c = cuffs[i].current;
    if (c) {
      c.position.copy(st.wrist).addScaledVector(st.dir, -0.1);
      c.quaternion.setFromUnitVectors(st.tmp.set(0, 0, 1), st.dir);
    }
    const sl = sleeves[i].current;
    if (sl) {
      sl.position.copy(st.wrist).addScaledVector(st.dir, -2.6);
      sl.quaternion.setFromUnitVectors(st.tmp.set(0, 1, 0), st.dir);
    }
  });

  return (
    <group>
      <HandView handleRef={hands[0]} mirror={false} skin={skin} castShadow={false} hidden />
      <HandView handleRef={hands[1]} mirror skin={skin} castShadow={false} hidden />
      <mesh ref={cuffs[0]} geometry={cuffGeo} material={cuffMat} visible={false} />
      <mesh ref={cuffs[1]} geometry={cuffGeo} material={cuffMat} visible={false} />
      <mesh ref={sleeves[0]} geometry={sleeveGeo} material={sleeveMat} visible={false} />
      <mesh ref={sleeves[1]} geometry={sleeveGeo} material={sleeveMat} visible={false} />
    </group>
  );
}
