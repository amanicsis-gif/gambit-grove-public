import * as THREE from "three";
import { FILES, type BoardPiece } from "@/lib/chessUtil";
import { getPieceGeometry } from "../pieceGeometry";

export function sqXZ(sq: string): [number, number] {
  const f = FILES.indexOf(sq[0]);
  const r = Number(sq[1]) - 1;
  return [f - 3.5, 3.5 - r];
}

const heights = new Map<string, number>();
export function pieceHeight(type: string) {
  let h = heights.get(type);
  if (h === undefined) {
    const g = getPieceGeometry(type);
    g.body.computeBoundingBox();
    g.trim.computeBoundingBox();
    h = Math.max(g.body.boundingBox?.max.y ?? 1, g.trim.boundingBox?.max.y ?? 1);
    heights.set(type, h);
  }
  return h;
}

const ss = (x: number) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

const REST_Y = 0.05;
const LIFT_H = 0.95;

/** One piece being carried across the board by a hand: the opponent's, or the player's own. */
export interface Job {
  id: number;
  who: "opp" | "me";
  from: string;
  to: string;
  type: string;
  color: "w" | "b";
  captured: BoardPiece | null;
  speed: number;
  t: number;
  d: { reach: number; grab: number; lift: number; carry: number; place: number; release: number; end: number };
  /** where the piece is right now (its base) */
  piece: THREE.Vector3;
  /** where the fingertips should be */
  grip: THREE.Vector3;
  /** 0 = start from wherever the hand was, 1 = follow `grip` exactly */
  blend: number;
  /** 0 open hand, 1 holding the piece */
  pinch: number;
  /** 0..1 how far a captured piece has been knocked away */
  ghost: number;
  /** set once the piece has been put down */
  settled: boolean;
}

export class MoveDirector {
  queue: Job[] = [];
  current: Job | null = null;
  private nextId = 1;

  push(m: { who: "opp" | "me"; from: string; to: string; type: string; color: "w" | "b"; captured: BoardPiece | null; speed?: number }) {
    const speed = m.speed ?? 1;
    const [fx, fz] = sqXZ(m.from);
    const [tx, tz] = sqXZ(m.to);
    const dist = Math.hypot(tx - fx, tz - fz);
    const d = { reach: 0.7, grab: 0.3, lift: 0.3, carry: 0.6 + 0.1 * dist, place: 0.3, release: 0.25, end: 0 };
    d.end = d.reach + d.grab + d.lift + d.carry + d.place + d.release;
    const job: Job = {
      id: this.nextId++,
      ...m,
      speed,
      t: 0,
      d,
      piece: new THREE.Vector3(fx, REST_Y, fz),
      grip: new THREE.Vector3(fx, pieceHeight(m.type) + 1.7, fz),
      blend: 0,
      pinch: 0,
      ghost: 0,
      settled: false,
    };
    this.queue.push(job);
    return job;
  }

  /** drop everything and let the pieces simply sit where the position says */
  clear() {
    this.queue = [];
    this.current = null;
  }

  tick(dt: number) {
    if (!this.current) {
      this.current = this.queue.shift() ?? null;
    }
    const j = this.current;
    if (!j) return;
    j.t += dt * j.speed * (1 + this.queue.length * 1.5);
    this.evaluate(j);
    if (j.t >= j.d.end) {
      j.settled = true;
      this.current = null;
    }
  }

  private evaluate(j: Job) {
    const [fx, fz] = sqXZ(j.from);
    const [tx, tz] = sqXZ(j.to);
    const h = pieceHeight(j.type);
    const grabY = REST_Y + h * 0.82;
    const hoverY = h + 1.7;
    const { reach, grab, lift, carry, place, release } = j.d;
    let t = j.t;
    j.blend = 1;
    if (t < reach) {
      j.blend = ss(t / reach);
      j.grip.set(fx, hoverY, fz);
      j.pinch = 0;
      j.piece.set(fx, REST_Y, fz);
      j.ghost = 0;
      return;
    }
    t -= reach;
    if (t < grab) {
      const u = ss(t / grab);
      j.grip.set(fx, hoverY + (grabY - hoverY) * u, fz);
      j.pinch = ss((u - 0.45) / 0.55);
      j.piece.set(fx, REST_Y, fz);
      j.ghost = 0;
      return;
    }
    t -= grab;
    j.pinch = 1;
    if (t < lift) {
      const u = ss(t / lift);
      j.piece.set(fx, REST_Y + LIFT_H * u, fz);
      j.grip.set(fx, j.piece.y + h * 0.82, fz);
      j.ghost = 0;
      return;
    }
    t -= lift;
    if (t < carry) {
      const u = t / carry;
      const e = ss(u);
      j.piece.set(fx + (tx - fx) * e, REST_Y + LIFT_H + Math.sin(Math.PI * u) * 0.3, fz + (tz - fz) * e);
      j.grip.set(j.piece.x, j.piece.y + h * 0.82, j.piece.z);
      j.ghost = Math.min(1, Math.max(0, (u - 0.78) / 0.22));
      return;
    }
    t -= carry;
    j.ghost = 1;
    if (t < place) {
      const u = ss(t / place);
      j.piece.set(tx, REST_Y + LIFT_H * (1 - u), tz);
      j.grip.set(tx, j.piece.y + h * 0.82, tz);
      return;
    }
    t -= place;
    const u = ss(t / release);
    j.piece.set(tx, REST_Y, tz);
    j.pinch = 1 - u;
    j.grip.set(tx, grabY + u * 0.7, tz);
    void release;
  }

  /** Where should this piece be drawn while a hand is dealing with it? null = leave it to the board. */
  posFor(color: string, square: string): THREE.Vector3 | null {
    const c = this.current;
    if (c && c.color === color && c.to === square) return c.piece;
    for (const q of this.queue) if (q.color === color && q.to === square) return q.piece;
    return null;
  }

  /** how far a captured piece has been knocked off (0 = untouched, 1 = gone), or -1 when there is nothing to show */
  ghostState(jobId: number): number {
    if (this.current?.id === jobId) return this.current.ghost;
    if (this.queue.some((q) => q.id === jobId)) return 0;
    return -1;
  }
}

const key = (p: BoardPiece) => `${p.color}${p.type}${p.square}`;

/** Work out which single move turned `prev` into `next`; null when the position just jumped (new game, rewind…). */
export function detectMove(prev: BoardPiece[], next: BoardPiece[], lastMove: [string, string] | null) {
  if (!lastMove) return null;
  const [from, to] = lastMove;
  const pk = new Set(prev.map(key));
  const nk = new Set(next.map(key));
  const removed = prev.filter((p) => !nk.has(key(p)));
  const added = next.filter((p) => !pk.has(key(p)));
  if (removed.length < 1 || removed.length > 2 || added.length < 1 || added.length > 2) return null;
  const moved = removed.find((p) => p.square === from);
  const landed = added.find((p) => p.square === to);
  if (!moved || !landed || moved.color !== landed.color) return null;
  const captured = prev.find((p) => p.square === to && p.color !== moved.color) ?? null;
  return { from, to, type: moved.type, color: moved.color, captured };
}
