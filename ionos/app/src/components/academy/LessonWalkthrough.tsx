import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Hand, Pause, Play, Star, Volume2, VolumeX } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Button } from "@/components/ui/button";
import { speakAndWait, stopSpeaking } from "@/lib/audio";
import { useSettings } from "@/lib/settings";
import type { Arrow } from "@/lib/chessUtil";
import { DEFAULT_TUTOR, TUTORS, quizIdsOf, type Lesson, type LessonQuiz, type LessonStep } from "@/data/academy";
import { cn } from "@/lib/utils";

export interface WalkView {
  fen?: string;
  marks: Record<string, string>;
  arrows: Arrow[];
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function stepsOf(lesson: Lesson): LessonStep[] {
  return lesson.steps?.length ? lesson.steps : lesson.body.map((text) => ({ text }));
}

/** Narrated, step-by-step lesson: the tutor speaks each step while arrows/highlights appear on the board. */
export default function LessonWalkthrough({ lesson, stars, onView, onFinish, onQuiz, onQuizCancel }: { lesson: Lesson; stars: string[]; onView: (v: WalkView | null) => void; onFinish: () => void; onQuiz: (q: LessonQuiz, quizId: string) => Promise<boolean>; onQuizCancel: () => void }) {
  const { settings } = useSettings();
  const tutor = TUTORS[settings.personality] ?? TUTORS[DEFAULT_TUTOR];
  const steps = stepsOf(lesson);
  const quizIds = quizIdsOf(lesson);
  const [idx, setIdx] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [finished, setFinished] = useState(false);
  const [narrate, setNarrate] = useState(true);
  const [quizState, setQuizState] = useState<"waiting" | "solved" | null>(null);
  const run = useRef(0);
  const narrateRef = useRef(narrate);
  narrateRef.current = narrate;

  useEffect(() => () => {
    run.current++;
    stopSpeaking();
  }, []);

  const show = (k: number) => {
    const s = steps[k];
    setIdx(k);
    let fen: string | undefined;
    for (let j = k; j >= 0; j--) {
      const f = steps[j].quiz?.fen ?? steps[j].fen;
      if (f) { fen = f; break; }
    }
    onView({
      fen: fen ?? lesson.fen,
      marks: Object.fromEntries((s.squares ?? []).map((q) => [q, "rgba(245,158,11,0.5)"])),
      arrows: (s.arrows ?? []).map(([from, to]) => ({ from, to, color: "#F59E0B" })),
    });
  };

  const playFrom = async (start: number) => {
    const token = ++run.current;
    setPlaying(true);
    setFinished(false);
    let finalPracticePassed = false;
    for (let k = start; k < steps.length; k++) {
      if (token !== run.current) return;
      show(k);
      setQuizState(null);
      const q = steps[k].quiz;
      const said = q ? `${steps[k].text} ${q.prompt}` : steps[k].text;
      const spoke = narrateRef.current ? await speakAndWait(said, tutor.voice) : false;
      if (token !== run.current) return;
      if (q) {
        setQuizState("waiting");
        const ok = await onQuiz(q, `${lesson.id}:q${k}`);
        if (!ok || token !== run.current) return;
        if (k === steps.length - 1) finalPracticePassed = true;
        setQuizState("solved");
        const praised = narrateRef.current ? await speakAndWait(q.success, tutor.voice) : false;
        if (token !== run.current) return;
        if (!praised) await sleep(2500);
      } else if (!spoke) await sleep(Math.max(3500, steps[k].text.split(" ").length * 330));
      if (token !== run.current) return;
      await sleep(500);
    }
    if (token !== run.current) return;
    setPlaying(false);
    if (!steps.at(-1)?.quiz || !finalPracticePassed) {
      setFinished(false);
      return;
    }
    setFinished(true);
    onFinish();
  };

  const pause = () => {
    run.current++;
    onQuizCancel();
    setQuizState(null);
    stopSpeaking();
    setPlaying(false);
  };

  const go = (k: number) => {
    pause();
    if (k >= 0 && k < steps.length) {
      setFinished(false);
      show(k);
    }
  };

  return (
    <div className="rounded-2xl border border-amber-300/30 bg-gradient-to-b from-amber-400/10 to-transparent p-4" data-testid="lesson-walkthrough">
      <div className="flex items-center gap-3">
        <div className={cn("grid size-10 place-items-center rounded-xl bg-amber-400/20 text-xl text-amber-200 ring-1 ring-amber-300/30", playing && "animate-[pulse-glow_1.4s_ease-in-out_infinite]")}>{tutor.glyph}</div>
        <div className="flex-1">
          <p className="text-sm font-semibold text-white">Guided walkthrough with {tutor.name}</p>
          <p className="font-mono text-xs text-slate-400" data-testid="walkthrough-progress">{idx < 0 ? `${steps.length} steps` : `Step ${idx + 1} of ${steps.length}`}</p>
        </div>
        {quizIds.length > 0 && (
          <div className="flex items-center gap-1 rounded-full border border-amber-300/30 bg-black/30 px-2.5 py-1" title="Quiz stars: solve each quiz on the first try" data-testid="walkthrough-stars">
            {quizIds.map((id) => (
              <Star key={id} className={cn("size-4 transition-[color,transform] duration-300", stars.includes(id) ? "scale-110 fill-amber-300 text-amber-300" : "text-slate-600")} data-testid={`walkthrough-star-${id.replace(":", "-")}`} />
            ))}
            <span className="ml-1 font-mono text-xs text-amber-200" data-testid="walkthrough-stars-count">{quizIds.filter((id) => stars.includes(id)).length}/{quizIds.length}</span>
          </div>
        )}
        <Button size="icon-sm" variant="ghost" onClick={() => setNarrate((n) => !n)} aria-label={narrate ? "Mute narration" : "Narrate aloud"} data-testid="walkthrough-voice-toggle">
          {narrate ? <Volume2 className="size-4 text-amber-300" /> : <VolumeX className="size-4" />}
        </Button>
      </div>
      <div className="mt-3 min-h-[84px]">
        {!steps.at(-1)?.quiz && <p role="alert" className="rounded-lg border border-red-400/30 bg-red-500/10 p-3 text-sm text-red-100" data-testid="missing-final-practice">This lesson is missing its required final practice and cannot be completed.</p>}
        <AnimatePresence mode="wait">
          {idx >= 0 ? (
            <motion.p key={idx} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="rounded-xl bg-white/5 p-3 leading-relaxed text-slate-100" data-testid="walkthrough-step-text">
              {steps[idx].text}
              {steps[idx].quiz && (
                <span className={cn("mt-2 flex items-start gap-2 rounded-lg border px-3 py-2 text-sm", quizState === "solved" ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-100" : "border-sky-400/40 bg-sky-500/10 text-sky-100")} data-testid="walkthrough-quiz">
                  <Hand className="mt-0.5 size-4 shrink-0" />
                  <span>{quizState === "solved" ? <>{stars.includes(`${lesson.id}:q${idx}`) && <b className="mr-1 inline-flex items-center gap-1 text-amber-300" data-testid="walkthrough-quiz-star"><Star className="size-3.5 fill-amber-300" /> First-try star!</b>}{steps[idx].quiz!.success}</> : <><b>Your move:</b> {steps[idx].quiz!.prompt}{!playing && " (press Resume to try it)"}</>}</span>
                </span>
              )}
            </motion.p>
          ) : (
            <p className="p-3 text-sm text-slate-400">Press play and {tutor.name} will talk you through this lesson, drawing arrows on the board as you go.</p>
          )}
        </AnimatePresence>
      </div>
      <div className="mt-3 flex items-center gap-2">
        <Button size="sm" variant="ghost" onClick={() => go(idx - 1)} disabled={idx <= 0} data-testid="walkthrough-prev"><ChevronLeft className="size-4" /> Back</Button>
        {playing ? (
          <Button size="sm" onClick={pause} data-testid="walkthrough-pause"><Pause className="size-4" /> Pause</Button>
        ) : (
          <Button size="sm" className="bg-amber-400 text-black hover:bg-amber-300" onClick={() => playFrom(idx < 0 || finished ? 0 : idx)} data-testid="walkthrough-play">
            <Play className="size-4" /> {idx < 0 ? "Start walkthrough" : finished ? "Replay" : "Resume"}
          </Button>
        )}
        <Button size="sm" variant="ghost" onClick={() => go(idx + 1)} disabled={idx >= steps.length - 1} data-testid="walkthrough-next">Next <ChevronRight className="size-4" /></Button>
        {idx >= 0 && <Button size="sm" variant="ghost" className="ml-auto text-xs" onClick={() => { pause(); setIdx(-1); onView(null); }} data-testid="walkthrough-exit">Exit</Button>}
      </div>
      <div className="mt-3 flex gap-1">
        {steps.map((_, k) => <span key={k} className={cn("h-1 flex-1 rounded-full transition-colors duration-300", k <= idx ? "bg-amber-400" : "bg-white/10")} />)}
      </div>
    </div>
  );
}
