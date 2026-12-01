import { useCallback, useRef, useState } from "react";
import { speak } from "@/lib/audio";
import { parseTutorTags } from "@/lib/coach";
import type { Arrow } from "@/lib/chessUtil";
import { useSettings, type CoachMode } from "@/lib/settings";
import { Chess } from "chess.js";
import { DEFAULT_TUTOR, TUTORS } from "@/data/academy";

export interface TutorAction {
  label: string;
  testid: string;
  run: () => void;
}

export interface TutorMsg {
  id: string;
  role: "student" | "tutor" | "note";
  text: string;
  tone?: "best" | "good" | "inaccuracy" | "blunder" | "info" | "win" | "loss" | "draw";
  actions?: TutorAction[];
  arrows?: Arrow[];
  squares?: string[];
}

export interface Annotation {
  arrows: Arrow[];
  squares: string[];
}

type Intent = "review" | "hello" | "best" | "threat" | "eval" | "plan" | "opening" | "endgame" | "castle" | "thanks" | "facts";

function intentOf(q: string): Intent {
  const t = q.toLowerCase();
  if (/\b(review|recap|summary|summari[sz]e|how did i (do|play)|game over|did i (win|lose|lost)|didn.?t i win|who won|is (it|the game) over|the result)\b/.test(t)) return "review";
  if (/^(hi|hello|hey|good (morning|evening|afternoon))\b/.test(t.trim())) return "hello";
  if (/\b(thanks|thank you|cheers)\b/.test(t)) return "thanks";
  if (/\b(castle|castling)\b/.test(t)) return "castle";
  if (/\b(endgame|convert|conversion|winning technique|stalemate)\b/.test(t)) return "endgame";
  if (/\b(opening|develop|start of the game|first moves)\b/.test(t)) return "opening";
  if (/\b(best move|what (should|do) i (play|do)|should i play|suggest|recommend|next move|candidate|hint|which move)\b/.test(t)) return "best";
  if (/\b(threat|danger|attack|hanging|safe|capture me|in trouble|defend|protect)\b/.test(t)) return "threat";
  if (/\b(winning|losing|ahead|behind|better|worse|evaluation|who.?s (better|winning)|am i)\b/.test(t)) return "eval";
  if (/\b(plan|strategy|idea|what now|general)\b/.test(t)) return "plan";
  return "facts";
}

function phaseOf(fen: string): "opening" | "middlegame" | "endgame" {
  try {
    const g = new Chess(fen);
    let pieces = 0;
    let queens = 0;
    for (const row of g.board()) for (const p of row) if (p && p.type !== "k" && p.type !== "p") { pieces++; if (p.type === "q") queens++; }
    const moveNo = Number(fen.split(" ")[5] ?? 1);
    if (pieces <= 4 || (queens === 0 && pieces <= 6)) return "endgame";
    if (moveNo <= 8) return "opening";
    return "middlegame";
  } catch {
    return "middlegame";
  }
}

