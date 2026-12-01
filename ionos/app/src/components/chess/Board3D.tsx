import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { OrbitControls, Sparkles } from "./scene-extras";
import * as THREE from "three";
import { piecesOf, FILES, type BoardRenderProps, type BoardPiece } from "@/lib/chessUtil";
import { useSettings, type CameraPreset, type PieceStyle3D } from "@/lib/settings";
import { THEMES } from "./Board2D";
import { getPieceGeometry } from "./pieceGeometry";
import Opponent from "./stage/Opponent";
import PlayerHands from "./stage/PlayerHands";
import { Candles, StudyRoom, Table } from "./stage/Study";
import { MoveDirector, detectMove } from "./stage/director";

const STYLES: Record<PieceStyle3D, { w: THREE.MeshPhysicalMaterialParameters; b: THREE.MeshPhysicalMaterialParameters; outline: string; trimW: string; trimB: string; trimMetal?: number; name: string }> = {
  ivory_ebony: { name: "Ivory & Ebony", w: { color: "#F2E6CC", roughness: 0.4, metalness: 0.02, clearcoat: 0.45 }, b: { color: "#1B120D", roughness: 0.26, metalness: 0.05, clearcoat: 0.95, clearcoatRoughness: 0.18 }, outline: "#E8D9B8", trimW: "#2B1A10", trimB: "#F1E6CB", trimMetal: 0.04 },
  marble_onyx: { name: "Marble & Onyx", w: { color: "#F8F8F6", roughness: 0.18, metalness: 0, clearcoat: 1 }, b: { color: "#27303D", roughness: 0.18, metalness: 0.15, clearcoat: 1 }, outline: "#A9BCD1", trimW: "#8296B0", trimB: "#DCE4EE" },
  gold_silver: { name: "Gold & Gunmetal", w: { color: "#E0BC5E", roughness: 0.28, metalness: 0.85 }, b: { color: "#5A6272", roughness: 0.3, metalness: 0.8 }, outline: "#D6DCE6", trimW: "#8A5A12", trimB: "#EEF0F4" },
};


let grainTex: THREE.CanvasTexture | null = null;
/** soft wood grain, tinted by each square's colour */
function woodGrain() {
  if (grainTex) return grainTex;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, 256, 256);
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 90; i++) {
    const y = rnd() * 256;
    const a = 0.05 + rnd() * 0.12;
    g.strokeStyle = `rgba(60,30,10,${a})`;
    g.lineWidth = 0.6 + rnd() * 2.2;
    g.beginPath();
    g.moveTo(0, y);
    for (let x = 0; x <= 256; x += 32) g.lineTo(x, y + Math.sin(x * 0.03 + i) * 3 + (rnd() - 0.5) * 2);
    g.stroke();
  }
  grainTex = new THREE.CanvasTexture(c);
  grainTex.colorSpace = THREE.SRGBColorSpace;
  grainTex.anisotropy = 4;
  return grainTex;
}

function cameraFor(preset: CameraPreset, orientation: "w" | "b"): { position: [number, number, number]; target: [number, number, number] } {
  const s = orientation === "w" ? 1 : -1;
  switch (preset) {
    case "black": return { position: [0, 9.5, -11 * s], target: [0, 0.5, 1.5 * s] };
    case "top": return { position: [0, 17, 0.01 * s], target: [0, 0, -0.8 * s] };
    case "side": return { position: [12.5, 6.5, 0.5 * s], target: [0, 1.8, -1.5 * s] };
    case "cinematic": return { position: [10 * s, 5.6, 9 * s], target: [0, 2, -1.5 * s] };
    default: return { position: [0, 8.6, 12.4 * s], target: [0, 2, -2.2 * s] };
  }
}

function pos(sq: string): [number, number] {
  const f = FILES.indexOf(sq[0]);
  const r = Number(sq[1]) - 1;
  return [f - 3.5, 3.5 - r];
}

