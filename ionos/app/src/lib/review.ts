import type { MoveRecord } from "@/components/chess/MoveList";
import { TUTORS, DEFAULT_TUTOR } from "@/data/academy";

export type Ending = "win" | "loss" | "draw";

/** How each coach reacts to the end of a game, in their own words. */
const REACTIONS: Record<string, { win: string; loss: string; draw: string; resign: string }> = {
  prof_alder: { win: "Checkmate, and beautifully reasoned. I am proud of you, my dear friend.", loss: "A fine struggle. Do not be discouraged; every loss is a lesson in disguise.", draw: "A draw, and an honest one. Neither of us gave an inch.", resign: "Resigning is no shame. Wise players know when a lesson has been learned." },
  barnaby: { win: "Ha! What a finish. That, my friend, is the last page of a very good story.", loss: "Well, that chapter ended my way. But what a tale, and the next one is yours to write.", draw: "A draw! The plot twist nobody ordered.", resign: "You close the book early. No matter, we will start a fresh story." },
  pip: { win: "No way, you got me! Okay, okay, that was actually really good.", loss: "Gotcha! But you were close, I could feel it. Rematch?", draw: "A draw?! Neither of us blinked. Wild.", resign: "Giving up already? Fine, but I want a rematch." },
  king_aldric: { win: "Well met, challenger. The crown yields to you today, and I do not say that lightly.", loss: "The king stands. But you fought with honour, and honour counts for something.", draw: "Neither crown fell. A fair settlement.", resign: "You lay down your sword. A wise knight knows when to retreat and return." },
  quill: { win: "Checkmate. Fascinating, and objectively well executed. My compliments.", loss: "Result recorded. The data shows exactly where it turned, so let us study it.", draw: "A draw. Statistically unremarkable, instructively balanced.", resign: "Resignation noted. The position is available for analysis whenever you like." },
  maya: { win: "You earned that. I do not say it often, but that was a strong finish.", loss: "I won this one. You made me work for it, and next time I expect more.", draw: "A draw. I do not love it, and I respect it.", resign: "You resigned. Okay. Reset, refocus, come back sharper." },
  theo: { win: "Mm. Checkmate. Quietly done, and very well played.", loss: "It is over, and that is fine. Take a breath. The lessons are all still there.", draw: "A draw. Calm waters. We both held on.", resign: "A calm decision. Let us look at it together when you are ready." },
  finn: { win: "I knew I was missing something, and it was your last move! Brilliant!", loss: "Case closed this time, but I found some real clues about how you play. Look!", draw: "A draw! The mystery stays unsolved, which is its own kind of fun.", resign: "You resigned? Then let us investigate what went wrong. I love a good case." },
  silas: { win: "The end is where games are decided, and you decided it. Well done.", loss: "The endgame has a long memory. Learn what it is telling you here.", draw: "A draw. Often the truth of the position. Rest easy.", resign: "Resigning at the right moment is also a skill. Let us look at what led here." },
  rex: { win: "Boom, that is how you finish a game! Sharp, clean, deadly. Respect.", loss: "That is a win for me, but you had real chances. Let us sharpen those tactics.", draw: "A draw! I wanted the win, but you defended well.", resign: "You folded. Fine. Next game, bring the fight to me." },
  dane: { win: "Nice finish. Solid, patient and tidy. That is how it is done.", loss: "Good fight. You know what, you gave me trouble. Let us tighten it up.", draw: "A draw. Fair and square, no complaints.", resign: "No worries, mate. Reset and go again." },
  marcus: { win: "You stood your ground and finished the job. That is what a champion does.", loss: "I took this one, but you showed grit. Champions are built from games like this.", draw: "A draw. Both of us earned that, and I will take the respect.", resign: "You walked away, but champions return. I will be here." },
};

const label = (n: number, s: string, p = s + "s") => `${n} ${n === 1 ? s : p}`;

export interface ReviewInput {
  outcome: Ending;
  reason: string;
  moves: MoveRecord[];
  personality: string;
  convertedEndgame?: boolean;
}

