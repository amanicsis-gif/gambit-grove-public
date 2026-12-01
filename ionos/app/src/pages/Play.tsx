import { useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { Chess, type Square } from "chess.js";
import { motion, AnimatePresence } from "motion/react";
import { ChevronDown, ChevronUp, Crown, Flag, GraduationCap, Lightbulb, MessageCircle, Play as PlayIcon, RefreshCw, RotateCcw, Sparkles, SwitchCamera, Trophy, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import BoardStage from "@/components/chess/BoardStage";
import TutorPanel from "@/components/chess/TutorPanel";
import { EvalBar, MoveList, type MoveRecord } from "@/components/chess/MoveList";
import { useTutor, type Annotation, type TutorAction } from "@/components/chess/useTutor";
import { engine } from "@/lib/useEngine";
import { DIFFICULTY, evaluate, formatEval } from "@/lib/engine";
import { classify, MARK_COLORS, PIECE_NAMES, type Arrow } from "@/lib/chessUtil";
import { describeMove, friendlyFeedback, moveFacts, threatFacts, yourMove, type MoveLike } from "@/lib/coach";
import { playSound, stopSpeaking } from "@/lib/audio";
import { useSettings } from "@/lib/settings";
import { useSeo } from "@/lib/seo";
import { useAuth } from "@/lib/auth";
import { cueFromMessage } from "@/lib/gestures";
import { buildReview } from "@/lib/review";
import { pb } from "@/lib/pb";
import { TUTORS } from "@/data/academy";
import { cn } from "@/lib/utils";

const START = new Chess().fen();

type Result = {
  outcome: "win" | "loss" | "draw" | "White wins" | "Black wins";
  reason: string;
} | null;
interface Practice {
  snapshot: MoveRecord[];
  target: MoveLike & { san: string };
  fen: string;
  solved: boolean;
}

function replayGame(startFen: string, moves: MoveRecord[]): Chess {
  const game = new Chess(startFen);
  for (const move of moves) game.move(move.san);
  return game;
}

function buildPgn(startFen: string, moves: MoveRecord[]) {
  return replayGame(startFen, moves).pgn();
}

function annotationToBoard(a: Annotation): { marks: Record<string, string>; arrows: Arrow[] } {
  const marks: Record<string, string> = {};
  a.squares.forEach((s) => (marks[s] = MARK_COLORS.hint));
  return { marks, arrows: a.arrows };
}

export default function Play() {
  useSeo("Play Chess vs the Coach", "Play rules-valid chess in immersive 3D or accessible 2D against an adjustable engine with a coach that explains every move, hints, rewinds and post-game reviews.");
  const [params] = useSearchParams();
  const drillFen = params.get("fen");
  const drillLabel = params.get("drill");
  const { settings, update } = useSettings();
  const { player } = useAuth();
  const playerRef = useRef(player);
  playerRef.current = player;

  const [marks, setMarks] = useState<Record<string, string>>({});
  const [arrows, setArrows] = useState<Arrow[]>([]);
  const showAnnotation = (a: Annotation) => {
    const b = annotationToBoard(a);
    setMarks(b.marks);
    setArrows(b.arrows);
  };
  const tutor = useTutor(showAnnotation);

  const initialFen = useMemo(() => {
    if (!drillFen) return START;
    try {
      return new Chess(drillFen).fen();
    } catch {
      return START;
    }
  }, [drillFen]);

  const [mode, setMode] = useState<"engine" | "free">("engine");
  const [startFen, setStartFen] = useState(initialFen);
  const [playerColor, setPlayerColor] = useState<"w" | "b">(() => new Chess(initialFen).turn() as "w" | "b");
  const [moves, setMoves] = useState<MoveRecord[]>([]);
  const movesRef = useRef<MoveRecord[]>([]);
  const [viewPly, setViewPly] = useState<number | null>(null);
  const [thinking, setThinking] = useState(false);
  const [score, setScore] = useState(0);
  const [hint, setHint] = useState<{ level: number; from: string; to: string; san: string; score: number } | null>(null);
  const hintBusy = useRef(false);
  const [demoFen, setDemoFen] = useState<string | null>(null);
  const [winning, setWinning] = useState(false);
  const wasWinningEndgame = useRef(false);
  const [result, setResult] = useState<Result>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const overRef = useRef<string>("");
  const resultRef = useRef<Result>(null);
  const [announce, setAnnounce] = useState("");
  const [practice, setPractice] = useState<Practice | null>(null);
  const practiceRef = useRef<Practice | null>(null);
  const [coachOpen, setCoachOpen] = useState(false);
  const gen = useRef(0);

  resultRef.current = result;
  const currentFen = moves.length ? moves[moves.length - 1].fenAfter : startFen;
  const fenAt = (ply: number) => (ply <= 0 ? startFen : movesRef.current[ply - 1]?.fenAfter ?? currentFen);
  const shownFen = demoFen ?? (viewPly !== null ? (viewPly === 0 ? startFen : moves[viewPly - 1]?.fenAfter ?? currentFen) : currentFen);
  const lastMove = (() => {
    const idx = viewPly !== null ? viewPly - 1 : moves.length - 1;
    const m = moves[idx];
    return m && !demoFen ? ([m.from, m.to] as [string, string]) : null;
  })();
  const userSign = playerColor === "w" ? 1 : -1;
  const pgn = buildPgn(startFen, moves);
  const coachName = TUTORS[settings.personality]?.name ?? "Coach";

  const setPracticeState = (p: Practice | null) => {
    practiceRef.current = p;
    setPractice(p);
  };

  const commit = (next: MoveRecord[]) => {
    movesRef.current = next;
    setMoves(next);
  };
  const clearBoardMarks = () => {
    setMarks({});
    setArrows([]);
  };

  /** The coach notices the game is over: reacts, speaks, and gives an overall review in the chat. */
  const announceEnd = (outcome: "win" | "loss" | "draw", reason: string) => {
    const r = buildReview({ outcome, reason, moves: movesRef.current, personality: settings.personality, convertedEndgame: wasWinningEndgame.current && outcome === "win" });
    overRef.current = r.text;
    const myGen = gen.current;
    const wait = settings.view === "3d" && !settings.reducedMotion ? 1300 : 200;
    setTimeout(() => {
      if (myGen !== gen.current) return;
      tutor.addNote(r.text, outcome, [
        { label: "Open full review", testid: "note-open-review", run: () => setReviewOpen(true) },
        { label: "Play again", testid: "note-play-again", run: () => newGame(playerColor) },
      ], r.text);
    }, wait);
  };

  const finish = (g: Chess, lastBy: "user" | "engine" | "free") => {
    if (!g.isGameOver()) return false;
    let outcome: "win" | "loss" | "draw" = "draw";
    let reason = "draw";
    if (g.isCheckmate()) {
      reason = "checkmate";
      outcome = lastBy === "user" ? "win" : "loss";
    } else if (g.isStalemate()) reason = "stalemate";
    else if (g.isThreefoldRepetition()) reason = "threefold repetition";
    else if (g.isInsufficientMaterial()) reason = "insufficient material";
    else if (g.isDrawByFiftyMoves()) reason = "fifty-move rule";
    const displayOutcome = mode === "free" && reason === "checkmate"
      ? (g.turn() === "w" ? "Black wins" : "White wins")
      : outcome;
    setResult({ outcome: displayOutcome, reason });
    if (mode === "engine" && !practiceRef.current) announceEnd(outcome, reason);
    if (mode === "engine" && !practiceRef.current && playerRef.current) {
      const mine = movesRef.current.filter((m) => m.by === "user");
      const acc = mine.length ? Math.round((mine.reduce((t, m) => t + Math.max(0, 1 - (m.loss ?? 0) / 300), 0) / mine.length) * 100) : 0;
      pb.collection("saved_games")
        .create({ owner: playerRef.current.id, mode: "engine", result: outcome, pgn: buildPgn(startFen, movesRef.current).slice(0, 20000), difficulty: settings.difficulty, color: playerColor, accuracy: acc, endgame_converted: wasWinningEndgame.current && outcome === "win" }, { requestKey: null })
        .catch(() => undefined);
    }
    if (settings.sounds) playSound(outcome === "win" || displayOutcome !== outcome ? "win" : "check");
    if (practiceRef.current) {
      tutor.addNote(`Practice line ended (${reason}). Return to your game whenever you're ready.`, "info");
      return true;
    }
    return true;
  };

  const engineReply = async (g: Chess, token: number) => {
    if (token !== gen.current) return;
    setThinking(true);
    const fen = g.fen();
    const started = Date.now();
    const best = await engine.play(fen, settings.difficulty);
    if (settings.view === "3d" && !settings.reducedMotion) {
      // let your own hand finish its move, and give your opponent a moment to think
      const wait = 1500 - (Date.now() - started);
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    }
    if (token !== gen.current) return;
    if (!best) {
      setThinking(false);
      return;
    }
    const mv = g.move({ from: best.from, to: best.to, promotion: best.promotion });
    commit([...movesRef.current, { san: mv.san, from: mv.from, to: mv.to, fenAfter: g.fen(), by: "engine" }]);
    setThinking(false);
    setAnnounce(`Engine: ${describeMove(fen, mv, { withSan: false })}`);
    if (settings.sounds) playSound(g.inCheck() ? "check" : mv.captured ? "capture" : "move");
    if (finish(g, "engine")) return;
    const a = await engine.analyse(g.fen(), 2, 700);
    if (token !== gen.current || !a) return;
    setScore(a.score);
    const userScore = userSign * a.score;
    const info = evaluate(g);
    if (userScore >= 300) {
      if (!winning) {
        setWinning(true);
        tutor.addNote(`You're winning now (about ${(userScore / 100).toFixed(1)} pawns ahead). Time to convert: trade pieces when you can, bring your King into play, push passed pawns — and always leave the enemy King a legal move until checkmate so you don't stalemate.`, "win", [
          { label: "Give me a plan", testid: "note-plan-button", run: () => explainPosition("I'm winning. Give me a concrete, beginner-friendly plan to convert this exact position.") },
        ]);
        if (settings.coachMode === "guided") explainPosition("I seem to be winning here. Give me a short, concrete conversion plan for this exact position.", true);
      }
      if (info.endgame) wasWinningEndgame.current = true;
    } else if (userScore < 150 && winning) {
      setWinning(false);
      tutor.addNote("Your advantage slipped a little. Before each move, check: which of my pieces are attacked, and what does my opponent's last move threaten?", "inaccuracy");
    }
  };

  /** Ask the LLM about the live position with verified engine facts. */
  const explainPosition = async (question: string, silent = false, display?: string, extra: { typed?: boolean; speak?: boolean } = {}) => {
    const fen = movesRef.current.length ? movesRef.current[movesRef.current.length - 1].fenAfter : startFen;
    const best = await engine.analyse(fen, 3, 1200);
    const facts = moveFacts({ fenBefore: fen, best: best ?? undefined, studentColor: playerColor });
    tutor.send(question, { fen, pgn: buildPgn(startFen, movesRef.current), engineNote: facts.text + `\nCurrent evaluation: ${formatEval(best?.score ?? score)}. Winning for student: ${winning ? "yes" : "no"}.`, over: resultRef.current ? overRef.current : undefined }, { silentStudent: silent, display, typed: extra.typed, speak: extra.speak });
  };

  const startPractice = (ply: number, target: MoveLike & { san: string }) => {
    const snapshot = practiceRef.current?.snapshot ?? movesRef.current;
    gen.current++;
    const cut = movesRef.current.slice(0, ply - 1);
    commit(cut);
    setViewPly(null);
    setResult(null);
    setThinking(false);
    setHint(null);
    const fen = cut.length ? cut[cut.length - 1].fenAfter : startFen;
    setPracticeState({ snapshot, target, fen, solved: false });
    const piece = new Chess(fen).get(target.from as Square);
    setMarks({ [target.from]: MARK_COLORS.hint });
    setArrows([]);
    tutor.addNote(`Practice time! The board is back to before your move. Find the stronger idea — hint: it involves your ${piece ? PIECE_NAMES[piece.type] : "piece"} on ${target.from} (highlighted).`, "info");
  };

  const returnToGame = () => {
    const p = practiceRef.current;
    if (!p) return;
    gen.current++;
    commit(p.snapshot);
    setPracticeState(null);
    setResult(null);
    setThinking(false);
    setViewPly(null);
    clearBoardMarks();
    tutor.addNote("Welcome back — your original game is restored exactly where you left it.", "info");
  };

  const onMove = (from: string, to: string, promotion = "q") => {
    if (result || thinking || demoFen) return false;
    if (viewPly !== null) {
      toast.info("You're viewing an earlier position — use “Retry from here” to branch, or “Back to live”.");
      return false;
    }
    const g = replayGame(startFen, movesRef.current);
    const before = g.fen();
    let mv;
    try {
      mv = g.move({ from, to, promotion });
    } catch {
      if (settings.sounds) playSound("error");
      return false;
    }
    const by = mode === "free" ? "free" : "user";
    const next = [...movesRef.current, { san: mv.san, from: mv.from, to: mv.to, fenAfter: g.fen(), by } as MoveRecord];
    commit(next);
    setHint(null);
    clearBoardMarks();
    setAnnounce(`You: ${describeMove(before, mv, { withSan: false })}`);
    if (settings.sounds) playSound(g.inCheck() ? "check" : mv.captured ? "capture" : "move");

    const pr = practiceRef.current;
    if (pr && !pr.solved && before === pr.fen) {
      if (mv.from === pr.target.from && mv.to === pr.target.to) {
        setPracticeState({ ...pr, solved: true });
        tutor.addNote(`That's it — moving ${yourMove(before, mv)} is the stronger idea! Keep playing this line to see how it goes, or return to your game.`, "best", [
          { label: "Why is it better?", testid: "note-why-practice", run: () => explainPly(next.length) },
          { label: "Return to my game", testid: "note-return-game", run: returnToGame },
        ]);
      } else {
        tutor.addNote("Not quite the move I had in mind — that's okay, the engine will respond. Rewind to try again, or ask for the answer.", "inaccuracy", [
          { label: "Show me the move", testid: "note-show-practice", run: () => setArrows([{ from: pr.target.from, to: pr.target.to, color: "#34D399" }]) },
        ]);
      }
    }
    if (finish(g, by)) return true;
    if (mode === "free") return true;

    const token = ++gen.current;
    const ply = next.length;
    (async () => {
      const best = await engine.analyse(before, 2, 700);
      if (token !== gen.current) return;
      if (best) {
        const after = await engine.analyse(g.fen(), 2, 600);
        if (token !== gen.current) return;
        const afterScore = after ? after.score : best.score;
        const loss = best.san === mv.san ? 0 : Math.max(0, userSign * (best.score - afterScore));
        const cls = classify(loss);
        commit(movesRef.current.map((m, i) => (i === ply - 1 ? { ...m, cls, loss, bestSan: best.san } : m)));
        setMarks({ [mv.to]: MARK_COLORS[cls] });
        if ((cls === "inaccuracy" || cls === "blunder") && !practiceRef.current) {
          const reveal = settings.coachMode === "guided";
          if (reveal) setArrows([{ from: best.from, to: best.to, color: "#34D399" }]);
          const actions: TutorAction[] = [
            { label: "Explain why", testid: `note-explain-${ply}`, run: () => explainPly(ply) },
            { label: "Practice the better move", testid: `note-practice-${ply}`, run: () => startPractice(ply, { from: best.from, to: best.to, promotion: best.promotion, san: best.san }) },
          ];
          if (!reveal) actions.unshift({ label: "Hint", testid: `note-hint-${ply}`, run: () => setMarks({ [best.from]: MARK_COLORS.hint }) });
          tutor.addNote(friendlyFeedback({ cls, loss, fenBefore: before, played: mv, best, reveal }), cls, actions);
          if (settings.coachMode === "guided" || (settings.coachMode === "balanced" && cls === "blunder")) {
            const facts = moveFacts({ fenBefore: before, played: mv, best, scoreAfter: afterScore, studentColor: playerColor });
            const ask = reveal
              ? "I just made this move. In simple words, explain what went wrong, what the better move does and why it's stronger, and what would likely happen next."
              : "I just made this move and it was a mistake. Help me understand what my move allows, and nudge me toward the better idea with a question — do NOT name the better move or draw its arrow yet.";
            tutor.send(ask, { fen: before, pgn: buildPgn(startFen, movesRef.current), engineNote: facts.text + `\nMove quality: ${cls}, losing about ${(loss / 100).toFixed(1)} pawns.` }, { silentStudent: true });
          }
        } else if (cls === "best" && settings.coachMode === "guided" && !practiceRef.current && ply <= 6) {
          tutor.addNote(`Nice — moving ${yourMove(before, mv)} is exactly what the engine would choose.`, "best");
        }
      }
      await engineReply(g, token);
    })();
    return true;
  };

  /** Threat explainer: tap a red-outlined piece to hear what attacks it and how to defend. */
  const lastThreat = useRef("");
  const explainThreat = async (sq: string) => {
    const fen = movesRef.current.length ? movesRef.current[movesRef.current.length - 1].fenAfter : startFen;
    if (lastThreat.current === fen + sq) return; // already explained in this position
    lastThreat.current = fen + sq;
    const t = threatFacts(fen, sq);
    if (!t) return;
    setMarks({ ...t.marks, [sq]: MARK_COLORS.blunder });
    setArrows(t.arrows);
    setCoachOpen(true);
    tutor.addNote(t.summary, "blunder");
    const g = new Chess(fen);
    const best = g.turn() === playerColor ? await engine.analyse(fen, 2, 800) : null;
    const name = PIECE_NAMES[g.get(sq as Square)?.type ?? "p"];
    tutor.send(
      `My ${name} on ${sq} is under attack. In simple words, explain who is attacking it, how serious the threat is, and my best defensive options (move it, defend it, or counter-attack), naming pieces and squares.`,
      { fen, pgn, engineNote: t.text + (best ? `\nEngine's best move for the student right now: ${describeMove(fen, best)}.` : "") },
      { display: `Why is my ${name} on ${sq} in danger?`, speak: true },
    );
  };

  /** "Explain that move" for any ply in the history. */
  const explainPly = async (ply: number) => {
    const m = movesRef.current[ply - 1];
    if (!m) return;
    const before = fenAt(ply - 1);
    setViewPly(ply === movesRef.current.length ? null : ply);
    const [best, after, line] = await Promise.all([engine.analyse(before, 3, 1200), engine.analyse(m.fenAfter, 2, 600), engine.line(m.fenAfter, 3)]);
    const facts = moveFacts({ fenBefore: before, played: m, best: best ?? undefined, scoreAfter: after?.score, line: line.map((l) => l.san), studentColor: playerColor });
    const marksNow: Record<string, string> = { [m.from]: MARK_COLORS.good, [m.to]: MARK_COLORS.good, ...facts.marks };
    setMarks(marksNow);
    setArrows(facts.arrows);
    const who = m.by === "engine" ? "the engine's move" : "my move";
    const n = Math.ceil(ply / 2);
    tutor.send(
      `Explain ${who} number ${n} in beginner-friendly language: what it does, what it threatens or defends, any opportunity or danger it creates, its strategic idea, and whether there was a better alternative (say which piece and squares). If it is the engine's move, tell me what I should watch out for now.`,
      { fen: before, pgn: buildPgn(startFen, movesRef.current.slice(0, ply)), engineNote: facts.text },
      { display: `Explain that move: ${n}${ply % 2 === 1 ? "." : "..."} ${m.san} — ${describeMove(before, m, { withSan: false })}` },
    );
    setCoachOpen(true);
  };

  const newGame = (color: "w" | "b" = playerColor, nextMode: "engine" | "free" = mode, fen = initialFen) => {
    stopSpeaking();
    overRef.current = "";
    gen.current++;
    setStartFen(fen);
    commit([]);
    setViewPly(null);
    setScore(0);
    clearBoardMarks();
    setHint(null);
    setResult(null);
    setWinning(false);
    setPracticeState(null);
    wasWinningEndgame.current = false;
    setThinking(false);
    setPlayerColor(color);
    tutor.reset();
    if (nextMode === "engine" && new Chess(fen).turn() !== color) {
      const token = gen.current;
      setTimeout(() => engineReply(new Chess(fen), token), 300);
    }
  };

  const rewindTo = (ply: number) => {
    gen.current++;
    let cut = movesRef.current.slice(0, ply);
    if (mode === "engine") {
      const fen = cut.length ? cut[cut.length - 1].fenAfter : startFen;
      if (new Chess(fen).turn() !== playerColor && cut.length) cut = cut.slice(0, -1);
    }
    commit(cut);
    setViewPly(null);
    setResult(null);
    setReviewOpen(false);
    setThinking(false);
    clearBoardMarks();
    setHint(null);
    tutor.addNote(`Rewound to move ${Math.ceil((cut.length + 1) / 2)}. Take your time and try again.`, "info");
  };

  const takeBack = () => {
    const ms = movesRef.current;
    if (!ms.length) return;
    if (mode === "free") return rewindTo(ms.length - 1);
    let idx = ms.length - 1;
    while (idx >= 0 && ms[idx].by !== "user") idx--;
    rewindTo(Math.max(0, idx));
  };

  const nextHint = async () => {
    if (result || hintBusy.current) return;
    const fen = currentFen;
    let h = hint;
    if (!h) {
      hintBusy.current = true;
      const token = gen.current;
      const startingMoves = movesRef.current;
      const best = await engine.analyse(fen, 3, 1200).catch(() => {
        if (token === gen.current) toast.error("Hint unavailable. Please try again.");
        return null;
      }).finally(() => {
        hintBusy.current = false;
      });
      if (!best || token !== gen.current || startingMoves !== movesRef.current) return;
      h = { level: 0, from: best.from, to: best.to, san: best.san, score: best.score };
    }
    const level = Math.min(3, h.level + 1);
    const g = new Chess(fen);
    const piece = g.get(h.from as Square);
    const pname = piece ? PIECE_NAMES[piece.type] : "piece";
    setHint({ ...h, level });
    setCoachOpen(true);
    if (level === 1) {
      setMarks({ [h.from]: MARK_COLORS.hint });
      setArrows([]);
      tutor.addNote(`Hint 1 of 3: look at your ${pname} on ${h.from} — I've highlighted it. It has a more useful job to do. What squares can it reach?`, "info");
    } else if (level === 2) {
      setMarks({ [h.from]: MARK_COLORS.hint, [h.to]: MARK_COLORS.hint });
      const facts = moveFacts({ fenBefore: fen, best: h, studentColor: playerColor });
      const attackLine = facts.text.split("\n").find((l) => l.startsWith("The preferred move's piece would attack"));
      tutor.addNote(`Hint 2 of 3: your ${pname} wants to go to ${h.to} (also highlighted). ${attackLine ? attackLine.replace("The preferred move's piece would attack", "From there it would attack") : "Think about what it would control from there."}`, "info");
    } else {
      setArrows([{ from: h.from, to: h.to, color: "#F59E0B" }]);
      const facts = moveFacts({ fenBefore: fen, best: h, studentColor: playerColor });
      tutor.addNote(`Hint 3 of 3: ${describeMove(fen, h)}. The arrow shows it.`, "good");
      tutor.send("I asked for the full hint. Explain in simple words why this move is strong, what it accomplishes, and what is likely to happen next.", { fen, pgn, engineNote: facts.text }, { silentStudent: true });
    }
  };

  const demonstrate = async () => {
    if (demoFen) return;
    const line = await engine.line(currentFen, 4);
    if (!line.length) return;
    const g = new Chess(currentFen);
    const words: string[] = [];
    for (const l of line) {
      words.push(describeMove(g.fen(), l, { withSan: false }));
      g.move({ from: l.from, to: l.to, promotion: l.promotion });
    }
    tutor.addNote(`Watch this line: ${words.map((w, i) => `${i + 1}) ${w}`).join("; ")}. Then we return to your position.`, "good");
    const g2 = new Chess(currentFen);
    for (const l of line) {
      g2.move({ from: l.from, to: l.to, promotion: l.promotion });
      setDemoFen(g2.fen());
      setArrows([{ from: l.from, to: l.to, color: "#38BDF8" }]);
      await new Promise((r) => setTimeout(r, 1100));
    }
    await new Promise((r) => setTimeout(r, 600));
    setDemoFen(null);
    setArrows([]);
  };

  const userMoves = moves.filter((m) => m.by === "user");
  const counts = { best: 0, good: 0, inaccuracy: 0, blunder: 0 } as Record<string, number>;
  userMoves.forEach((m) => m.cls && counts[m.cls]++);
  const accuracy = userMoves.length ? Math.round((userMoves.reduce((s, m) => s + Math.max(0, 1 - (m.loss ?? 0) / 300), 0) / userMoves.length) * 100) : 0;
  const keyMoments = moves.map((m, i) => ({ m, ply: i + 1 })).filter(({ m }) => m.cls === "blunder" || m.cls === "inaccuracy");
  const turn = new Chess(currentFen).turn();
  const lastNote = [...tutor.messages].reverse().find((m) => m.role !== "student");
  const coachCue = useMemo(() => (lastNote ? cueFromMessage(lastNote, tutor.streaming) : null), [lastNote?.id, lastNote?.text, tutor.streaming]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="mx-auto grid max-w-[1600px] grid-cols-1 gap-4 px-3 py-3 lg:h-[calc(100vh-4rem)] lg:grid-cols-[minmax(0,1fr)_minmax(360px,440px)] lg:gap-5 lg:overflow-hidden lg:px-5" data-testid="play-layout">
      <div className="sr-only" aria-live="assertive" data-testid="move-announcer">{announce}</div>

      {/* LEFT: board */}
      <section className="flex min-h-0 min-w-0 flex-col gap-2" data-testid="board-column">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="truncate font-heading text-2xl font-bold tracking-tight text-white">{drillLabel ? drillLabel : "The Game Chamber"}</h1>
            <p className="text-xs text-slate-400">{mode === "engine" ? `You play ${playerColor === "w" ? "White" : "Black"} vs ${DIFFICULTY[settings.difficulty].label} (${DIFFICULTY[settings.difficulty].elo}) · ${turn === "w" ? "White" : "Black"} to move · eval ${formatEval(score)}` : "Free play — move both sides, no limits."}</p>
          </div>
          <Tabs value={mode} onValueChange={(v) => { const nm = v as "engine" | "free"; setMode(nm); newGame(playerColor, nm); }}>
            <TabsList>
              <TabsTrigger value="engine" data-testid="mode-engine-tab">vs Engine</TabsTrigger>
              <TabsTrigger value="free" data-testid="mode-free-tab">Free play</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        <AnimatePresence>
          {practice && (
            <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex flex-wrap items-center gap-2 rounded-xl border border-sky-400/40 bg-sky-500/10 px-3 py-2 text-sm text-sky-100" data-testid="practice-banner">
              <GraduationCap className="size-4 text-sky-300" />
              <span className="flex-1">{practice.solved ? "Practice solved! Keep exploring or go back." : "Practice mode — find the stronger move."}</span>
              <Button size="xs" variant="ghost" onClick={() => setArrows([{ from: practice.target.from, to: practice.target.to, color: "#34D399" }])} data-testid="practice-show-button">Show me</Button>
              <Button size="xs" onClick={returnToGame} data-testid="practice-return-button">Return to my game</Button>
            </motion.div>
          )}
          {winning && !result && !practice && (
            <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex items-center gap-2 rounded-xl border border-yellow-300/40 bg-yellow-400/10 px-3 py-2 text-sm text-yellow-100" data-testid="winning-banner">
              <Crown className="size-4 text-yellow-300" />
              <span><b>Winning position.</b> Convert it: simplify, activate your King, avoid stalemate.</span>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex min-h-0 flex-1 gap-2">
          <EvalBar score={score} flip={playerColor === "b"} />
          <div className="relative min-w-0 flex-1">
            <BoardStage fen={shownFen} orientation={playerColor} movable={result || thinking || demoFen ? null : mode === "free" ? "both" : playerColor} onMove={onMove} onThreatTap={viewPly === null && !demoFen ? explainThreat : undefined} lastMove={lastMove} marks={marks} arrows={arrows} opponent={{ cue: coachCue, thinking, personaId: settings.personality }} />
            {thinking && <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full border border-sky-400/40 bg-[#0B0F19]/90 px-4 py-1.5 font-mono text-xs text-sky-200 backdrop-blur" data-testid="engine-thinking">engine thinking…</div>}
            {viewPly !== null && (
              <div className="absolute left-1/2 top-14 z-10 flex -translate-x-1/2 gap-2 rounded-full border border-white/10 bg-[#0B0F19]/90 p-1.5 backdrop-blur">
                <Button size="xs" variant="ghost" onClick={() => { setViewPly(null); clearBoardMarks(); }} data-testid="return-live-button">Back to live</Button>
                <Button size="xs" onClick={() => rewindTo(viewPly)} data-testid="retry-from-here-button">Retry from here</Button>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-white/10 bg-[#0F1420] p-2" data-testid="game-controls">
          <Button variant="outline" size="sm" onClick={nextHint} disabled={!!result || thinking} data-testid="hint-button"><Lightbulb className="size-4" /> Hint {hint ? `${hint.level}/3` : ""}</Button>
          <Button variant="outline" size="sm" onClick={demonstrate} disabled={!!demoFen || thinking} data-testid="demo-button"><PlayIcon className="size-4" /> Show me</Button>
          <Button variant="outline" size="sm" onClick={takeBack} disabled={!moves.length} data-testid="rewind-button"><Undo2 className="size-4" /> Rewind</Button>
          {mode === "free" && <Button variant="outline" size="sm" onClick={() => setPlayerColor((c) => (c === "w" ? "b" : "w"))} data-testid="flip-board-button"><SwitchCamera className="size-4" /> Flip</Button>}
          {mode === "engine" && (
            <Select value={String(settings.difficulty)} onValueChange={(v: string) => update({ difficulty: Number(v) })}>
              <SelectTrigger size="sm" className="w-[150px]" data-testid="difficulty-select" aria-label="Difficulty"><SelectValue>{(v) => `Lv ${v}: ${DIFFICULTY[Number(v)].label}`}</SelectValue></SelectTrigger>
              <SelectContent>{Object.entries(DIFFICULTY).map(([k, d]) => <SelectItem key={k} value={k} data-testid={`difficulty-option-${k}`}>Level {k}: {d.label} ({d.elo})</SelectItem>)}</SelectContent>
            </Select>
          )}
          {mode === "engine" && (
            <Select value={playerColor} onValueChange={(v: string) => newGame(v as "w" | "b")}>
              <SelectTrigger size="sm" className="w-[120px]" data-testid="color-select" aria-label="Your colour"><SelectValue>{(v) => (v === "w" ? "Play White" : "Play Black")}</SelectValue></SelectTrigger>
              <SelectContent><SelectItem value="w">Play White</SelectItem><SelectItem value="b">Play Black</SelectItem></SelectContent>
            </Select>
          )}
          <Button size="sm" onClick={() => newGame(playerColor)} data-testid="new-game-button" className="bg-amber-400 text-black hover:bg-amber-300"><RefreshCw className="size-4" /> New game</Button>
          {result && !practice && <Button size="sm" variant="secondary" onClick={() => setReviewOpen(true)} data-testid="open-review-button"><Trophy className="size-4" /> Review</Button>}
          {result && <Badge className="bg-amber-400 text-black" data-testid="game-result-badge">{result.outcome.toUpperCase()} · {result.reason}</Badge>}
          {!result && moves.length > 0 && mode === "engine" && !practice && (
            <Button size="sm" variant="ghost" className="text-red-300" data-testid="resign-button" onClick={() => { gen.current++; setThinking(false); setResult({ outcome: "loss", reason: "resignation" }); announceEnd("loss", "resignation"); }}>
              <Flag className="size-4" /> Resign
            </Button>
          )}
        </div>
      </section>

      {/* RIGHT: moves + tutor */}
      <aside className="flex min-h-0 min-w-0 flex-col gap-3" data-testid="coach-column">
        <MoveList moves={moves} viewPly={viewPly} onSelect={(p) => { setViewPly(p); clearBoardMarks(); }} onExplain={explainPly} className="max-h-32 shrink-0 lg:max-h-40" />
        <button className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#0F1420] px-4 py-3 text-left lg:hidden" onClick={() => setCoachOpen((o) => !o)} aria-expanded={coachOpen} data-testid="coach-toggle-button">
          <MessageCircle className="size-5 shrink-0 text-amber-300" />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-white">{coachName} · your coach</span>
            <span className="block truncate text-xs text-slate-400">{lastNote ? lastNote.text.replace(/\[\[[^\]]*\]\]/g, "").slice(0, 90) : ""}</span>
          </span>
          {coachOpen ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
        </button>
        <TutorPanel
          messages={tutor.messages}
          streaming={tutor.streaming}
          onSend={(t, o) => explainPosition(t, false, undefined, { typed: true, speak: o?.spoken })}
          onShow={showAnnotation}
          className={cn("h-[65vh] lg:h-auto lg:flex-1", coachOpen ? "flex" : "hidden lg:flex")}
        />
      </aside>

      <Dialog open={reviewOpen} onOpenChange={setReviewOpen}>
        <DialogContent className="max-w-lg border-white/10 bg-[#0F1420]" data-testid="review-dialog">
          <DialogHeader>
            <DialogTitle className="font-heading text-2xl">{result?.outcome === "win" ? "Victory" : result?.outcome === "loss" ? "Defeat" : result?.outcome === "draw" ? "Game drawn" : result?.outcome} — Post-game review</DialogTitle>
            <DialogDescription>{result?.reason}{wasWinningEndgame.current && result?.outcome === "win" ? " · Winning endgame converted!" : ""}</DialogDescription>
          </DialogHeader>
          {mode === "engine" ? (
            <div className="space-y-4">
              <div className="grid grid-cols-5 gap-2 text-center">
                <div className="rounded-lg bg-white/5 p-2"><div className="font-mono text-xl text-white" data-testid="review-accuracy">{accuracy}%</div><div className="text-[11px] text-slate-400">accuracy</div></div>
                {(["best", "good", "inaccuracy", "blunder"] as const).map((k) => (
                  <div key={k} className="rounded-lg bg-white/5 p-2"><div className="font-mono text-xl text-white">{counts[k]}</div><div className="text-[11px] capitalize text-slate-400">{k}</div></div>
                ))}
              </div>
              <div>
                <h3 className="mb-2 text-sm font-semibold text-slate-200">Key moments</h3>
                {keyMoments.length === 0 ? <p className="text-sm text-slate-400">No major mistakes detected. Clean game!</p> : (
                  <ul className="max-h-48 space-y-1 overflow-y-auto">
                    {keyMoments.map(({ m, ply }) => (
                      <li key={ply} className="flex items-center justify-between gap-2 rounded-md bg-white/5 px-3 py-1.5 text-sm">
                        <span className="font-mono"><span className={m.cls === "blunder" ? "text-red-300" : "text-amber-300"}>{Math.ceil(ply / 2)}. {m.san}</span> → better {m.bestSan}</span>
                        <span className="flex gap-1">
                          <Button size="xs" variant="ghost" onClick={() => { setReviewOpen(false); explainPly(ply); }} data-testid={`review-explain-${ply}`}>Explain</Button>
                          <Button size="xs" variant="ghost" onClick={() => rewindTo(ply - 1)} data-testid={`retry-moment-${ply}`}><RotateCcw className="size-3" /> Retry</Button>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-400">Free-play games are not scored.</p>
          )}
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => { setReviewOpen(false); setCoachOpen(true); explainPosition("Please give me a post-game review in simple words: the turning points, what I did well, and one thing to practise — especially about converting winning positions.", false, "Please review my game"); }} data-testid="ask-tutor-review-button"><Sparkles className="size-4" /> Ask coach for full review</Button>
            <Button onClick={() => { setReviewOpen(false); newGame(playerColor); }} data-testid="review-new-game-button">New game</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