function PieceBody({ piece, selected, accent, style }: { piece: BoardPiece; selected: boolean; accent: string; style: PieceStyle3D }) {
  const white = piece.color === "w";
  const st = STYLES[style];
  const params = white ? st.w : st.b;
  const geo = getPieceGeometry(piece.type);
  const trimColor = white ? st.trimW : st.trimB;
  return (
    <>
      <mesh castShadow receiveShadow geometry={geo.body}>
        <meshPhysicalMaterial {...params} emissive={selected ? accent : white ? "#000000" : "#120d0a"} emissiveIntensity={selected ? 0.35 : 0.25} />
      </mesh>
      <mesh castShadow geometry={geo.trim}>
        <meshPhysicalMaterial color={trimColor} emissive={trimColor} emissiveIntensity={selected ? 0.3 : st.trimMetal !== undefined ? 0.05 : 0.16} metalness={st.trimMetal ?? 0.6} roughness={st.trimMetal !== undefined ? 0.4 : 0.28} clearcoat={0.6} clearcoatRoughness={0.25} />
      </mesh>
      {!white && (
        <mesh geometry={geo.body} scale={[1.045, 1.012, 1.045]}>
          <meshBasicMaterial color={st.outline} side={THREE.BackSide} transparent opacity={0.5} />
        </mesh>
      )}
    </>
  );
}

function Piece({ piece, selected, onClick, onDown, accent, style, dragAt, animFrom, director }: { piece: BoardPiece; selected: boolean; onClick: (e: ThreeEvent<MouseEvent>) => void; onDown: (e: ThreeEvent<PointerEvent>) => void; accent: string; style: PieceStyle3D; dragAt: [number, number] | null; animFrom: string | null; director: MoveDirector }) {
  const ref = useRef<THREE.Group>(null);
  const [sx, sz] = pos(piece.square);
  const cur = useRef<[number, number]>(animFrom ? pos(animFrom) : [sx, sz]);
  const [x, z] = cur.current;
  const white = piece.color === "w";
  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    const c = cur.current;
    // a hand is carrying (or about to carry) this piece
    const held = dragAt ? null : director.posFor(piece.color, piece.square);
    if (held) {
      c[0] = held.x;
      c[1] = held.z;
      g.position.set(held.x, held.y, held.z);
      return;
    }
    if (dragAt) {
      c[0] = dragAt[0];
      c[1] = dragAt[1];
    } else {
      const k = Math.min(1, dt * 9);
      c[0] += (sx - c[0]) * k;
      c[1] += (sz - c[1]) * k;
    }
    const remaining = Math.hypot(sx - c[0], sz - c[1]);
    const ty = dragAt ? 0.55 : (selected ? 0.32 : 0.05) + Math.min(0.45, remaining * 0.22);
    g.position.y += (ty - g.position.y) * Math.min(1, dt * 12);
    g.position.x = c[0];
    g.position.z = c[1];
  });
  return (
    <group ref={ref} position={[x, 0.05, z]} onClick={onClick} onPointerDown={onDown} rotation={[0, white ? 0 : Math.PI, 0]}>
      <PieceBody piece={piece} selected={selected} accent={accent} style={style} />
    </group>
  );
}

/** A captured piece that gets knocked off the board as the capturing piece arrives. */
function Ghost({ piece, jobId, dir, style, accent, director }: { piece: BoardPiece; jobId: number; dir: [number, number]; style: PieceStyle3D; accent: string; director: MoveDirector }) {
  const ref = useRef<THREE.Group>(null);
  const [x, z] = pos(piece.square);
  useFrame(() => {
    const g = ref.current;
    if (!g) return;
    const k = director.ghostState(jobId);
    g.visible = k >= 0 && k < 1;
    if (!g.visible) return;
    g.position.set(x + dir[0] * k * 2.2, 0.05 + Math.sin(Math.PI * Math.min(1, k * 1.2)) * 0.5, z + dir[1] * k * 2.2);
    g.rotation.set(dir[1] * k * 1.6, piece.color === "w" ? 0 : Math.PI, -dir[0] * k * 1.6);
    g.scale.setScalar(1 - k * 0.55);
  });
  return (
    <group ref={ref} position={[x, 0.05, z]}>
      <PieceBody piece={piece} selected={false} accent={accent} style={style} />
    </group>
  );
}

