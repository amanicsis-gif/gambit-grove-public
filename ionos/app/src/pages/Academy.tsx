import { useState } from "react";
import { Link } from "react-router";
import { motion, AnimatePresence } from "motion/react";
import { BookOpen, CheckCircle2, Lock, Puzzle, Sparkles, Star, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CHAPTERS, HOUSES, SORTING_QUESTIONS, TOTAL_QUIZ_STARS, chapterUnlocked, quizIdsOf } from "@/data/academy";
import { useProgress } from "@/lib/progress";
import { useSeo } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { academyItemUnlocked } from "@/lib/academyProgression";

type PlacementResult = { tactical: number; positional: number; endgame: number; score: number; house: string };
const levelOf = (score: number) => (score < 35 ? "novice" : score < 70 ? "adept" : "master");

function computePlacement(answers: Record<string, number>): PlacementResult {
  const pts = { tactical: 0, positional: 0, endgame: 0 };
  const max = { tactical: 0, positional: 0, endgame: 0 };
  let correct = 0, total = 0;
  for (const q of SORTING_QUESTIONS) {
    const opt = q.options[answers[q.id]];
    if (q.category === "style") {
      if (opt?.trait) pts[opt.trait] += 15;
      continue;
    }
    total++;
    max[q.category] += 30;
    if (opt?.correct) {
      correct++;
      pts[q.category] += 30;
    }
  }
  const norm = (k: keyof typeof pts) => Math.min(100, Math.round((pts[k] / (max[k] + 15)) * 100));
  const r = { tactical: norm("tactical"), positional: norm("positional"), endgame: norm("endgame"), score: Math.round((correct / total) * 100) };
  const best = (Object.keys(pts) as (keyof typeof pts)[]).reduce((a, b) => (r[b] > r[a] ? b : a), "tactical");
  const house = { tactical: "house_knights_gambit", positional: "house_citadel_rooks", endgame: "house_endgame_sovereigns" }[best];
  return { ...r, house };
}

function SortingHat({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<PlacementResult | null>(null);
  const { setHouse } = useProgress();
  const q = SORTING_QUESTIONS[step];

  const pick = (i: number) => {
    const next = { ...answers, [q.id]: i };
    setAnswers(next);
    if (step + 1 < SORTING_QUESTIONS.length) setStep(step + 1);
    else {
      const r = computePlacement(next);
      setResult(r);
      setHouse(r.house, { level: levelOf(r.score), score: r.score });
    }
  };

  const reset = () => {
    setStep(0);
    setAnswers({});
    setResult(null);
  };

  const house = result ? HOUSES[result.house] : null;
  return (
    <Dialog open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) reset(); }}>
      <DialogContent className="max-w-xl border-white/10 bg-[#0F1420]" data-testid="sorting-dialog">
        <DialogHeader>
          <DialogTitle className="font-heading text-2xl">The Sorting Board</DialogTitle>
          <DialogDescription>{result ? "The Board has spoken." : `Question ${step + 1} of ${SORTING_QUESTIONS.length}`}</DialogDescription>
        </DialogHeader>
        <AnimatePresence mode="wait">
          {!result ? (
            <motion.div key={q.id} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-4">
              <div className="h-1 overflow-hidden rounded-full bg-white/10"><div className="h-full bg-amber-400 transition-[width] duration-300" style={{ width: `${(step / SORTING_QUESTIONS.length) * 100}%` }} /></div>
              <p className="text-lg text-white" data-testid="sorting-question">{q.prompt}</p>
              <div className="grid gap-2">
                {q.options.map((o, i) => (
                  <button key={i} onClick={() => pick(i)} data-testid={`sorting-option-${i}`} className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-left text-sm text-slate-100 transition-[background-color,border-color] duration-150 hover:border-amber-300/50 hover:bg-amber-400/10">
                    {o.label}
                  </button>
                ))}
              </div>
            </motion.div>
          ) : (
            <motion.div key="result" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="space-y-4 text-center" data-testid="sorting-result">
              <div className="text-6xl" style={{ color: house?.color }}>{house?.crest}</div>
              <h3 className="font-heading text-2xl font-bold text-white" data-testid="sorting-house-name">{house?.name}</h3>
              <p className="italic text-slate-400">“{house?.motto}”</p>
              <div className="grid grid-cols-4 gap-2 font-mono text-xs">
                {(["tactical", "positional", "endgame", "score"] as const).map((k) => (
                  <div key={k} className="rounded-lg bg-white/5 p-2"><div className="text-lg text-white">{result[k]}</div><div className="capitalize text-slate-400">{k === "score" ? "knowledge" : k}</div></div>
                ))}
              </div>
              <p className="text-sm text-slate-300">Placement: <b className="text-amber-300">{result.score < 35 ? "Novice" : result.score < 70 ? "Adept" : "Master"}</b> — start with {result.score < 35 ? "Chapter 1" : result.score < 70 ? "Chapter 2" : "Chapter 3: the Endgame Sanctum"}.</p>
              <Button onClick={() => onOpenChange(false)} data-testid="sorting-done-button" className="bg-amber-400 text-black hover:bg-amber-300">Enter the Academy</Button>
            </motion.div>
          )}
        </AnimatePresence>
      </DialogContent>
    </Dialog>
  );
}

