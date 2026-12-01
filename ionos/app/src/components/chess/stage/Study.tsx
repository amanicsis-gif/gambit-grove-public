import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, repeat = false) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function woodTexture() {
  return canvasTex(
    256,
    256,
    (g) => {
      const r = rng(11);
      g.fillStyle = "#2a1a0f";
      g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 4; i++) {
        g.fillStyle = i % 2 ? "#2e1c10" : "#27180d";
        g.fillRect(i * 64, 0, 64, 256);
        g.fillStyle = "rgba(0,0,0,0.5)";
        g.fillRect(i * 64, 0, 2, 256);
        for (let k = 0; k < 14; k++) {
          g.strokeStyle = `rgba(${90 + r() * 40},${55 + r() * 25},${30},${0.1 + r() * 0.12})`;
          g.lineWidth = 1 + r() * 1.5;
          g.beginPath();
          const x = i * 64 + 4 + r() * 56;
          g.moveTo(x, 0);
          g.bezierCurveTo(x + (r() - 0.5) * 8, 80, x + (r() - 0.5) * 8, 170, x + (r() - 0.5) * 6, 256);
          g.stroke();
        }
      }
    },
    true,
  );
}

function paperTexture() {
  return canvasTex(
    128,
    128,
    (g) => {
      g.fillStyle = "#4a2128";
      g.fillRect(0, 0, 128, 128);
      g.fillStyle = "#552731";
      g.fillRect(0, 0, 64, 128);
      g.fillStyle = "rgba(224,170,69,0.55)";
      g.fillRect(63, 0, 2, 128);
      for (let y = 0; y < 128; y += 32) {
        g.beginPath();
        g.moveTo(32, y + 8);
        g.lineTo(40, y + 16);
        g.lineTo(32, y + 24);
        g.lineTo(24, y + 16);
        g.closePath();
        g.fillStyle = "rgba(224,170,69,0.35)";
        g.fill();
        g.beginPath();
        g.moveTo(96, y + 24);
        g.lineTo(104, y + 32);
        g.lineTo(96, y + 40);
        g.lineTo(88, y + 32);
        g.closePath();
        g.fill();
      }
    },
    true,
  );
}

function rugTexture() {
  return canvasTex(512, 400, (g) => {
    g.fillStyle = "#5d1b22";
    g.fillRect(0, 0, 512, 400);
    g.strokeStyle = "#d9a441";
    g.lineWidth = 8;
    g.strokeRect(14, 14, 484, 372);
    g.lineWidth = 3;
    g.strokeRect(34, 34, 444, 332);
    g.fillStyle = "#3c1117";
    g.fillRect(48, 48, 416, 304);
    g.strokeStyle = "rgba(217,164,65,0.55)";
    g.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      g.moveTo(256, 70 + i * 4);
      g.lineTo(256 + 150 - i * 20, 200);
      g.lineTo(256, 330 - i * 4);
      g.lineTo(256 - 150 + i * 20, 200);
      g.closePath();
      g.stroke();
    }
  });
}

function tapestryTexture() {
  return canvasTex(512, 768, (g) => {
    const grad = g.createLinearGradient(0, 0, 0, 768);
    grad.addColorStop(0, "#14243a");
    grad.addColorStop(1, "#0b1422");
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 768);
    g.strokeStyle = "#e0aa45";
    g.lineWidth = 10;
    g.strokeRect(16, 16, 480, 736);
    g.lineWidth = 3;
    g.strokeRect(36, 36, 440, 696);
    g.fillStyle = "#e0aa45";
    g.textAlign = "center";
    g.font = "700 62px Georgia, 'Times New Roman', serif";
    g.fillText("GAMBIT", 256, 440);
    g.fillText("GROVE", 256, 512);
    g.font = "600 24px Georgia, serif";
    g.fillStyle = "#f0d9a0";
    g.fillText("C H E S S   A C A D E M Y", 256, 566);
    // a simple crest above the lettering
    g.strokeStyle = "#e0aa45";
    g.lineWidth = 5;
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.moveTo(256, 120 + i * 18);
      g.lineTo(256 + 120 - i * 30, 250);
      g.lineTo(256, 380 - i * 18);
      g.lineTo(256 - 120 + i * 30, 250);
      g.closePath();
      g.stroke();
    }
    g.fillStyle = "#e0aa45";
    g.beginPath();
    g.arc(256, 250, 22, 0, Math.PI * 2);
    g.fill();
  });
}

