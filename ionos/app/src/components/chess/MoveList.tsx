import { cn } from "@/lib/utils";
import type { MoveClass } from "@/lib/chessUtil";
import { formatEval } from "@/lib/engine";

export interface MoveRecord {
  san: string;
  from: string;
  to: string;
  fenAfter: string;
  by: "user" | "engine" | "free";
  cls?: MoveClass;
  loss?: number;
  bestSan?: string;
}

const DOT: Record<MoveClass, string> = { best: "bg-emerald-400", good: "bg-sky-400", inaccuracy: "bg-amber-400", blunder: "bg-red-400" };

export function MoveList({ moves, viewPly, onSelect, onExplain, className }: { moves: MoveRecord[]; viewPly: number | null; onSelect: (ply: number | null) => void; onExplain?: (ply: number) => void; className?: string }) {
  const rows: [MoveRecord, MoveRecord | undefined, number][] = [];
  for (let i = 0; i < moves.length; i += 2) rows.push([moves[i], moves[i + 1], i]);
  const active = viewPly ?? moves.length;
  return (
    <div className={cn("overflow-y-auto rounded-xl border border-white/10 bg-[#0F1420] p-2 font-mono text-sm", className ?? "max-h-56")} data-testid="move-list">
      {moves.length === 0 && <p className="p-2 text-xs text-slate-400">No moves yet — make your first move.</p>}
      <ol className="grid grid-cols-[2.2rem_1fr_1fr] gap-x-1 gap-y-0.5">
        {rows.map(([a, b, i]) => (
          <li key={i} className="contents">
            <span className="py-1 text-slate-500">{i / 2 + 1}.</span>
            {[a, b].map((m, j) =>
              m ? (
                <div key={j} className={cn("group flex items-center rounded transition-colors duration-150 hover:bg-white/10", active === i + j + 1 && "bg-amber-400/20 text-amber-100")}>
                  <button onClick={() => onSelect(i + j + 1 === moves.length ? null : i + j + 1)} data-testid={`move-ply-${i + j + 1}`} className="flex flex-1 items-center gap-1.5 px-1.5 py-1 text-left">
                    {m.cls && <span className={cn("size-2 rounded-full", DOT[m.cls])} aria-label={m.cls} />}
                    {m.san}
                  </button>
                  {onExplain && (
                    <button onClick={() => onExplain(i + j + 1)} title="Explain that move" aria-label={`Explain move ${m.san}`} data-testid={`explain-move-${i + j + 1}`} className="mr-1 rounded px-1 text-[10px] font-sans font-semibold text-sky-300 opacity-70 transition-opacity duration-150 hover:bg-sky-400/20 hover:opacity-100">
                      Explain
                    </button>
                  )}
                </div>
              ) : (
                <span key={j} />
              ),
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

export function EvalBar({ score, flip }: { score: number; flip: boolean }) {
  const clamped = Math.max(-1000, Math.min(1000, score));
  const whitePct = 50 + (clamped / 1000) * 50;
  return (
    <div className={cn("relative flex w-3 overflow-hidden rounded-full bg-[#0B0F19] ring-1 ring-white/10", flip ? "flex-col" : "flex-col-reverse")} data-testid="eval-bar" aria-label={`Evaluation ${formatEval(score)}`}>
      <div className="bg-slate-100 transition-[height] duration-500 ease-out" style={{ height: `${whitePct}%` }} />
    </div>
  );
}
