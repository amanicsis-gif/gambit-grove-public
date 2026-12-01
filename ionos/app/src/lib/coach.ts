// Turns verified engine/chess.js facts into plain, beginner-friendly language for the tutor.
import { Chess, type Square } from "chess.js";
import { PIECE_NAMES, type Arrow } from "./chessUtil";
import { formatEval } from "./engine";

const COLOR = { w: "White", b: "Black" } as const;
const VAL: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

export interface MoveLike {
  from: string;
  to: string;
  promotion?: string;
}

/** "the Knight on b1 moves to c3 (Nc3)" style description. */
export function describeMove(fenBefore: string, m: MoveLike, opts: { withSan?: boolean } = { withSan: true }): string {
  try {
    const g = new Chess(fenBefore);
    const mv = g.move({ from: m.from, to: m.to, promotion: m.promotion ?? "q" });
    const piece = PIECE_NAMES[mv.piece];
    let text: string;
    if (mv.isKingsideCastle()) text = `${COLOR[mv.color]} castles kingside — the King hops two squares to ${mv.to} and the Rook jumps over to its side`;
    else if (mv.isQueensideCastle()) text = `${COLOR[mv.color]} castles queenside — the King moves two squares to ${mv.to} and the Rook jumps over to its side`;
    else {
      text = `the ${COLOR[mv.color]} ${piece} on ${mv.from} moves to ${mv.to}`;
      if (mv.captured) text += `, capturing the ${PIECE_NAMES[mv.captured]} there`;
      if (mv.promotion) text += ` and promotes to a ${PIECE_NAMES[mv.promotion]}`;
    }
    if (g.isCheckmate()) text += " — and that is checkmate";
    else if (g.inCheck()) text += ", giving check to the King";
    return opts.withSan ? `${text} (written ${mv.san})` : text;
  } catch {
    return `${m.from} to ${m.to}`;
  }
}

/** Enemy pieces the moved piece attacks after the move. */
function targetsOf(fenAfter: string, square: string): string[] {
  try {
    const g = new Chess(fenAfter);
    const me = g.get(square as Square);
    if (!me) return [];
    const enemy = me.color === "w" ? "b" : "w";
    const out: string[] = [];
    for (const row of g.board()) {
      for (const p of row) {
        if (!p || p.color !== enemy) continue;
        if (g.attackers(p.square, me.color).includes(square as Square)) out.push(`${PIECE_NAMES[p.type]} on ${p.square}`);
      }
    }
    return out;
  } catch {
    return [];
  }
}

/** Pieces of `color` that are attacked and not defended, or attacked by something cheaper. */
export function loosePieces(fen: string, color: "w" | "b"): string[] {
  try {
    const g = new Chess(fen);
    const enemy = color === "w" ? "b" : "w";
    const out: string[] = [];
    for (const row of g.board()) {
      for (const p of row) {
        if (!p || p.color !== color || p.type === "k") continue;
        const atk = g.attackers(p.square, enemy);
        if (!atk.length) continue;
        const def = g.attackers(p.square, color);
        const cheapest = Math.min(...atk.map((s) => VAL[g.get(s)?.type ?? "q"]));
        const by = atk.map((sq) => `${PIECE_NAMES[g.get(sq)?.type ?? "p"]} on ${sq}`).join(" and ");
        if (!def.length || cheapest < VAL[p.type]) out.push(`${PIECE_NAMES[p.type]} on ${p.square} (can be captured by the ${by}${def.length ? "" : ", and nothing defends it"})`);
      }
    }
    return out;
  } catch {
    return [];
  }
}

function afterFen(fen: string, m: MoveLike): string | null {
  try {
    const g = new Chess(fen);
    g.move({ from: m.from, to: m.to, promotion: m.promotion ?? "q" });
    return g.fen();
  } catch {
    return null;
  }
}

export interface Facts {
  text: string;
  marks: Record<string, string>;
  arrows: Arrow[];
}

