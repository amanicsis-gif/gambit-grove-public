import { Chess, type Square } from "chess.js";

export const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];

export interface BoardPiece {
  square: Square;
  type: "p" | "n" | "b" | "r" | "q" | "k";
  color: "w" | "b";
}

export function piecesOf(fen: string): BoardPiece[] {
  try {
    const g = new Chess(fen);
    return g.board().flat().filter((x): x is NonNullable<typeof x> => !!x).map((p) => ({ square: p.square, type: p.type, color: p.color }));
  } catch {
    return [];
  }
}

export function squareAt(fileIdx: number, rankIdx: number): Square {
  return `${FILES[fileIdx]}${rankIdx + 1}` as Square;
}

export interface Arrow {
  from: string;
  to: string;
  color: string;
}

export interface BoardRenderProps {
  fen: string;
  orientation: "w" | "b";
  selected: string | null;
  targets: string[];
  lastMove: [string, string] | null;
  marks: Record<string, string>;
  arrows: Arrow[];
  checkSquare: string | null;
  onSquare: (sq: string) => void;
  /** drag & drop support */
  canDrag: (sq: string) => boolean;
  onDrop: (from: string, to: string) => void;
  onDragStart: (sq: string) => void;
  threats: string[];
  /** the opponent sitting across the table (3D only) */
  stage?: { cue: import("./gestures").CoachCue | null; thinking: boolean; personaId: string };
}

/** Squares of `color`'s pieces that the opponent currently attacks. */
export function threatenedSquares(fen: string, color: "w" | "b"): string[] {
  try {
    const g = new Chess(fen);
    const enemy = color === "w" ? "b" : "w";
    return g
      .board()
      .flat()
      .filter((p): p is NonNullable<typeof p> => !!p && p.color === color)
      .filter((p) => g.attackers(p.square, enemy).length > 0)
      .map((p) => p.square as string);
  } catch {
    return [];
  }
}

export const PIECE_NAMES: Record<string, string> = { p: "Pawn", n: "Knight", b: "Bishop", r: "Rook", q: "Queen", k: "King" };

export function kingInCheckSquare(fen: string): string | null {
  try {
    const g = new Chess(fen);
    if (!g.inCheck()) return null;
    const k = g.board().flat().find((p) => p && p.type === "k" && p.color === g.turn());
    return k?.square ?? null;
  } catch {
    return null;
  }
}

export const MARK_COLORS = {
  best: "rgba(52,211,153,0.55)",
  good: "rgba(56,189,248,0.45)",
  inaccuracy: "rgba(251,191,36,0.55)",
  blunder: "rgba(248,113,113,0.6)",
  hint: "rgba(245,158,11,0.55)",
};

export type MoveClass = "best" | "good" | "inaccuracy" | "blunder";

export function classify(loss: number): MoveClass {
  if (loss <= 30) return "best";
  if (loss <= 90) return "good";
  if (loss <= 220) return "inaccuracy";
  return "blunder";
}