function Plane({ w, h, pos, rot, mat }: { w: number; h: number; pos: [number, number, number]; rot: [number, number, number]; mat: THREE.Material }) {
  return (
    <mesh position={pos} rotation={rot} material={mat}>
      <planeGeometry args={[w, h]} />
    </mesh>
  );
}

const FLOOR_Y = -8;
const W = 36;
const H = 28;
const WAIST = 2;
const LOW_H = WAIST - FLOOR_Y;
const UP_H = FLOOR_Y + H - WAIST;

/** Walls, floor, rug, windows, shelves, hanging tapestry. Everything is built facing the opponent's side. */
export function StudyRoom({ orientation, reduced }: { orientation: "w" | "b"; reduced: boolean }) {
  const mats = useMemo(() => {
    const wood = woodTexture();
    const paper = paperTexture();
    const rep = (t: THREE.CanvasTexture, x: number, y: number) => {
      const c = t.clone();
      c.needsUpdate = true;
      c.repeat.set(x, y);
      return c;
    };
    return {
      floor: new THREE.MeshStandardMaterial({ map: rep(wood, 8, 8), roughness: 0.6, color: "#c9b9a8" }),
      wainscot: new THREE.MeshStandardMaterial({ map: rep(wood, W / 5, 2), roughness: 0.6 }),
      paper: new THREE.MeshStandardMaterial({ map: rep(paper, W / 6, UP_H / 6), roughness: 0.85 }),
      ceiling: new THREE.MeshStandardMaterial({ color: "#1a100b", roughness: 0.9 }),
      rug: new THREE.MeshStandardMaterial({ map: rugTexture(), roughness: 0.95 }),
      tapestry: new THREE.MeshStandardMaterial({ map: tapestryTexture(), roughness: 0.9 }),
      trim: new THREE.MeshStandardMaterial({ color: "#d9a441", metalness: 0.7, roughness: 0.3 }),
      darkWood: new THREE.MeshStandardMaterial({ color: "#22130a", roughness: 0.5 }),
      glass: new THREE.MeshBasicMaterial({ color: "#8fb0ff", toneMapped: false }),
    };
  }, []);

  const books = useMemo(() => {
    const r = rng(5);
    const palette = ["#6b1e24", "#1f3b5c", "#244d3a", "#7a5a1e", "#3a2a4e", "#5a2e1a", "#8a7a5a", "#2a3a4a"];
    const items: { x: number; y: number; w: number; h: number; c: string }[] = [];
    for (let shelf = 0; shelf < 5; shelf++) {
      let x = -2.6;
      while (x < 2.5) {
        const w = 0.18 + r() * 0.3;
        const h = 1.5 + r() * 0.8;
        if (r() > 0.1) items.push({ x: x + w / 2, y: -0.2 + shelf * 2.5 + h / 2, w, h, c: palette[Math.floor(r() * palette.length)] });
        x += w + 0.02;
      }
    }
    return items;
  }, []);
  const lowY = FLOOR_Y + LOW_H / 2;
  const upY = WAIST + UP_H / 2;

  const walls: { pos: [number, number]; rot: number; name: string }[] = [
    { pos: [0, -W / 2], rot: 0, name: "back" },
    { pos: [0, W / 2], rot: Math.PI, name: "front" },
    { pos: [-W / 2, 0], rot: Math.PI / 2, name: "left" },
    { pos: [W / 2, 0], rot: -Math.PI / 2, name: "right" },
  ];

  return (
    <group rotation={[0, orientation === "w" ? 0 : Math.PI, 0]}>
      <Plane w={W} h={W} pos={[0, FLOOR_Y, 0]} rot={[-Math.PI / 2, 0, 0]} mat={mats.floor} />
      <Plane w={W} h={W} pos={[0, FLOOR_Y + H, 0]} rot={[Math.PI / 2, 0, 0]} mat={mats.ceiling} />
      <mesh position={[0, FLOOR_Y + 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.rug}>
        <planeGeometry args={[30, 23]} />
      </mesh>
      {walls.map((w) => (
        <group key={w.name} position={[w.pos[0], 0, w.pos[1]]} rotation={[0, w.rot, 0]}>
          <Plane w={W} h={LOW_H} pos={[0, lowY, 0]} rot={[0, 0, 0]} mat={mats.wainscot} />
          <Plane w={W} h={UP_H} pos={[0, upY, 0.01]} rot={[0, 0, 0]} mat={mats.paper} />
          <mesh position={[0, WAIST, 0.08]} material={mats.trim}>
            <boxGeometry args={[W, 0.22, 0.16]} />
          </mesh>
          <mesh position={[0, FLOOR_Y + 0.5, 0.08]} material={mats.darkWood}>
            <boxGeometry args={[W, 1, 0.16]} />
          </mesh>
        </group>
      ))}

      {/* back wall: tapestry, shelves, windows */}
      <group position={[0, 0, -W / 2 + 0.1]}>
        <mesh position={[0, 8, 0]} material={mats.tapestry}>
          <planeGeometry args={[7, 10.5]} />
        </mesh>
        <mesh position={[0, 13.5, 0.15]} material={mats.trim} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.1, 0.1, 7.6, 10]} />
        </mesh>
        {[-1, 1].map((sx) => (
          <group key={sx}>
            <group position={[sx * 7.6, 0, 0.45]}>
              <mesh position={[0, 5.4, -0.05]} material={mats.darkWood}>
                <boxGeometry args={[6.1, 13.4, 0.9]} />
              </mesh>
              <group position={[0, 0, 0.35]}>
                <Books books={books} flip={sx === 1} />
              </group>
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <mesh key={i} position={[0, -0.3 + i * 2.5, 0.2]} material={mats.trim}>
                  <boxGeometry args={[6.1, 0.1, 1]} />
                </mesh>
              ))}
            </group>
            <group position={[sx * 12.6, 6.5, 0.05]}>
              <mesh material={mats.glass}>
                <planeGeometry args={[3.6, 8]} />
              </mesh>
              <mesh position={[0, 4, 0]} material={mats.glass}>
                <circleGeometry args={[1.8, 28, 0, Math.PI]} />
              </mesh>
              <mesh position={[0, 0.5, 0.05]} material={mats.darkWood}>
                <boxGeometry args={[0.12, 9, 0.1]} />
              </mesh>
              {[-2, 0, 2].map((y) => (
                <mesh key={y} position={[0, y, 0.05]} material={mats.darkWood}>
                  <boxGeometry args={[3.7, 0.12, 0.1]} />
                </mesh>
              ))}
            </group>
          </group>
        ))}
      </group>
      <Sconces reduced={reduced} wall={-W / 2} />
    </group>
  );
}

