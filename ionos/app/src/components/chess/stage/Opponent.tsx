import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { CoachCue } from "@/lib/gestures";
import { ArmView, type ArmHandle } from "./ArmRig";
import BodyView, { bodyW, headLayout, shoulderDrop, sleeveSpec } from "./Body";
import HeadView, { type HeadHandle } from "./Head";
import { sqXZ, type MoveDirector } from "./director";
import { personaFor } from "./personas";

const V = THREE.Vector3;
const HIPS = new V(0, -3.5, -7);
const X_AXIS = new V(1, 0, 0);

const CURL = {
  open: [0.12, 0.12, 0.15, 0.2, 0.1],
  relaxed: [0.32, 0.36, 0.42, 0.48, 0.25],
  point: [0, 0.95, 0.95, 0.95, 0.5],
  pinch: [0.62, 0.45, 0.5, 0.55, 0.55],
  chin: [0.1, 0.62, 0.7, 0.72, 0.4],
  flat: [0, 0, 0, 0, 0.05],
};

const damp = (a: number, b: number, rate: number, dt: number) => a + (b - a) * (1 - Math.exp(-rate * dt));
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const ss = (x: number) => {
  const c = clamp(x, 0, 1);
  return c * c * (3 - 2 * c);
};
const BOARD_GAZES: [number, number, number][] = [
  [-2.8, 0.2, 2.2],
  [1.8, 0.25, 2.7],
  [0.2, 0.15, 0.5],
  [2.7, 0.2, -0.2],
  [-1.6, 0.2, 3.1],
];

interface Hand {
  p: THREE.Vector3;
  d: THREE.Vector3;
  n: THREE.Vector3;
  c: number[];
  a: number;
}
const mkHand = (sx: number): Hand => ({ p: new V(sx * 1.5, -0.27, -4.5), d: new V(0, -0.05, 1), n: new V(0, -1, 0), c: [...CURL.relaxed], a: 0.5 });
const idx = (sx: number) => (sx > 0 ? 0 : 1);

function setG(g: Hand, p: [number, number, number], d: [number, number, number], n: [number, number, number], c: number[], a: number) {
  g.p.set(p[0], p[1], p[2]);
  g.d.set(d[0], d[1], d[2]).normalize();
  g.n.set(n[0], n[1], n[2]).normalize();
  for (let i = 0; i < 5; i++) g.c[i] = c[i];
  g.a = a;
}

export interface OpponentProps {
  director: MoveDirector;
  cue: CoachCue | null;
  thinking: boolean;
  personaId: string;
  reduced: boolean;
  orientation: "w" | "b";
  hidden?: boolean;
}