export default function Academy() {
  useSeo("Chess Academy", "A story-driven chess academy: take the Sorting assessment, get placed in a House, and progress through lessons, puzzles and endgame chapters.");
  const { house: houseId, completed, stars } = useProgress();
  const [sortOpen, setSortOpen] = useState(false);
  const house = houseId ? HOUSES[houseId] : null;
  const totalItems = CHAPTERS.reduce((s, c) => s + c.items.length, 0);
  const done = CHAPTERS.reduce((s, c) => s + c.items.filter((i) => completed.includes(i.id)).length, 0);

  return (
    <div className="mx-auto max-w-[1500px] px-4 py-8 lg:px-6">
      <section className="relative overflow-hidden rounded-3xl border border-white/10">
        <img src="https://images.unsplash.com/photo-1586165368502-1bad197a6461?crop=entropy&cs=srgb&fm=jpg&q=80&w=1600" alt="Knights facing off" className="absolute inset-0 h-full w-full object-cover opacity-30" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#090B10] via-[#090B10]/85 to-transparent" />
        <div className="relative grid gap-6 p-8 md:p-12 lg:grid-cols-2">
          <div>
            <p className="font-mono text-xs tracking-widest text-amber-300">THE GROVE ACADEMY</p>
            <h1 className="mt-3 font-heading text-4xl font-bold tracking-tight text-white md:text-5xl">{house ? `Welcome back, ${house.name.replace("House of the ", "")}.` : "Every journey begins with the Sorting."}</h1>
            <p className="mt-4 max-w-lg text-slate-300">{house ? house.focus : "Answer nine questions. The Sorting Board reads your instincts and knowledge, then places you in a House with a personalised starting chapter."}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button onClick={() => setSortOpen(true)} className="bg-amber-400 text-black hover:bg-amber-300" data-testid="start-sorting-button"><Sparkles className="size-4" /> {house ? "Retake the Sorting" : "Begin the Sorting"}</Button>
            </div>
          </div>
          {house && (
            <div className="flex items-center gap-5 self-center rounded-2xl border border-white/10 bg-[#0B0F19]/80 p-5 backdrop-blur-xl" data-testid="academy-house-card">
              <div className="text-6xl" style={{ color: house.color }}>{house.crest}</div>
              <div>
                <h2 className="font-heading text-xl font-semibold text-white">{house.name}</h2>
                <p className="text-sm italic text-slate-400">{house.motto}</p>
                <p className="mt-2 font-mono text-xs text-slate-300" data-testid="academy-progress">{done}/{totalItems} complete this visit</p>
                <p className="mt-1 inline-flex items-center gap-1 font-mono text-xs text-amber-200" data-testid="academy-stars-total"><Star className="size-3.5 fill-amber-300 text-amber-300" /> {stars.length}/{TOTAL_QUIZ_STARS} quiz stars</p>
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="mt-10 space-y-8">
        {CHAPTERS.map((ch) => {
          const unlocked = chapterUnlocked(ch, completed);
          const chDone = completed.includes(ch.id) || ch.items.every((item) => completed.includes(item.id));
          const n = ch.items.filter((i) => completed.includes(i.id)).length;
          return (
            <div key={ch.id} className={cn("rounded-3xl border border-white/10 bg-[#0F1420] p-6 md:p-8", !unlocked && "opacity-60")} data-testid={`chapter-${ch.number}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="max-w-2xl">
                  <p className="font-mono text-xs text-amber-300">CHAPTER {ch.number}</p>
                  <h2 className="font-heading text-2xl font-bold tracking-tight text-white">{ch.title}</h2>
                  <p className="mt-2 text-sm italic leading-relaxed text-slate-400">{ch.story}</p>
                </div>
                <div className="flex items-center gap-2">
                  {chDone && <Badge className="bg-emerald-500 text-black" data-testid={`chapter-${ch.number}-complete`}><Trophy className="size-3" /> Complete</Badge>}
                  {!unlocked && <Badge variant="outline"><Lock className="size-3" /> Finish chapter {ch.number - 1}</Badge>}
                  <span className="font-mono text-xs text-slate-400">{n}/{ch.items.length}</span>
                </div>
              </div>
              <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {ch.items.map((it) => {
                  const isDone = completed.includes(it.id);
                  const itemOpen = isDone || (unlocked && academyItemUnlocked(it.id, completed));
                  const Icon = it.kind === "lesson" ? BookOpen : Puzzle;
                  const inner = (
                    <>
                      <div className="flex items-center justify-between">
                        <Icon className={cn("size-5", it.kind === "lesson" ? "text-sky-300" : "text-amber-300")} />
                        {isDone && <CheckCircle2 className="size-5 text-emerald-400" />}
                      </div>
                      <p className="mt-3 text-xs uppercase tracking-wider text-slate-500">{it.kind}</p>
                      <h3 className="font-heading text-base font-semibold text-white">{it.title}</h3>
                      {quizIdsOf(it).length > 0 && (
                        <div className="mt-2 flex items-center gap-0.5" title="Quiz stars (first-try solves)" data-testid={`academy-item-${it.id}-stars`}>
                          {quizIdsOf(it).map((q) => <Star key={q} className={cn("size-3.5", stars.includes(q) ? "fill-amber-300 text-amber-300" : "text-slate-600")} />)}
                        </div>
                      )}
                    </>
                  );
                  return itemOpen ? (
                    <Link key={it.id} to={`/academy/${it.id}`} data-testid={`academy-item-${it.id}`} className="rounded-2xl border border-white/10 bg-[#151C2C] p-4 transition-[transform,border-color] duration-200 hover:-translate-y-0.5 hover:border-amber-300/40">{inner}</Link>
                  ) : (
                    <div key={it.id} className="rounded-2xl border border-white/5 bg-[#151C2C]/60 p-4" data-testid={`academy-item-${it.id}-locked`}>{inner}</div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </section>

      <SortingHat open={sortOpen} onOpenChange={setSortOpen} />
    </div>
  );
}