function Books({ books, flip }: { books: { x: number; y: number; w: number; h: number; c: string }[]; flip: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const d = new THREE.Object3D();
    const col = new THREE.Color();
    books.forEach((b, i) => {
      d.position.set(flip ? -b.x : b.x, b.y, 0);
      d.scale.set(b.w, b.h, 0.9);
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
      m.setColorAt(i, col.set(b.c));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [books, flip]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, books.length]} frustumCulled={false}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial roughness={0.7} />
    </instancedMesh>
  );
}

function Sconces({ wall, reduced }: { wall: number; reduced: boolean }) {
  const lights = useRef<(THREE.PointLight | null)[]>([null, null]);
  useFrame((s) => {
    if (reduced) return;
    lights.current.forEach((l, i) => {
      if (l) l.intensity = 38 + 5 * Math.sin(s.clock.elapsedTime * 5 + i * 2) + 3 * Math.sin(s.clock.elapsedTime * 11 + i);
    });
  });
  return (
    <>
      {[-1, 1].map((sx, i) => (
        <group key={sx} position={[sx * 4.05, 7.4, wall + 0.7]}>
          <mesh>
            <cylinderGeometry args={[0.08, 0.08, 0.6, 8]} />
            <meshStandardMaterial color="#d9a441" metalness={0.8} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.5, 0]}>
            <sphereGeometry args={[0.16, 12, 10]} />
            <meshBasicMaterial color="#ffc46b" toneMapped={false} />
          </mesh>
          <pointLight ref={(o) => { lights.current[i] = o; }} position={[0, 0.5, 0.8]} color="#ffb766" intensity={38} distance={26} decay={2} />
        </group>
      ))}
    </>
  );
}

