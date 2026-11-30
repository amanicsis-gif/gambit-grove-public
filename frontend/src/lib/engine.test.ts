import { Chess } from "chess.js";
import { describe, expect, it, vi } from "vitest";
import { evaluate, isMateScore, search } from "./engine";

const options = { depth: 1, timeMs: 2000 };

describe("chess engine", () => {
  it.each([
    ["7k/8/5KQ1/8/8/8/8/8 w - - 0 1", 1],
    ["8/8/8/8/8/5kq1/8/7K b - - 0 1", -1],
  ] as const)("finds mate in one and scores from White's perspective (%s)", (fen, sign) => {
    const result = search(fen, options);
    if (!result) throw new Error("Expected a mating move");
    const game = new Chess(fen);
    game.move(result);
    expect(game.isCheckmate()).toBe(true);
    expect(isMateScore(result.score)).toBe(true);
    expect(Math.sign(result.score)).toBe(sign);
  });

  it.each([
    "7k/5K2/6Q1/8/8/8/8/8 b - - 0 1",
    "7k/8/8/8/8/8/8/K1B5 w - - 0 1",
    "7k/8/8/8/8/8/8/K1R5 w - - 100 51",
  ])("returns no move for a drawn position (%s)", (fen) => {
    expect(search(fen, options)).toBeNull();
  });

  it("recognizes threefold repetition when supplied with game history", () => {
    const game = new Chess();
    for (const move of ["Nf3", "Nf6", "Ng1", "Ng8", "Nf3", "Nf6", "Ng1", "Ng8"]) {
      game.move(move);
    }
    expect(search(game, options)).toBeNull();
  });

  it("preserves a rook advantage in a pawnless endgame", () => {
    const position = evaluate(new Chess("7k/8/8/8/8/8/8/K1R5 w - - 0 1"));
    expect(position.endgame).toBe(true);
    expect(position.score).toBeGreaterThan(400);
  });

  it("returns a legal fallback immediately when no search time is available", () => {
    const game = new Chess();
    const result = search(game, { depth: 5, timeMs: 0 });
    expect(result?.depth).toBe(0);
    expect(game.moves()).toContain(result?.san);
    expect(game.history()).toEqual([]);
  });

  it("restores the position if time expires after a move has been made", () => {
    const game = new Chess();
    const fen = game.fen();
    const clock = vi.spyOn(performance, "now")
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0)
      .mockReturnValue(10);
    try {
      const result = search(game, { depth: 2, timeMs: 5 });
      expect(result?.depth).toBe(0);
      expect(game.fen()).toBe(fen);
      expect(game.history()).toEqual([]);
    } finally {
      clock.mockRestore();
    }
  });

  it("forbids castling through an attacked square but allows the other side", () => {
    // The black rook on f3 attacks f1, the square the king crosses when castling kingside.
    // Queenside is unaffected: d1 and c1 are not attacked.
    const fen = "4k3/8/8/8/8/5r2/8/R3K2R w KQ - 0 1";
    const moves = new Chess(fen).moves();
    expect(moves).not.toContain("O-O");
    expect(moves).toContain("O-O-O");
    expect(() => new Chess(fen).move("O-O")).toThrow();
  });
});