function DirectorTick({ director }: { director: MoveDirector }) {
  useFrame((_, dt) => director.tick(Math.min(dt, 0.05)), -2);
  return null;
}

function CameraRig({ target, look, reduced }: { target: [number, number, number]; look: [number, number, number]; reduced: boolean }) {
  const { camera } = useThree();
  const vec = useMemo(() => new THREE.Vector3(...target), [target]);
  const anim = useRef(true);
  const last = useRef(target.join(","));
  if (last.current !== target.join(",")) {
    last.current = target.join(",");
    anim.current = true;
  }
  useFrame((_, dt) => {
    if (!anim.current) return;
    if (reduced) {
      camera.position.copy(vec);
      anim.current = false;
    } else {
      camera.position.lerp(vec, Math.min(1, dt * 3));
      if (camera.position.distanceTo(vec) < 0.05) anim.current = false;
    }
    camera.lookAt(look[0], look[1], look[2]);
  });
  return null;
}

function useLabelTexture(text: string) {
  return useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#F7E7C6";
    ctx.font = "bold 92px 'JetBrains Mono Variable', ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 64, 70);
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 8;
    return t;
  }, [text]);
}

function Label({ text, position, rotZ }: { text: string; position: [number, number, number]; rotZ: number }) {
  const tex = useLabelTexture(text);
  return (
    <mesh position={position} rotation={[-Math.PI / 2, 0, rotZ]}>
      <planeGeometry args={[0.5, 0.5]} />
      <meshBasicMaterial map={tex} transparent toneMapped={false} />
    </mesh>
  );
}

function Coords({ orientation }: { orientation: "w" | "b" }) {
  const rot = orientation === "w" ? 0 : Math.PI;
  const e = 4.42;
  return (
    <group data-testid="coords-3d">
      {FILES.map((f, i) => (
        <group key={f}>
          <Label text={f.toUpperCase()} position={[i - 3.5, 0.012, e]} rotZ={rot} />
          <Label text={f.toUpperCase()} position={[i - 3.5, 0.012, -e]} rotZ={rot} />
        </group>
      ))}
      {[...Array(8)].map((_, i) => (
        <group key={i}>
          <Label text={String(i + 1)} position={[-e, 0.012, 3.5 - i]} rotZ={rot} />
          <Label text={String(i + 1)} position={[e, 0.012, 3.5 - i]} rotZ={rot} />
        </group>
      ))}
    </group>
  );
}

function ArrowMesh({ from, to, color }: { from: string; to: string; color: string }) {
  const [x1, z1] = pos(from);
  const [x2, z2] = pos(to);
  const dx = x2 - x1, dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  const ang = Math.atan2(dx, dz);
  return (
    <group position={[x1, 0.14, z1]} rotation={[0, ang, 0]}>
      <mesh position={[0, 0, (len - 0.35) / 2]}>
        <boxGeometry args={[0.14, 0.03, Math.max(0.1, len - 0.35)]} />
        <meshBasicMaterial color={color} transparent opacity={0.85} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0, len - 0.2]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.24, 0.42, 3]} />
        <meshBasicMaterial color={color} transparent opacity={0.92} toneMapped={false} />
      </mesh>
    </group>
  );
}

