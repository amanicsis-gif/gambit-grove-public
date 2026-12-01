import { Chess } from "chess.js";
import { search, type SearchResult } from "./engine";

export type EngineRequest =
  | { id: number; type: "best"; fen: string; depth: number; timeMs: number; noise?: number; randomChance?: number }
  | { id: number; type: "line"; fen: string; plies: number };

const ctx = self as unknown as { postMessage: (m: unknown) => void; onmessage: ((e: MessageEvent<EngineRequest>) => void) | null };

ctx.onmessage = (e) => {
  const req = e.data;
  try {
    if (req.type === "best") {
      ctx.postMessage({ id: req.id, result: search(req.fen, req) });
      return;
    }

    const game = new Chess(req.fen);
    const line: SearchResult[] = [];
    for (let i = 0; i < req.plies; i++) {
      const result = search(game, { depth: 2, timeMs: 500 });
      if (!result) break;
      line.push(result);
      game.move({ from: result.from, to: result.to, promotion: result.promotion });
    }
    ctx.postMessage({ id: req.id, result: line });
  } catch (error) {
    ctx.postMessage({ id: req.id, error: error instanceof Error ? error.message : String(error) });
  }
};