export default function Opponent(props: OpponentProps) {
  const P = useRef(props);
  P.current = props;
  const persona = personaFor(props.personaId);
  const gazePhase = useMemo(() => {
    let hash = 0;
    for (const char of props.personaId) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
    return (hash % 2400) / 1000;
  }, [props.personaId]);
  const bw = bodyW(persona);
  const lay = headLayout(persona);
  const SHX = 1.85 * bw * (1 - 0.11 * (persona.slope ?? 0));
  const SHY = 6.1 - shoulderDrop(persona);
  const calm = !!persona.calm;
  const armK = persona.armScale ?? 1;

  const fig = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const faceApi = useRef<HeadHandle | null>(null);
  const armL = useRef<ArmHandle | null>(null);
  const armR = useRef<ArmHandle | null>(null);

  const geo = useMemo(() => ({ sphere: new THREE.SphereGeometry(1, 20, 14), cyl: new THREE.CylinderGeometry(1, 1, 1, 20, 1), box: new THREE.BoxGeometry(1, 1, 1) }), []);
  const mats = useMemo(
    () => ({
      trim: new THREE.MeshStandardMaterial({ color: "#d9a441", roughness: 0.3, metalness: 0.75 }),
      wood: new THREE.MeshStandardMaterial({ color: "#2c170b", roughness: 0.55, metalness: 0.1 }),
      pants: new THREE.MeshStandardMaterial({ color: "#1d2230", roughness: 0.8 }),
    }),
    [],
  );
  const sleeve = useMemo(() => sleeveSpec(persona), [persona]);

  const st = useRef({
    hands: [mkHand(1), mkHand(-1)],
    goals: [mkHand(1), mkHand(-1)],
    direct: [false, false],
    lean: 0.03,
    shrug: 0,
    yaw: 0,
    pitch: 0,
    roll: 0,
    ix: 0,
    iy: 0,
    smile: 0.15,
    brow: 0,
    tilt: 0,
    mouth: 0,
    blinkAt: 2.2,
    blinkT: -10,
    seen: undefined as string | null | undefined,
    active: null as CoachCue | null,
    t0: 0,
    greeted: false,
    jobId: -1,
    jobSx: -1,
    armStart: new V(),
    gaze: new V(0, 0.3, 0.6),
    tmp: { a: new V(), b: new V(), c: new V(), cam: new V(), headPos: new V(), sh: [new V(), new V()], wr: [new V(), new V()], pole: new V() },
  });


  useFrame((state, delta) => {
    const f = fig.current;
    const tor = torso.current;
    const hd = head.current;
    if (!f || !tor || !hd) return;
    const p = P.current;
    if (p.hidden) return;
    const s = st.current;
    const dt = Math.min(delta, 0.05);
    const reduced = p.reduced;
    const T = reduced ? 0 : state.clock.elapsedTime;
    const flip = p.orientation === "w" ? 1 : -1;
    const sideX = 5.15;
    const { a: tA, b: tB, cam, headPos, sh, wr, pole } = s.tmp;

    // ---- what is happening -------------------------------------------------
    const cue = p.cue;
    if (s.seen === undefined) s.seen = cue?.id ?? null;
    else if (cue && cue.id !== s.seen) {
      s.seen = cue.id;
      if (!reduced) {
        s.active = cue;
        s.t0 = T;
      }
    }
    if (!s.greeted && !reduced && T > 0.9) {
      s.greeted = true;
      if (!s.active) {
        s.active = { id: "greet", kind: "wave", squares: [], ms: 2600 };
        s.t0 = T;
      }
    }
    const tc = T - s.t0;
    const active = s.active && tc * 1000 < s.active.ms ? s.active : null;
    const job = !reduced && p.director.current && p.director.current.who === "opp" ? p.director.current : null;

    // camera, head and eye positions in the figure's own frame
    f.updateWorldMatrix(true, true);
    cam.copy(state.camera.position);
    f.worldToLocal(cam);
    hd.getWorldPosition(headPos);
    f.worldToLocal(headPos);

    if (job && job.id !== s.jobId) {
      s.jobId = job.id;
      const [fx] = sqXZ(job.from);
      s.jobSx = fx * flip > 0.9 ? 1 : -1;
      s.armStart.copy(s.hands[idx(s.jobSx)].p);
    }

    // ---- goals -------------------------------------------------------------
    const goals = s.goals;
    for (const sx of [1, -1]) {
      if (calm) {
        // Alder's hands rest outside the coordinate rail, clear of every playable square.
        setG(goals[idx(sx)], [sx * 5.15, -0.28, -5.05], [sx, 0, -0.18], [0, -1, 0], sx > 0 ? [0.2, 0.24, 0.3, 0.36, 0.2] : [0.4, 0.46, 0.52, 0.56, 0.3], 0.5);
      } else setG(goals[idx(sx)], [sx * sideX, -0.28, -5.05], [sx, 0, -0.18], [0, -1, 0], CURL.relaxed, 0.5);
      s.direct[idx(sx)] = false;
    }
    const face = { smile: persona.mood ?? 0.15, brow: 0, tilt: persona.tilt ?? 0, mouth: 0, roll: 0, nod: 0, shake: 0, shrug: 0 };
    const gaze = s.gaze;
    // idle gaze: mostly the board, now and then the person playing
    if (calm && T % 8 < 1.7) gaze.copy(cam);
    else if (!calm && Math.floor(T / 4.5) % 3 === 2) gaze.copy(cam);
    else if (calm) gaze.set(Math.sin(T * 0.3) * 0.8, 0.2, 0.3 + Math.cos(T * 0.23) * 0.8);
    else {
      const beat = Math.floor((T + gazePhase) / 3.4 + 0.16 * Math.sin((T + gazePhase) * 0.43));
      if (beat % 5 === 4) gaze.copy(cam);
      else gaze.fromArray(BOARD_GAZES[((beat % 5) + 5) % 5]);
    }
    let talking = false;
    const gL = goals[0];
    const gR = goals[1];

    const pointAt = (sq: string, sx: number, ptc: number) => {
      const [wx, wz] = sqXZ(sq);
      const x = wx * flip;
      const z = wz * flip;
      if (calm) {
        // Alder indicates a square with his gaze; his silhouette stays beyond the board edge.
        setG(goals[idx(sx)], [sx * 5.15, -0.12 + 0.05 * Math.sin(ptc * 2), -5.05], [sx, 0, -0.18], [0, -1, 0], CURL.open, 0.55);
      } else {
        // Keep expressive hands beyond the coordinate rail; the square is indicated by gaze only.
        setG(goals[idx(sx)], [sx * sideX, 0.3 + 0.04 * Math.sin(ptc * 2), -5.05], [sx, 0, -0.18], [0, -1, 0], CURL.point, 0.9);
      }
      gaze.set(x, 0.3, z);
    };
    const sideGesture = (sx: number, y: number, curl: number[] = CURL.open, openness = 0.55) =>
      setG(goals[idx(sx)], [sx * sideX, y, -5.05], [sx, 0, -0.18], [0, -1, 0], curl, openness);

    if (active && calm && active.end) {
      // the game is over: a slow nod, a warm look at the player, one open hand offered across the table
      talking = true;
      const u = ss(tc / 0.9) * (1 - ss((tc - 3.4) / 1.1));
      const won = active.end === "win";
      const drew = active.end === "draw";
      setG(
        gR,
        [-4.6 - 0.2 * u, -0.28 + 0.95 * u, -4.75],
        [-1 + u, 0.05 + 0.8 * u, -0.18 + 0.38 * u],
        [0, -1 + 1.1 * u, 0.1 + 0.9 * u],
        CURL.relaxed.map((c, i) => c + (CURL.open[i] - c) * u),
        0.5,
      );
      face.smile = won ? 0.62 : drew ? 0.3 : 0.42;
      face.brow = 0.15;
      face.tilt = won ? 0 : 0.18;
      face.roll = won ? 0.02 : drew ? 0.07 : 0.05;
      face.nod = tc < 1.6 ? 0.1 * Math.sin((Math.PI * tc) / 1.6) : 0;
      gaze.copy(cam);
    } else if (active) {
      talking = true;
      const k = active.kind;
      const dur = active.ms / 1000;
      const fade = ss((dur - tc) / 0.35);
      switch (k) {
        case "wave": {
          if (calm) {
            sideGesture(-1, 0.55 + 0.035 * Math.sin(tc * 2), CURL.relaxed, 0.5);
            face.smile = 0.38;
            face.brow = 0.08;
            face.nod = 0.045 * Math.sin(tc * 2.2);
          } else {
            const w = Math.sin(tc * 7);
            setG(goals[idx(-1)], [-sideX, 0.48 + 0.025 * Math.sin(tc * 2.4), -5.05], [-1, 0.16 * w, -0.18], [0, -1, 0], CURL.open, 0.5);
            face.smile = 0.95;
            face.brow = 0.4;
            face.nod = 0.07 * Math.sin(tc * 3.4);
          }
          gaze.copy(cam);
          break;
        }
        case "point": {
          const sqs = active.squares;
          const which = sqs.length > 1 && tc > dur * 0.5 ? 1 : 0;
          if (sqs.length) {
            const [wx] = sqXZ(sqs[which]);
            pointAt(sqs[which], wx * flip > 0.5 ? 1 : -1, tc);
          }
          face.smile = 0.35;
          face.brow = 0.2;
          face.nod = 0.05 * Math.sin(tc * 3);
          break;
        }
        case "warn": {
          if (calm) sideGesture(1, 0.55, CURL.open, 0.55);
          else sideGesture(1, 0.52 + 0.035 * Math.sin(tc * 2.2), CURL.open, 0.6);
          if (active.squares.length && tc > 0.9) {
            pointAt(active.squares[0], -1, tc);
          } else gaze.copy(cam);
          face.smile = -0.4;
          face.tilt = -0.9;
          face.brow = 0.1;
          face.shake = tc < 1.6 ? 0.2 * Math.sin(tc * 6) : 0;
          break;
        }
        case "shrug": {
          const u = ss(tc / 0.5);
          for (const sx of [1, -1]) {
            if (calm) sideGesture(sx, 0.7 + 0.04 * Math.sin(tc * 2), CURL.open, 0.5);
            else sideGesture(sx, 0.58 + 0.05 * Math.sin(tc * 2), CURL.open, 0.5);
          }
          face.shrug = 0.55 * u * fade;
          face.roll = 0.17 * u;
          face.brow = 0.6;
          face.smile = -0.05;
          gaze.copy(cam);
          break;
        }
        case "approve": {
          if (calm) sideGesture(-1, 0.65 + 0.05 * Math.sin(tc * 2.5), CURL.open, 0.5);
          else sideGesture(-1, 0.62 + 0.04 * Math.sin(tc * 2.5), CURL.open, 0.5);
          face.smile = 0.9;
          face.brow = 0.3;
          face.nod = tc < 1.7 ? 0.16 * Math.sin(tc * 5.5) : 0;
          gaze.copy(cam);
          break;
        }
        case "cheer": {
          for (const sx of [1, -1]) {
            if (calm) sideGesture(sx, 0.65 + 0.04 * Math.sin(tc * 2), CURL.relaxed, 0.5);
            else sideGesture(sx, 0.7 + 0.04 * Math.sin(tc * 2.4), CURL.open, 0.55);
          }
          face.smile = calm ? 0.52 : 1;
          face.brow = calm ? 0.16 : 0.5;
          face.mouth = 0.45;
          face.nod = -0.1;
          gaze.copy(cam);
          break;
        }
        default: {
          // explaining: easy open-handed beats
          const left = Math.floor(tc / 2.6) % 3 === 2;
          const sx = left ? 1 : -1;
          if (calm) sideGesture(sx, 0.52 + 0.06 * Math.sin(tc * 2.3), CURL.open, 0.5);
          else sideGesture(sx, 0.48 + 0.09 * Math.sin(tc * 2.3), CURL.open, 0.5);
          face.smile = calm ? 0.26 : 0.3 + 0.1 * Math.sin(tc * 0.7);
          face.brow = calm ? 0.08 : 0.1 + 0.15 * Math.sin(tc * 2);
          face.nod = calm ? 0.025 * Math.sin(tc * 2.2) : 0.05 * Math.sin(tc * 3.1);
          if (calm ? Math.floor(tc / 4) % 3 !== 2 : Math.floor(tc / 3) % 2 === 0) gaze.copy(cam);
        }
      }
    } else if (p.thinking && !job) {
      // hand to the chin, eyes wandering over the board
      tA.set(calm ? 0.12 : 0, calm ? -1.05 : -0.8, calm ? 0.9 : 1.0);
      hd.localToWorld(tA);
      f.worldToLocal(tA);
      setG(gR, [tA.x - 0.15, tA.y - 0.15, tA.z - 0.05], [0.28, 0.9, 0.35], [0.35, 0.15, -0.9], CURL.chin, 0.75);
      for (let i = 0; i < 4; i++) gL.c[i] = 0.3 + 0.28 * Math.sin(T * 9 - i * 0.9);
      const scan: [number, number][] = [[-2.5, -2], [1.5, -1], [2.5, 1], [-1, 2], [0, 0], [-3, 0.5]];
      const [sx2, sz2] = scan[Math.floor(T / 0.85) % scan.length];
      gaze.set(sx2, 0.2, sz2);
      face.brow = 0.1;
      face.tilt = 0.35;
      face.smile = -0.08;
      face.roll = 0.1;
      face.nod = 0.05;
    }

    if (job) {
      const sx = s.jobSx;
      const g = goals[idx(sx)];
      tA.copy(job.grip);
      tA.x *= flip;
      tA.z *= flip;
      tB.lerpVectors(s.armStart, tA, job.blend);
      const c = CURL.open.map((o, i) => o + (CURL.pinch[i] - o) * job.pinch);
      setG(g, [tB.x, tB.y, tB.z], [-sx * 0.1, -0.8, 0.6], [-sx * 0.45, -0.25, 0.85], c, 1.4);
      s.direct[idx(sx)] = true;
      gaze.copy(tA);
      face.brow = 0.05;
      face.smile = job.captured && job.t > job.d.reach + job.d.grab + job.d.lift ? 0.5 : 0.12;
    }

    // ---- smooth the hands --------------------------------------------------
    for (const sx of [1, -1]) {
      const i = idx(sx);
      const h = s.hands[i];
      const g = goals[i];
      if (s.direct[i]) h.p.copy(g.p);
      else {
        const k = 1 - Math.exp(-dt * (active || p.thinking ? 7 : 5));
        h.p.lerp(g.p, k);
      }
      const ko = 1 - Math.exp(-dt * 9);
      h.d.lerp(g.d, ko).normalize();
      h.n.lerp(g.n, ko).normalize();
      for (let j = 0; j < 5; j++) h.c[j] = damp(h.c[j], g.c[j], 12, dt);
      h.a = damp(h.a, g.a, 12, dt);
      tA.copy(h.p).addScaledVector(h.d, -h.a);
      wr[i].copy(tA);
    }

    // ---- lean in as far as needed to reach ----------------------------------
    const shoulder = (sx: number, th: number, out: THREE.Vector3) => out.set(sx * SHX, SHY + s.shrug, 0).applyAxisAngle(X_AXIS, th).add(HIPS);
    let need = p.thinking ? (calm ? 0.12 : 0.1) : calm ? 0.08 : 0.03;
    for (const sx of [1, -1]) {
      let th = 0;
      for (; th < 0.55; th += 0.05) if (shoulder(sx, th, tA).distanceTo(wr[idx(sx)]) <= 7.4 * armK) break;
      need = Math.max(need, th);
    }
    s.lean = damp(s.lean, need, 5, dt);
    s.shrug = damp(s.shrug, face.shrug, 8, dt);

    // ---- head, face --------------------------------------------------------
    tA.copy(gaze).sub(headPos);
    const yawWant = Math.atan2(tA.x, Math.max(0.1, tA.z));
    const pitchWant = Math.atan2(-tA.y, Math.hypot(tA.x, tA.z));
    const yawT = clamp(yawWant * 0.55, -0.7, 0.7) + face.shake + (reduced ? 0 : (calm ? 0.04 * Math.sin(T * 0.5) : 0.012 * Math.sin(T * 0.31 + gazePhase)));
    const pitchT = clamp(pitchWant * (calm ? 0.45 : 0.6), -0.4, 0.6) - s.lean + face.nod + (reduced ? 0 : (calm ? 0.02 * Math.sin(T * 0.7) : 0.008 * Math.sin(T * 0.37 + gazePhase)));
    s.yaw = damp(s.yaw, yawT, 7, dt);
    s.pitch = damp(s.pitch, pitchT, 7, dt);
    s.roll = damp(s.roll, face.roll, 5, dt);
    const eyeYaw = clamp(yawWant - s.yaw * 1.0, -0.45, 0.45);
    const eyePitch = clamp(pitchWant - (s.pitch + s.lean), -0.4, 0.4);
    s.ix = damp(s.ix, eyeYaw * 0.85, 14, dt);
    s.iy = damp(s.iy, -eyePitch * 0.85, 14, dt);
    s.smile = damp(s.smile, face.smile, 6, dt);
    s.brow = damp(s.brow, face.brow, 7, dt);
    s.tilt = damp(s.tilt, face.tilt, 7, dt);
    const talk = talking && !reduced ? (0.3 + 0.35 * Math.abs(Math.sin(T * 11 + Math.sin(T * 3)))) * (Math.sin(T * 2.3) > -0.6 ? 1 : 0.15) : 0;
    s.mouth = damp(s.mouth, Math.max(face.mouth, talk), 18, dt);

    if (!reduced && T > s.blinkAt) {
      s.blinkT = T;
      s.blinkAt = T + 2 + Math.random() * 3.5;
    }
    const bu = (T - s.blinkT) / 0.18;
    const blink = bu >= 0 && bu < 1 ? Math.sin(Math.PI * bu) : 0;

    tor.rotation.set(s.lean, s.yaw * 0.25, 0);
    const br = reduced ? 0 : Math.sin(T * (calm ? 0.68 : 0.82) + (calm ? 0 : gazePhase));
    tor.scale.set(1 + (calm ? 0.003 : 0.0018) * br, 1 + (calm ? 0.004 : 0.003) * br, 1 + (calm ? 0.006 : 0.004) * br);
    hd.rotation.set(s.pitch, s.yaw * 0.75, s.roll, "YXZ");
    faceApi.current?.apply({ ix: s.ix, iy: s.iy, blink, smile: s.smile, mouth: s.mouth, brow: s.brow, tilt: s.tilt });

    // ---- arms --------------------------------------------------------------
    for (const sx of [1, -1]) {
      const i = idx(sx);
      const S = shoulder(sx, s.lean, sh[i]);
      pole.set(sx * 0.45, -0.9, -0.6);
      const h = s.hands[i];
      (sx > 0 ? armL : armR).current?.apply({ shoulder: S, pole, hand: { wrist: wr[i], dir: h.d, palm: h.n, curl: h.c } });
    }
  });

  const skin = useMemo(() => ({ color: persona.skin, roughness: persona.skinRough ?? 0.58 }), [persona]);

  return (
    <group ref={fig} rotation={[0, props.orientation === "w" ? 0 : Math.PI, 0]} visible={!props.hidden}>
      {/* the high-backed chair */}
      <mesh position={[0, 2.6, -9.2]} geometry={geo.box} material={mats.wood} scale={[5.8, 15.4, 0.6]} castShadow receiveShadow />
      <mesh position={[0, 10.6, -9.1]} geometry={geo.box} material={mats.wood} scale={[6.6, 0.7, 0.9]} castShadow />
      {[-1, 1].map((sx) => (
        <group key={sx}>
          <mesh position={[sx * 3.1, 10.9, -9.1]} geometry={geo.sphere} material={mats.trim} scale={0.4} castShadow />
          <mesh position={[sx * 2.6, 2.6, -8.85]} geometry={geo.box} material={mats.wood} scale={[0.45, 15.4, 0.5]} />
          {[0, 1, 2, 3, 4].map((k) => (
            <mesh key={k} position={[sx * 1.6, 1 + k * 1.9, -8.85]} geometry={geo.sphere} material={mats.trim} scale={0.16} />
          ))}
        </group>
      ))}
      <mesh position={[0, -4.9, -7.2]} geometry={geo.box} material={mats.wood} scale={[5.6, 0.5, 4.6]} castShadow receiveShadow />
      {/* legs under the table */}
      {[-1, 1].map((sx) => (
        <group key={sx}>
          <mesh position={[sx * 1.0, -4.3, -5.3]} geometry={geo.box} material={mats.pants} scale={[1.4, 1.2, 4.2]} castShadow />
          <mesh position={[sx * 1.0, -6.3, -3.3]} geometry={geo.cyl} material={mats.pants} scale={[0.6, 3.4, 0.6]} castShadow />
        </group>
      ))}

      <group ref={torso} position={HIPS}>
        <BodyView persona={persona} />
        <group ref={head} position={[0, lay.y, 0.15]} scale={lay.scale}>
          <HeadView persona={persona} handleRef={faceApi} />
        </group>
      </group>

      <ArmView handleRef={armR} mirror={false} skin={skin} sleeve={sleeve} handSize={persona.kid ? 0.84 : 1} reach={armK} cap={persona.slope ? 1.1 : 1} />
      <ArmView handleRef={armL} mirror skin={skin} sleeve={sleeve} handSize={persona.kid ? 0.84 : 1} reach={armK} cap={persona.slope ? 1.1 : 1} />
      {persona.warm && <pointLight position={[0.6, 4.6, -3.6]} color="#ffc98a" intensity={6} distance={6} decay={2} />}
    </group>
  );
}
