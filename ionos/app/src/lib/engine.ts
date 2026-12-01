// Pure chess engine: material + piece-square tables + endgame "mop-up" knowledge,
// negamax alpha-beta with quiescence and iterative deepening on top of chess.js.
import { Chess, type Move, type PieceSymbol } from "chess.js";

const VAL: Record<PieceSymbol, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
const MATE = 100000;

// Tables from white's view, index 0 = a8.
const PST: Record<string, number[]> = {
  p: [0,0,0,0,0,0,0,0,50,50,50,50,50,50,50,50,10,10,20,30,30,20,10,10,5,5,10,25,25,10,5,5,0,0,0,20,20,0,0,0,5,-5,-10,0,0,-10,-5,5,5,10,10,-20,-20,10,10,5,0,0,0,0,0,0,0,0],
  n: [-50,-40,-30,-30,-30,-30,-40,-50,-40,-20,0,0,0,0,-20,-40,-30,0,10,15,15,10,0,-30,-30,5,15,20,20,15,5,-30,-30,0,15,20,20,15,0,-30,-30,5,10,15,15,10,5,-30,-40,-20,0,5,5,0,-20,-40,-50,-40,-30,-30,-30,-30,-40,-50],
  b: [-20,-10,-10,-10,-10,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,5,10,10,5,0,-10,-10,5,5,10,10,5,5,-10,-10,0,10,10,10,10,0,-10,-10,10,10,10,10,10,10,-10,-10,5,0,0,0,0,5,-10,-20,-10,-10,-10,-10,-10,-10,-20],
  r: [0,0,0,0,0,0,0,0,5,10,10,10,10,10,10,5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,0,0,0,5,5,0,0,0],
  q: [-20,-10,-10,-5,-5,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,5,5,5,5,0,-10,-5,0,5,5,5,5,0,-5,0,0,5,5,5,5,0,-5,-10,5,5,5,5,5,0,-10,-10,0,5,0,0,0,0,-10,-20,-10,-10,-5,-5,-10,-10,-20],
  k: [-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-20,-30,-30,-40,-40,-30,-30,-20,-10,-20,-20,-20,-20,-20,-20,-10,20,20,0,0,0,0,20,20,20,30,10,0,0,10,30,20],
  ke: [-50,-40,-30,-20,-20,-30,-40,-50,-30,-20,-10,0,0,-10,-20,-30,-30,-10,20,30,30,20,-10,-30,-30,-10,30,40,40,30,-10,-30,-30,-10,30,40,40,30,-10,-30,-30,-10,20,30,30,20,-10,-30,-30,-30,0,0,0,0,-30,-30,-50,-30,-30,-30,-30,-30,-30,-50],
};

export interface PositionInfo {
  score: number; // centipawns, white POV
  material: { w: number; b: number };
  endgame: boolean;
}

export function evaluate(game: Chess): PositionInfo {
  const board = game.board();
  let mat = { w: 0, b: 0 };
  let nonPawn = 0;
  let pst = 0;
  let wk = [0, 0];
  let bk = [0, 0];
  let pawnsW = 0, pawnsB = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      mat[p.color] += VAL[p.type];
      if (p.type !== "p" && p.type !== "k") nonPawn += VAL[p.type];
      if (p.type === "p") { if (p.color === "w") pawnsW++; else pawnsB++; }
      if (p.type === "k") { if (p.color === "w") wk = [r, c]; else bk = [r, c]; }
    }
  }
  const endgame = nonPawn <= 2600;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      const table = p.type === "k" && endgame ? PST.ke : PST[p.type];
      const idx = p.color === "w" ? r * 8 + c : (7 - r) * 8 + c;
      let v = table[idx];
      // passed-pawn-ish push bonus in endgames
      if (p.type === "p" && endgame) v += (p.color === "w" ? 7 - r : r) * 6;
      pst += p.color === "w" ? v : -v;
    }
  }
  let score = mat.w - mat.b + pst;
  // Mop-up: when one side is clearly winning in an endgame, drive the losing king to the edge
  const diff = mat.w - mat.b;
  const winnerColor = diff > 0 ? "w" : "b";
  const loserColor = diff > 0 ? "b" : "w";
  if (mat[loserColor] === 0 && (pawnsW + pawnsB) === 0 &&
      board.some((rank) => rank.some((p) =>
        p?.color === winnerColor && (p.type === "r" || p.type === "q")))) {
    const loser = diff > 0 ? bk : wk;
    const winner = diff > 0 ? wk : bk;
    const centerDist = Math.max(3 - loser[0], loser[0] - 4) + Math.max(3 - loser[1], loser[1] - 4);
    const kingDist = Math.abs(loser[0] - winner[0]) + Math.abs(loser[1] - winner[1]);
    const mop = centerDist * 12 + (14 - kingDist) * 5;
    score += diff > 0 ? mop : -mop;
  }
  // Actual insufficient-material draws are handled by chess.js in the search.
  // Do not suppress a winning rook/queen endgame merely because pawns are gone.
  return { score, material: mat, endgame };
}

function sideScore(game: Chess): number {
  const s = evaluate(game).score;
  return game.turn() === "w" ? s : -s;
}

function order(moves: Move[]): Move[] {
  return moves
    .map((m) => ({ m, k: (m.captured ? 10 * VAL[m.captured] - VAL[m.piece] + 1000 : 0) + (m.promotion ? 800 : 0) + (m.san.includes("+") ? 50 : 0) }))
    .sort((a, b) => b.k - a.k)
    .map((x) => x.m);
}

class Timeout extends Error {}