/** The coach's overall review once a game has ended. Plain sentences, in the coach's voice. */
export function buildReview({ outcome, reason, moves, personality, convertedEndgame }: ReviewInput): { text: string; headline: string } {
  const id = personality in TUTORS ? personality : DEFAULT_TUTOR;
  const coach = TUTORS[id];
  const r = REACTIONS[id] ?? REACTIONS.prof_alder;
  const resigned = reason === "resignation";
  const quote = resigned ? r.resign : r[outcome];

  const mine = moves.filter((m) => m.by === "user");
  const counts = { best: 0, good: 0, inaccuracy: 0, blunder: 0 } as Record<string, number>;
  mine.forEach((m) => m.cls && counts[m.cls]++);
  const scored = mine.filter((m) => m.cls);
  const acc = mine.length ? Math.round((mine.reduce((t, m) => t + Math.max(0, 1 - (m.loss ?? 0) / 300), 0) / mine.length) * 100) : 0;
  const fullMoves = Math.ceil(moves.length / 2);

  const headline = outcome === "win" ? "You won the game" : outcome === "loss" ? (resigned ? "You resigned" : "The game is lost") : "The game is drawn";
  const how = outcome === "win"
    ? `You won by ${reason} after ${label(fullMoves, "move")}.`
    : outcome === "loss"
      ? resigned ? `You resigned after ${label(fullMoves, "move")}.` : `You were beaten by ${reason} after ${label(fullMoves, "move")}.`
      : `The game was drawn by ${reason} after ${label(fullMoves, "move")}.`;

  const lines: string[] = [quote, "", `Game over. ${how}`];

  if (scored.length >= 2) {
    lines.push(`Your accuracy was ${acc}%: ${label(counts.best, "best move")}, ${label(counts.good, "good move")}, ${label(counts.inaccuracy, "inaccuracy", "inaccuracies")} and ${label(counts.blunder, "blunder")}.`);
  }

  const worst = moves
    .map((m, i) => ({ m, ply: i + 1 }))
    .filter(({ m }) => m.by === "user" && m.cls === "blunder")
    .sort((a, b) => (b.m.loss ?? 0) - (a.m.loss ?? 0))[0];
  const slip = !worst
    ? moves.map((m, i) => ({ m, ply: i + 1 })).filter(({ m }) => m.by === "user" && m.cls === "inaccuracy").sort((a, b) => (b.m.loss ?? 0) - (a.m.loss ?? 0))[0]
    : null;
  const turning = worst ?? slip;
  if (turning) {
    const mv = Math.ceil(turning.ply / 2);
    lines.push(`The biggest turning point was move ${mv}, when you played ${turning.m.san}${turning.m.bestSan ? ` and ${turning.m.bestSan} was stronger` : ""}.`);
  } else if (scored.length >= 2) {
    lines.push("I found no real mistakes in your moves. That is a clean game.");
  }

  if (outcome === "win") {
    lines.push(convertedEndgame ? "What you did well: you turned a winning position into a win, and that is a skill many players lack." : counts.best >= 3 ? `What you did well: you found ${label(counts.best, "move")} the engine would have chosen.` : "What you did well: you kept going and finished the job.");
    lines.push(counts.blunder ? "One thing to practise: before each move, check what your opponent's last move attacks." : "One thing to practise: try a harder level for your next game.");
  } else if (outcome === "loss") {
    lines.push(counts.best >= 2 ? `What you did well: you found ${label(counts.best, "strong move")} along the way.` : "What you did well: you stayed in the game and kept playing.");
    lines.push(counts.blunder ? "One thing to practise: before each move, ask what your opponent's last move threatens. Use Retry on the key moments and try them again." : "One thing to practise: use Retry on the key moments and try the stronger ideas.");
  } else {
    lines.push("What you did well: you held the balance and did not let the game slip away.");
    lines.push("One thing to practise: look for the moment you could have pressed harder, and try it again with Retry.");
  }

  lines.push("", coach.signoff);
  return { text: lines.join("\n"), headline };
}