function Backdrop({ kind, reduced, orientation }: { kind: string; reduced: boolean; orientation: "w" | "b" }) {
  const s = orientation === "w" ? 1 : -1;
  if (kind === "neon_grid") {
    return (
      <>
        <color attach="background" args={["#050a18"]} />
        <fog attach="fog" args={["#050a18", 18, 44]} />
        <gridHelper args={[80, 80, "#0EA5E9", "#0c4a6e"]} position={[0, -8, 0]} />
        <pointLight position={[-7, 4, -7]} color="#38BDF8" intensity={35} />
        <pointLight position={[7, 4, 7]} color="#A855F7" intensity={20} />
        {!reduced && <Sparkles count={60} scale={[18, 6, 18]} size={2} speed={0.3} color="#38BDF8" />}
      </>
    );
  }
  if (kind === "great_hall") {
    return (
      <>
        <color attach="background" args={["#1a1008"]} />
        <fog attach="fog" args={["#1a1008", 16, 40]} />
        <mesh position={[0, -8, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[80, 80]} />
          <meshStandardMaterial color="#20150c" roughness={0.7} />
        </mesh>
        {[...Array(8)].map((_, i) => {
          const a = (i / 8) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.cos(a) * 13, 4, Math.sin(a) * 13]}>
              <cylinderGeometry args={[0.6, 0.7, 24, 16]} />
              <meshStandardMaterial color="#3b2a1a" roughness={0.8} />
            </mesh>
          );
        })}
        <pointLight position={[0, 8, 0]} color="#FBBF24" intensity={25} />
        {!reduced && <Sparkles count={80} scale={[20, 8, 20]} size={3} speed={0.2} color="#FCD34D" />}
      </>
    );
  }
  return (
    <>
      <color attach="background" args={["#0e0806"]} />
      <StudyRoom orientation={orientation} reduced={reduced} />
      <pointLight position={[0, 11, -11 * s]} color="#ffd9a8" intensity={70} distance={45} decay={2} />
      <pointLight position={[0, 9.5, 3 * s]} color="#ffe2bd" intensity={55} distance={30} decay={2} />
    </>
  );
}