export interface SearchResult {
  from: string;
  to: string;
  promotion?: string;
  san: string;
  score: number; // white POV
  depth: number;
}

export function search(position: string | Chess, opts: { depth: number; timeMs: number; noise?: number; randomChance?: number }): SearchResult | null {
  const deadline = performance.now() + opts.timeMs;
  const game = typeof position === "string" ? new Chess(position) : position;
  const drawn = () => game.isInsufficientMaterial() || game.isThreefoldRepetition() || game.isDrawByFiftyMoves();
  if (drawn()) return null;
  const rootMoves = order(game.moves({ verbose: true }));
  if (rootMoves.length === 0) return null;

  const checkDeadline = () => {
    if (performance.now() >= deadline) throw new Timeout();
  };

  const quiesce = (alpha: number, beta: number, qd: number, ply: number): number => {
    checkDeadline();
    const moves = game.moves({ verbose: true });
    if (!moves.length) return game.inCheck() ? -MATE + ply : 0;
    if (drawn()) return 0;

    // Never stand pat while in check: all legal evasions must be considered.
    const inCheck = game.inCheck();
    if (!inCheck) {
      const stand = sideScore(game);
      if (stand >= beta) return beta;
      if (stand > alpha) alpha = stand;
      if (qd >= 4) return alpha;
    } else if (qd >= 8) {
      // Safety bound for unusually long checking sequences.
      return sideScore(game);
    }
    const candidates = inCheck ? order(moves) : order(moves.filter((m) => m.captured || m.promotion));
    for (const m of candidates) {
      game.move({ from: m.from, to: m.to, promotion: m.promotion });
      let score: number;
      try {
        score = -quiesce(-beta, -alpha, qd + 1, ply + 1);
      } finally {
        game.undo();
      }
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }
    return alpha;
  };

  const negamax = (depth: number, alpha: number, beta: number, ply: number): number => {
    if (depth <= 0) return quiesce(alpha, beta, 0, ply);
    checkDeadline();
    const moves = game.moves({ verbose: true });
    if (moves.length === 0) return game.inCheck() ? -MATE + ply : 0;
    if (drawn()) return 0;
    for (const m of order(moves)) {
      game.move({ from: m.from, to: m.to, promotion: m.promotion });
      let score: number;
      try {
        score = -negamax(depth - 1, -beta, -alpha, ply + 1);
      } finally {
        game.undo();
      }
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }
    return alpha;
  };

  let best: { m: Move; s: number } | null = null;
  let completedDepth = 0;
  let rootScores: { m: Move; s: number }[] = [];
  for (let d = 1; d <= opts.depth; d++) {
    try {
      const scored: { m: Move; s: number }[] = [];
      let alpha = -MATE - 1;
      // put previous best first
      const ordered = best ? [best.m, ...rootMoves.filter((x) => x.san !== best!.m.san)] : rootMoves;
      for (const m of ordered) {
        checkDeadline();
        game.move({ from: m.from, to: m.to, promotion: m.promotion });
        // full window at shallow depth (for noise), narrow otherwise
        let s: number;
        try {
          s = d <= 2 ? -negamax(d - 1, -MATE - 1, MATE + 1, 1) : -negamax(d - 1, -MATE - 1, -alpha, 1);
        } finally {
          game.undo();
        }
        scored.push({ m, s });
        if (s > alpha) alpha = s;
      }
      checkDeadline();
      scored.sort((a, b) => b.s - a.s);
      best = scored[0];
      if (d <= 2) rootScores = scored;
      completedDepth = d;
      if (Math.abs(best.s) > MATE - 100) break;
    } catch (e) {
      if (!(e instanceof Timeout)) throw e;
      break;
    }
  }
  if (!best) best = { m: rootMoves[0], s: 0 };
  let pick = best;
  let pickDepth = completedDepth;
  if (opts.randomChance && Math.random() < opts.randomChance) {
    const move = rootMoves[Math.floor(Math.random() * rootMoves.length)];
    const evaluated = rootScores.find(({ m }) => m === move);
    pick = evaluated ?? { m: move, s: 0 };
    pickDepth = evaluated ? Math.min(completedDepth, 2) : 0;
  } else if (opts.noise && rootScores.length > 1) {
    const pool = rootScores.filter((x) => x.s >= rootScores[0].s - opts.noise!);
    pick = pool[Math.floor(Math.random() * pool.length)];
    pickDepth = Math.min(completedDepth, 2);
  }
  const sign = game.turn() === "w" ? 1 : -1;
  return { from: pick.m.from, to: pick.m.to, promotion: pick.m.promotion, san: pick.m.san, score: pick.s === 0 ? 0 : sign * pick.s, depth: pickDepth };
}

export const DIFFICULTY: Record<number, { label: string; depth: number; timeMs: number; noise?: number; randomChance?: number; elo: string }> = {
  1: { label: "Squire", depth: 1, timeMs: 400, noise: 180, randomChance: 0.25, elo: "~600" },
  2: { label: "Knight", depth: 2, timeMs: 800, noise: 70, elo: "~900" },
  3: { label: "Bishop", depth: 3, timeMs: 1500, elo: "~1200" },
  4: { label: "Rook", depth: 4, timeMs: 2500, elo: "~1450" },
  5: { label: "Grandmaster", depth: 5, timeMs: 4000, elo: "~1650" },
};

export function isMateScore(s: number) {
  return Math.abs(s) > MATE - 200;
}

export function formatEval(s: number): string {
  if (isMateScore(s)) return s > 0 ? "+M" : "-M";
  const v = s / 100;
  return (v > 0 ? "+" : "") + v.toFixed(1);
}