/** The wooden table the board sits on, with a leather mat. */
export function Table({ heirloom = false }: { heirloom?: boolean }) {
  const mats = useMemo(
    () => ({
      top: new THREE.MeshStandardMaterial({ color: heirloom ? "#58351f" : "#46291a", roughness: heirloom ? 0.36 : 0.42, metalness: 0.08 }),
      edge: new THREE.MeshStandardMaterial({ color: heirloom ? "#352014" : "#2e1a10", roughness: 0.5 }),
      mat: new THREE.MeshStandardMaterial({ color: "#231512", roughness: 0.85 }),
      brass: new THREE.MeshStandardMaterial({ color: heirloom ? "#bd9558" : "#d9a441", metalness: 0.7, roughness: heirloom ? 0.38 : 0.3 }),
    }),
    [heirloom],
  );
  const legs: [number, number][] = [[-8.6, -5.8], [8.6, -5.8], [-8.6, 5.8], [8.6, 5.8]];
  return (
    <group>
      <mesh position={[0, -0.7, 0]} material={mats.top} receiveShadow castShadow>
        <boxGeometry args={[20, 0.5, 14]} />
      </mesh>
      <mesh position={[0, -1.1, 0]} material={mats.edge} castShadow>
        <boxGeometry args={[19.2, 0.35, 13.2]} />
      </mesh>
      <mesh position={[0, -0.427, 0]} material={mats.mat} receiveShadow>
        <boxGeometry args={[12, 0.05, 12]} />
      </mesh>
      <mesh position={[0, -0.4, 0]} material={mats.brass}>
        <boxGeometry args={[12.12, 0.01, 12.12]} />
      </mesh>
      {legs.map(([x, z]) => (
        <group key={`${x}${z}`} position={[x, 0, z]}>
          <mesh position={[0, -4.7, 0]} material={mats.edge} castShadow>
            <cylinderGeometry args={[0.5, 0.7, 6.6, 14]} />
          </mesh>
          <mesh position={[0, -1.6, 0]} material={mats.brass}>
            <cylinderGeometry args={[0.75, 0.75, 0.2, 16]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Two candles that flicker on the table's edge. */
export function Candles({ reduced }: { reduced: boolean }) {
  const lights = useRef<(THREE.PointLight | null)[]>([null, null]);
  const flames = useRef<(THREE.Mesh | null)[]>([null, null]);
  useFrame((s) => {
    const t = reduced ? 0 : s.clock.elapsedTime;
    for (let i = 0; i < 2; i++) {
      const f = 1 + 0.12 * Math.sin(t * 9 + i * 1.7) + 0.08 * Math.sin(t * 17 + i);
      const l = lights.current[i];
      if (l) l.intensity = 12 * f;
      const m = flames.current[i];
      if (m) m.scale.set(0.13 * (2 - f), 0.3 * f, 0.13 * (2 - f));
    }
  });
  return (
    <>
      {[-1, 1].map((sx, i) => (
        <group key={sx} position={[sx * 7.6, -0.45, -1.8]}>
          <mesh position={[0, 0.1, 0]}>
            <cylinderGeometry args={[0.55, 0.65, 0.2, 18]} />
            <meshStandardMaterial color="#d9a441" metalness={0.8} roughness={0.28} />
          </mesh>
          <mesh position={[0, 0.9, 0]}>
            <cylinderGeometry args={[0.1, 0.16, 1.4, 10]} />
            <meshStandardMaterial color="#d9a441" metalness={0.8} roughness={0.28} />
          </mesh>
          <mesh position={[0, 2.0, 0]} castShadow>
            <cylinderGeometry args={[0.24, 0.24, 1.3, 14]} />
            <meshStandardMaterial color="#f1e4c3" roughness={0.7} />
          </mesh>
          <mesh ref={(o) => { flames.current[i] = o; }} position={[0, 2.9, 0]}>
            <sphereGeometry args={[1, 12, 10]} />
            <meshBasicMaterial color="#ffc46b" toneMapped={false} />
          </mesh>
          <pointLight ref={(o) => { lights.current[i] = o; }} position={[0, 3.1, 0]} color="#ffb35c" intensity={12} distance={22} decay={2} />
        </group>
      ))}
    </>
  );
}