export default function Board3D(p: BoardRenderProps) {
  const { settings } = useSettings();
  const t = THEMES[settings.theme] ?? THEMES.royal_wood;
  const alder = p.stage?.personaId === "prof_alder";
  const style = (settings.pieceStyle3d ?? "ivory_ebony") as PieceStyle3D;
  const pieces = useMemo(() => piecesOf(p.fen), [p.fen]);
  const preset: CameraPreset = settings.camera;
  const cam = cameraFor(preset, p.orientation);
  const camPos = cam.position;
  const director = useMemo(() => new MoveDirector(), []);
  const seen = useRef<{ key: string; pieces: BoardPiece[] } | null>(null);
  const ghost = useRef<{ jobId: number; piece: BoardPiece; dir: [number, number] } | null>(null);
  const [drag, setDrag] = useState<{ from: string; x: number; z: number; moved: boolean } | null>(null);
  const lastDrop = useRef<string | null>(null);
  if (p.lastMove && lastDrop.current && p.lastMove[1] !== lastDrop.current) lastDrop.current = null;
  // work out whether the position just changed by a single move, and if so let a hand play it
  const moveKey = `${p.fen}|${p.lastMove?.join("") ?? ""}`;
  if (!seen.current) seen.current = { key: moveKey, pieces };
  else if (seen.current.key !== moveKey) {
    const before = seen.current.pieces;
    seen.current = { key: moveKey, pieces };
    ghost.current = null;
    const mv = settings.reducedMotion ? null : detectMove(before, pieces, p.lastMove);
    if (!mv) director.clear();
    else if (lastDrop.current !== mv.to) {
      const who = mv.color === p.orientation ? "me" : "opp";
      const job = director.push({ ...mv, who, speed: who === "me" ? 1.9 : 1 });
      if (mv.captured) {
        const [fx, fz] = pos(mv.from);
        const [tx, tz] = pos(mv.to);
        const len = Math.hypot(tx - fx, tz - fz) || 1;
        ghost.current = { jobId: job.id, piece: mv.captured, dir: [(tx - fx) / len, (tz - fz) / len] };
      }
    }
  }
  const animFrom = (sq: string) => (!settings.reducedMotion && p.lastMove && p.lastMove[1] === sq && lastDrop.current !== sq ? p.lastMove[0] : null);
  const click = (sq: string) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    p.onSquare(sq);
  };
  const down = (sq: string) => (e: ThreeEvent<PointerEvent>) => {
    if (!p.canDrag(sq)) return;
    e.stopPropagation();
    const [x, z] = pos(sq);
    setDrag({ from: sq, x, z, moved: false });
  };
  const dragMove = (e: ThreeEvent<PointerEvent>) => {
    if (!drag) return;
    const [ox, oz] = pos(drag.from);
    const moved = drag.moved || Math.hypot(e.point.x - ox, e.point.z - oz) > 0.35;
    if (moved && !drag.moved) p.onDragStart(drag.from);
    setDrag({ ...drag, x: e.point.x, z: e.point.z, moved });
  };
  useEffect(() => {
    if (!drag) return;
    const clear = () => setTimeout(() => setDrag(null), 0);
    window.addEventListener("pointerup", clear, { once: true });
    return () => window.removeEventListener("pointerup", clear);
  }, [drag?.from]);
  const dragEnd = (e: ThreeEvent<PointerEvent>) => {
    const d = drag;
    setDrag(null);
    if (!d?.moved) return;
    const f = Math.round(e.point.x + 3.5);
    const r = Math.round(3.5 - e.point.z);
    if (f < 0 || f > 7 || r < 0 || r > 7) return;
    const to = `${FILES[f]}${r + 1}`;
    if (to !== d.from) {
      lastDrop.current = to;
      p.onDrop(d.from, to);
    }
  };
  return (
    <div className="relative aspect-square w-full overflow-hidden rounded-xl ring-1 ring-white/10" data-testid="board-3d">
      <Canvas shadows dpr={[1, 2]} camera={{ position: camPos, fov: 48 }} gl={{ toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.15, preserveDrawingBuffer: true }} onCreated={(s) => { (window as any).__gg = s; }}>
        <Backdrop kind={settings.backdrop} reduced={settings.reducedMotion} orientation={p.orientation} />
        <DirectorTick director={director} />
        <Table heirloom={alder} />
        <Candles reduced={settings.reducedMotion} />
        <ambientLight intensity={0.5} />
        <hemisphereLight args={["#fff6e5", "#1b2233", 0.7]} />
        <spotLight position={[4, 13, 6]} angle={0.55} penumbra={0.7} intensity={320} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} color="#fff3dd" />
        <directionalLight position={[0, 7, p.orientation === "w" ? -11 : 11]} intensity={1.1} color="#cfe3ff" />
        <directionalLight position={[-8, 5, 6]} intensity={0.6} color="#ffe9c7" />
        <CameraRig target={camPos} look={cam.target} reduced={settings.reducedMotion} />
        <OrbitControls makeDefault enabled={!drag} enablePan={false} target={cam.target} minDistance={6} maxDistance={17} maxPolarAngle={Math.PI / 2.2} autoRotate={preset === "cinematic" && !settings.reducedMotion} autoRotateSpeed={0.4} />
        <mesh position={[0, -0.2, 0]} receiveShadow>
          <boxGeometry args={[9.5, 0.4, 9.5]} />
          <meshStandardMaterial color={alder ? "#59351f" : t.frame} metalness={alder ? 0.08 : 0.25} roughness={alder ? 0.38 : 0.55} />
        </mesh>
        <mesh position={[0, 0.002, 0]}>
          <boxGeometry args={[8.16, 0.01, 8.16]} />
          <meshStandardMaterial color={t.accent} emissive={t.accent} emissiveIntensity={0.25} />
        </mesh>
        {alder && (
          <group>
            {/* Fine brass pinstripe lives just beyond the square edges, never on a playable square. */}
            <mesh position={[0, 0.056, -4.105]}>
              <boxGeometry args={[8.28, 0.012, 0.022]} />
              <meshStandardMaterial color="#b68a4b" metalness={0.58} roughness={0.42} />
            </mesh>
            <mesh position={[0, 0.056, 4.105]}>
              <boxGeometry args={[8.28, 0.012, 0.022]} />
              <meshStandardMaterial color="#b68a4b" metalness={0.58} roughness={0.42} />
            </mesh>
            <mesh position={[-4.105, 0.056, 0]}>
              <boxGeometry args={[0.022, 0.012, 8.28]} />
              <meshStandardMaterial color="#b68a4b" metalness={0.58} roughness={0.42} />
            </mesh>
            <mesh position={[4.105, 0.056, 0]}>
              <boxGeometry args={[0.022, 0.012, 8.28]} />
              <meshStandardMaterial color="#b68a4b" metalness={0.58} roughness={0.42} />
            </mesh>
          </group>
        )}
        {settings.showCoords && <Coords orientation={p.orientation} />}
        {[...Array(64)].map((_, i) => {
          const f = i % 8, r = Math.floor(i / 8);
          const sq = `${FILES[f]}${r + 1}`;
          const light = (f + r) % 2 === 1;
          const [x, z] = pos(sq);
          const mark = p.marks[sq];
          const highlight = p.selected === sq ? t.accent : p.lastMove?.includes(sq) ? "#FACC15" : p.checkSquare === sq ? "#EF4444" : null;
          return (
            <group key={sq}>
              <mesh position={[x, 0, z]} receiveShadow onClick={click(sq)}>
                <boxGeometry args={[1, 0.1, 1]} />
                <meshStandardMaterial key={settings.theme === "royal_wood" ? "w" : "p"} color={light ? t.light : t.dark} map={settings.theme === "royal_wood" ? woodGrain() : null} roughness={0.5} metalness={0.05} emissive={highlight ?? "#000"} emissiveIntensity={highlight ? 0.45 : 0} />
              </mesh>
              {mark && (
                <mesh position={[x, 0.056, z]} rotation={[-Math.PI / 2, 0, 0]}>
                  <planeGeometry args={[0.96, 0.96]} />
                  <meshBasicMaterial color={mark.includes("52,211") ? "#34D399" : mark.includes("248,113") ? "#F87171" : mark.includes("56,189") ? "#38BDF8" : "#FBBF24"} transparent opacity={0.5} toneMapped={false} />
                </mesh>
              )}
              {p.targets.includes(sq) && (
                <mesh position={[x, 0.07, z]} rotation={[-Math.PI / 2, 0, 0]} onClick={click(sq)}>
                  <circleGeometry args={[0.16, 24]} />
                  <meshBasicMaterial color="#1f2937" transparent opacity={0.55} />
                </mesh>
              )}
            </group>
          );
        })}
        {pieces.map((pc) => (
          <Piece key={`${pc.color}${pc.type}${pc.square}`} piece={pc} selected={p.selected === pc.square} onClick={click(pc.square)} onDown={down(pc.square)} accent={t.accent} style={style} dragAt={drag?.moved && drag.from === pc.square ? [drag.x, drag.z] : null} animFrom={animFrom(pc.square)} director={director} />
        ))}
        {drag && (
          <mesh position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]} onPointerMove={dragMove} onPointerUp={dragEnd} onPointerLeave={() => !drag.moved && setDrag(null)}>
            <planeGeometry args={[30, 30]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        )}
        {p.threats.map((sq) => {
          const [x, z] = pos(sq);
          return (
            <mesh key={`th-${sq}`} position={[x, 0.065, z]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.36, 0.47, 32]} />
              <meshBasicMaterial color="#EF4444" toneMapped={false} />
            </mesh>
          );
        })}
        {p.arrows.map((a, i) => <ArrowMesh key={i} {...a} />)}
        {ghost.current && <Ghost key={ghost.current.jobId} {...ghost.current} style={style} accent={t.accent} director={director} />}
        {p.stage && <Opponent director={director} cue={p.stage.cue} thinking={p.stage.thinking} personaId={p.stage.personaId} reduced={settings.reducedMotion} orientation={p.orientation} hidden={preset === "black"} />}
        <PlayerHands director={director} orientation={p.orientation} />
      </Canvas>
    </div>
  );
}