function cleanLine(l: string): string {
  return l
    .replace(/^Move being discussed: /, "The move: ")
    .replace(/Student's /g, "Your ")
    .replace(/the student's /gi, "your ")
    .replace(/\bthe student\b/gi, "you")
    .replace(/ \(evaluation [^)]*\)/g, "")
    .replace(/\(positive = White better\)/g, "")
    .trim();
}

const LINES_BY_MODE = { guided: 7, balanced: 5, independent: 3 } as const;

/** Answers the learner's question from the engine's verified facts about the position. */
function localReply(question: string, ctx: { fen: string; engineNote: string; over?: string }, personality: string, coachMode: CoachMode): string {
  const note = ctx.engineNote;
  const opener = (TUTORS[personality] ?? TUTORS[DEFAULT_TUTOR]).opener;
  const max = LINES_BY_MODE[coachMode] ?? 5;
  const facts = note
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("Student plays") && !l.startsWith("Current evaluation") && !l.startsWith("Move quality"))
    .map(cleanLine);
  const pick = (re: RegExp) => facts.filter((l) => re.test(l));
  const bullets = (ls: string[]) => ls.slice(0, max).map((l) => "• " + l).join("\n");
  const phase = phaseOf(ctx.fen);
  const intent = intentOf(question);

  if (ctx.over && (question === "" || ["review", "best", "threat", "eval", "facts"].includes(intent))) return ctx.over;
  switch (intent) {
    case "review":
      return "The game is still going, so the full review has to wait until it ends. For now, ask me: \"What should I play?\", \"Am I in danger?\" or \"Who is winning?\"";
    case "hello":
      return TUTORS[personality]?.greeting ?? TUTORS[DEFAULT_TUTOR].greeting;
    case "thanks":
      return `You're welcome! ${(TUTORS[personality] ?? TUTORS[DEFAULT_TUTOR]).signoff}`;
    case "best": {
      const ls = pick(/preferred move|best move|agrees this was the best|attack/i);
      return ls.length ? `${opener}\n${bullets(ls)}` : "Nothing stands out as clearly better than your current plan. Bring a piece into the game, keep your king safe, and check what your opponent threatens before each move.";
    }
    case "threat": {
      const ls = pick(/loose|threat|attack|capture/i);
      return ls.length ? `Here's what needs your attention:\n${bullets(ls)}` : "I don't see anything of yours hanging right now. Still, before each move ask: what does my opponent's last move attack?";
    }
    case "eval": {
      const m = note.match(/Current evaluation: ([^\s.][^\n]*?)\.? Winning for student: (yes|no)/);
      const winning = m?.[2] === "yes";
      const num = Number((m?.[1] ?? "").replace("\u2212", "-").replace("+", ""));
      if (winning) return "You're doing well — you have a real advantage. Trade pieces when you can, bring your king into play, push passed pawns, and always leave the enemy king a legal move until checkmate so you don't stalemate.";
      if (m && Number.isFinite(num) && Math.abs(num) < 0.5) return "It's roughly equal. Improve your worst-placed piece and watch for tactics.";
      return m ? "The game is balanced to slightly difficult for you. Stay solid: protect loose pieces and look for your opponent's mistakes." : "I can't measure it precisely yet — play a move and ask again.";
    }
    case "castle":
      return "Castling tucks your king behind a wall of pawns and brings a rook toward the centre. Do it early: clear the squares between king and rook, make sure you aren't in check, and don't pass through an attacked square.";
    case "opening":
      return `The opening in three ideas:\n• Take the centre with pawns (e4/d4 or e5/d5).\n• Develop knights and bishops before moving anything twice.\n• Castle early, then connect your rooks.`;
    case "endgame":
      return "Converting a winning endgame: trade pieces (not pawns) when ahead, activate your king as a fighting piece, create a passed pawn and push it with your king beside it, and before every move check the enemy king still has a legal move so you avoid stalemate.";
    case "plan": {
      if (phase === "opening") return "Plan: finish developing your knights and bishops, fight for the centre, and castle. Avoid early queen adventures.";
      if (phase === "endgame") return "Plan: activate your king, make a passed pawn, and keep your rooks active behind it. Count the squares each pawn needs.";
      return "Plan: improve your worst-placed piece, find an open file for a rook, and look for a target — a weak pawn or an exposed king.";
    }
    default: {
      const ls = facts.slice(0, max);
      if (!ls.length) return `${opener}\n• Nothing is hanging right now — look at your undeveloped pieces and the centre.\n\nTry asking: "What should I play?", "Am I in danger?" or "Who is winning?"`;
      return `${opener}\n${ls.map((l) => "• " + l).join("\n")}`;
    }
  }
}

function sid() {
  return `tutor-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
}

export function useTutor(onAnnotate?: (a: Annotation) => void) {
  const { settings } = useSettings();
  const [messages, setMessages] = useState<TutorMsg[]>(() => [
    { id: "greet", role: "tutor", text: TUTORS[settings.personality]?.greeting ?? TUTORS[DEFAULT_TUTOR].greeting },
  ]);
  const [streaming, setStreaming] = useState(false);
  const annotateRef = useRef(onAnnotate);
  annotateRef.current = onAnnotate;

  const addNote = useCallback((text: string, tone: TutorMsg["tone"] = "info", actions?: TutorAction[], spoken?: string) => {
    setMessages((m) => [...m, { id: sid(), role: "note", text, tone, actions }]);
    if (spoken && settings.voiceReplies) speak(spoken, TUTORS[settings.personality]?.voice ?? DEFAULT_TUTOR).catch(() => undefined);
  }, [settings.voiceReplies, settings.personality]);

  const send = useCallback(
    async (text: string, ctx: { fen: string; pgn: string; engineNote: string; over?: string }, opts: { silentStudent?: boolean; display?: string; speak?: boolean; typed?: boolean } = {}) => {
      const tutorId = sid();
      setMessages((m) => [
        ...m,
        ...(opts.silentStudent ? [] : [{ id: sid(), role: "student" as const, text: opts.display ?? text }]),
        { id: tutorId, role: "tutor" as const, text: "" },
      ]);
      setStreaming(true);
      try {
        await new Promise((r) => setTimeout(r, 350));
        const full = localReply(opts.typed ? text : "", ctx, settings.personality, settings.coachMode);
        const { clean, arrows, squares } = parseTutorTags(full);
        setMessages((m) => m.map((x) => (x.id === tutorId ? { ...x, text: clean, arrows, squares } : x)));
        if (arrows.length || squares.length) annotateRef.current?.({ arrows, squares });
        if ((settings.voiceReplies || opts.speak) && clean.trim()) {
          speak(clean, TUTORS[settings.personality]?.voice ?? DEFAULT_TUTOR).catch(() => undefined);
        }
      } finally {
        setStreaming(false);
      }
    },
    [settings.personality, settings.coachMode, settings.voiceReplies],
  );

  const reset = useCallback(() => {
    setMessages([{ id: "greet", role: "tutor", text: TUTORS[settings.personality]?.greeting ?? "" }]);
  }, [settings.personality]);

  return { messages, streaming, send, addNote, reset };
}