/** Verified facts about a move (and the engine's preferred alternative) for the tutor. */
export function moveFacts(args: {
  fenBefore: string;
  played?: MoveLike;
  best?: MoveLike & { score?: number };
  scoreAfter?: number; // white POV
  line?: string[]; // likely continuation in SAN
  studentColor: "w" | "b";
}): Facts {
  const { fenBefore, played, best, scoreAfter, line, studentColor } = args;
  const lines: string[] = [];
  const marks: Record<string, string> = {};
  const arrows: Arrow[] = [];
  const g = new Chess(fenBefore);
  const mover = g.turn();
  lines.push(`Student plays ${COLOR[studentColor]}. It was ${COLOR[mover]}'s turn.`);
  if (played) {
    lines.push(`Move being discussed: ${describeMove(fenBefore, played)}.`);
    const fa = afterFen(fenBefore, played);
    if (fa) {
      const t = targetsOf(fa, played.to);
      if (t.length) lines.push(`After it, that piece attacks: ${t.join(", ")}.`);
      const loose = loosePieces(fa, mover);
      if (loose.length) lines.push(`After it, ${COLOR[mover]}'s loose/under-defended pieces: ${loose.join(", ")}.`);
      const threats = loosePieces(fa, mover === "w" ? "b" : "w");
      if (threats.length) lines.push(`${COLOR[mover === "w" ? "b" : "w"]} pieces now under real threat: ${threats.join(", ")}.`);
    }
    arrows.push({ from: played.from, to: played.to, color: "#38BDF8" });
  }
  if (best && (!played || best.from !== played.from || best.to !== played.to)) {
    lines.push(`Engine's preferred move: ${describeMove(fenBefore, best)}${best.score !== undefined ? ` (evaluation ${formatEval(best.score)} from White's view)` : ""}.`);
    const fb = afterFen(fenBefore, best);
    if (fb) {
      const t = targetsOf(fb, best.to);
      if (t.length) lines.push(`The preferred move's piece would attack: ${t.join(", ")}.`);
    }
    arrows.push({ from: best.from, to: best.to, color: "#34D399" });
    marks[best.to] = "rgba(52,211,153,0.45)";
  } else if (best && played) {
    lines.push("The engine agrees this was the best move.");
  }
  if (scoreAfter !== undefined) lines.push(`Evaluation after the move: ${formatEval(scoreAfter)} (positive = White better).`);
  if (line?.length) lines.push(`Likely continuation: ${line.join(" ")}.`);
  const myLoose = loosePieces(fenBefore, studentColor);
  if (myLoose.length) lines.push(`Before the move, the student's loose pieces were: ${myLoose.join(", ")}.`);
  return { text: lines.join("\n"), marks, arrows };
}

/** "your Knight from b1 to c3" */
export function yourMove(fenBefore: string, m: MoveLike): string {
  try {
    const p = new Chess(fenBefore).get(m.from as Square);
    return `your ${p ? PIECE_NAMES[p.type] : "piece"} from ${m.from} to ${m.to}`;
  } catch {
    return `${m.from} to ${m.to}`;
  }
}

/** Plain-language, conversational local feedback (no LLM) for an annotated move. */
export function friendlyFeedback(args: { cls: string; loss: number; fenBefore: string; played: MoveLike; best: MoveLike; reveal: boolean }): string {
  const { cls, loss, fenBefore, played, best, reveal } = args;
  const mine = yourMove(fenBefore, played);
  const fa = afterFen(fenBefore, played);
  const loose = fa ? loosePieces(fa, new Chess(fenBefore).turn()) : [];
  const pawns = (loss / 100).toFixed(1);
  const opener = cls === "blunder" ? "Careful — that one hurts." : "Not bad, but there was something better.";
  let s = `${opener} You moved ${mine}.`;
  if (loose.length) s += ` Now your ${loose[0]}.`;
  s += ` It costs roughly ${pawns} pawns of value.`;
  if (reveal) {
    s += ` A stronger idea was to move ${yourMove(fenBefore, best)} — I've drawn it as a green arrow.`;
  } else {
    s += " Want a hint about the stronger idea? Tap Hint, or rewind and try again.";
  }
  return s;
}

/** Parse tutor annotation tags like [[arrow e2 e4]] and [[square f7]]. */
export function parseTutorTags(text: string): { clean: string; arrows: Arrow[]; squares: string[] } {
  const arrows: Arrow[] = [];
  const squares: string[] = [];
  const clean = text.replace(/\[\[\s*(arrow|square)\s+([a-h][1-8])(?:\s+([a-h][1-8]))?\s*\]\]/gi, (_m, kind: string, a: string, b?: string) => {
    if (kind.toLowerCase() === "arrow" && b) arrows.push({ from: a.toLowerCase(), to: b.toLowerCase(), color: "#F59E0B" });
    else squares.push(a.toLowerCase());
    return "";
  });
  // hide partially streamed tags
  return { clean: clean.replace(/\[\[[^\]]*$/, "").trimEnd(), arrows, squares };
}

/** Plain-language threat analysis for the piece on `sq` (owned by the student). */
export function threatFacts(fen: string, sq: string): { text: string; arrows: Arrow[]; marks: Record<string, string>; summary: string } | null {
  try {
    const g = new Chess(fen);
    const piece = g.get(sq as Square);
    if (!piece) return null;
    const mine = piece.color;
    const enemy = mine === "w" ? "b" : "w";
    const name = PIECE_NAMES[piece.type];
    const atk = g.attackers(sq as Square, enemy);
    const def = g.attackers(sq as Square, mine);
    const nameAt = (s: string) => `${PIECE_NAMES[g.get(s as Square)?.type ?? "p"]} on ${s}`;
    // generate this piece's moves from the student's point of view
    const parts = fen.split(" ");
    parts[1] = mine;
    parts[3] = "-";
    const gm = new Chess(parts.join(" "), { skipValidation: true });
    const moves = gm.moves({ square: sq as Square, verbose: true });
    const escapes = moves.filter((m) => !m.captured).filter((m) => {
      const t = new Chess(parts.join(" "), { skipValidation: true });
      t.move({ from: m.from, to: m.to, promotion: "q" });
      return t.attackers(m.to as Square, enemy).length === 0;
    }).map((m) => m.to as string);
    const capturesAttacker: string[] = [];
    for (const a of atk) {
      for (const by of g.attackers(a, mine)) capturesAttacker.push(`${nameAt(by)} can capture the ${nameAt(a)}`);
    }
    const cheapest = atk.length ? Math.min(...atk.map((s) => VAL[g.get(s)?.type ?? "q"])) : 99;
    const danger = !def.length ? "nothing defends it, so it can simply be taken" : cheapest < VAL[piece.type] ? `it is defended, but the attacker is worth less than your ${name}, so trading would still lose material` : "it is defended, so taking it would cost your opponent a piece back";
    const lines = [
      `Student's ${name} on ${sq} is attacked by: ${atk.map(nameAt).join(", ") || "nothing"}.`,
      `Defended by: ${def.map(nameAt).join(", ") || "nothing"}.`,
      `Assessment: ${danger}.`,
      escapes.length ? `Safe squares the ${name} could move to: ${escapes.join(", ")}.` : `The ${name} has no completely safe square to move to.`,
      capturesAttacker.length ? `Counter-attack options: ${capturesAttacker.join("; ")}.` : "No piece can capture the attacker right now.",
      `It is currently ${g.turn() === mine ? "the student's" : "the opponent's"} turn.`,
    ];
    const summary = `Your ${name} on ${sq} is under attack by the ${atk.map(nameAt).join(" and ")} — ${danger}. ${escapes.length ? `You could move it to a safe square like ${escapes.slice(0, 3).join(", ")}` : "It has no fully safe square"}${capturesAttacker.length ? `, or strike back: ${capturesAttacker[0]}` : def.length ? "" : ", or add a defender"}.`;
    const arrows: Arrow[] = atk.map((a) => ({ from: a, to: sq, color: "#EF4444" }));
    const marks: Record<string, string> = Object.fromEntries(escapes.slice(0, 6).map((e) => [e, "rgba(52,211,153,0.5)"]));
    return { text: lines.join("\n"), arrows, marks, summary };
  } catch {
    return null;
  }
}
