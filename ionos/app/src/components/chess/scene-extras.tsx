import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { OrbitControls as ThreeOrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

/** Lets the player orbit and zoom the board with mouse, touch or trackpad. */
export function OrbitControls({
  enabled = true,
  enablePan = true,
  minDistance = 0,
  maxDistance = Infinity,
  maxPolarAngle = Math.PI,
  autoRotate = false,
  autoRotateSpeed = 2,
  target,
}: {
  makeDefault?: boolean;
  enabled?: boolean;
  enablePan?: boolean;
  minDistance?: number;
  maxDistance?: number;
  maxPolarAngle?: number;
  autoRotate?: boolean;
  autoRotateSpeed?: number;
  target?: [number, number, number];
}) {
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const controls = useMemo(() => new ThreeOrbitControls(camera, gl.domElement), [camera, gl]);
  useEffect(() => () => controls.dispose(), [controls]);
  controls.enabled = enabled;
  controls.enablePan = enablePan;
  controls.minDistance = minDistance;
  controls.maxDistance = maxDistance;
  controls.maxPolarAngle = maxPolarAngle;
  controls.autoRotate = autoRotate;
  controls.autoRotateSpeed = autoRotateSpeed;
  if (target) controls.target.set(target[0], target[1], target[2]);
  useFrame(() => controls.update(), -1);
  return null;
}

function seeded(n: number) {
  let s = n * 9301 + 49297;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

/** A distant field of stars. */
export function Stars({ radius = 100, depth = 50, count = 5000, factor = 4, speed = 1 }: { radius?: number; depth?: number; count?: number; fade?: boolean; factor?: number; speed?: number }) {
  const ref = useRef<THREE.Points>(null);
  const positions = useMemo(() => {
    const rnd = seeded(7);
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = radius + rnd() * depth;
      const theta = rnd() * Math.PI * 2;
      const phi = Math.acos(2 * rnd() - 1);
      arr[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      arr[i * 3 + 1] = r * Math.cos(phi);
      arr[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    return arr;
  }, [count, radius, depth]);
  useFrame((_, dt) => {
    if (ref.current && speed) ref.current.rotation.y += dt * 0.01 * speed;
  });
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial size={factor * 0.5} sizeAttenuation={false} color="#ffffff" transparent opacity={0.85} depthWrite={false} />
    </points>
  );
}

/** Slow drifting specks of light above the board. */
export function Sparkles({ count = 100, scale = [10, 10, 10], size = 2, speed = 0.3, color = "#ffffff" }: { count?: number; scale?: [number, number, number]; size?: number; speed?: number; color?: string }) {
  const ref = useRef<THREE.Points>(null);
  const positions = useMemo(() => {
    const rnd = seeded(count + 3);
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (rnd() - 0.5) * scale[0];
      arr[i * 3 + 1] = rnd() * scale[1];
      arr[i * 3 + 2] = (rnd() - 0.5) * scale[2];
    }
    return arr;
  }, [count, scale]);
  useFrame((state) => {
    if (!ref.current) return;
    ref.current.position.y = Math.sin(state.clock.elapsedTime * speed) * 0.3;
    ref.current.rotation.y += 0.0008 * speed;
  });
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial size={size * 2} sizeAttenuation={false} color={color} transparent opacity={0.7} depthWrite={false} />
    </points>
  );
}

/** A soft dark pool of shadow under the board. */
export function ContactShadows({ position = [0, 0, 0], opacity = 0.5, scale = 10 }: { position?: [number, number, number]; opacity?: number; scale?: number; blur?: number; far?: number }) {
  const texture = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    const grad = g.createRadialGradient(64, 64, 8, 64, 64, 64);
    grad.addColorStop(0, "rgba(0,0,0,1)");
    grad.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh position={position} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[scale, scale]} />
      <meshBasicMaterial map={texture} transparent opacity={opacity} depthWrite={false} />
    </mesh>
  );
}
