import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { piecesOf, FILES, PIECE_NAMES, type BoardRenderProps } from "@/lib/chessUtil";
import { useSettings, type BoardTheme, type PieceSet2D, type PieceStyle3D } from "@/lib/settings";
import { cn } from "@/lib/utils";

export const THEMES: Record<BoardTheme, { light: string; dark: string; accent: string; frame: string; name: string }> = {
  royal_wood: { light: "#EBD5A8", dark: "#7A4B2A", accent: "#D97706", frame: "#3B2414", name: "Royal Walnut & Maple" },
  tournament_green: { light: "#EEEED2", dark: "#769656", accent: "#F59E0B", frame: "#1F2A1A", name: "Tournament Green" },
  grandmaster_noir: { light: "#E5E1D8", dark: "#7D8BA0", accent: "#F59E0B", frame: "#141A26", name: "Marble & Slate" },
  cyber_lumina: { light: "#DCE6F2", dark: "#5B87B8", accent: "#38BDF8", frame: "#0B1324", name: "Cyber Lumina" },
};

export const PIECE_SETS: Record<PieceSet2D, string> = { cburnett: "Grove", merida: "Marble", alpha: "Tournament" };

export const PIECE_STYLE_NAMES: Record<PieceStyle3D, string> = { ivory_ebony: "Ivory & Ebony", marble_onyx: "Marble & Onyx", gold_silver: "Gold & Gunmetal" };

const PIECE_FOLDERS: Record<PieceSet2D, string> = { cburnett: "grove", merida: "marble", alpha: "tournament" };

const CODE: Record<string, string> = { k: "K", q: "Q", r: "R", b: "B", n: "N", p: "P" };

export function pieceSrc(set: PieceSet2D, color: "w" | "b", type: string) {
  return `${import.meta.env.BASE_URL}pieces/${PIECE_FOLDERS[set] ?? PIECE_FOLDERS.cburnett}/${color}${CODE[type]}.svg`;
}

function center(sq: string, orientation: "w" | "b") {
  const f = FILES.indexOf(sq[0]);
  const r = Number(sq[1]) - 1;
  const x = orientation === "w" ? f : 7 - f;
  const y = orientation === "w" ? 7 - r : r;
  return { x: x + 0.5, y: y + 0.5 };
}

/** Slides the piece from its previous square when `animId` changes. */
function useGlide(ref: React.RefObject<HTMLImageElement | null>, offset: [number, number] | null, animId: string) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !offset) return;
    el.style.transition = "none";
    el.style.transform = `translate(${(offset[0] * 100) / 0.88}%, ${(offset[1] * 100) / 0.88}%)`;
    el.getBoundingClientRect();
    const id = requestAnimationFrame(() => {
      el.style.transition = "transform 260ms cubic-bezier(0.2, 0.8, 0.2, 1)";
      el.style.transform = "";
      setTimeout(() => (el.style.transition = ""), 280);
    });
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animId]);
}

function GlideImg({ offset, animId, ...rest }: React.ImgHTMLAttributes<HTMLImageElement> & { offset: [number, number] | null; animId: string }) {
  const ref = useRef<HTMLImageElement>(null);
  useGlide(ref, offset, animId);
  return <img ref={ref} {...rest} />;
}

export default function Board2D(p: BoardRenderProps) {
  const { settings } = useSettings();
  const t = THEMES[settings.theme] ?? THEMES.royal_wood;
  const set = settings.pieceSet2d ?? "cburnett";
  const pieces = new Map(piecesOf(p.fen).map((x) => [x.square as string, x]));
  const ranks = p.orientation === "w" ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const files = p.orientation === "w" ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];
  const coords = settings.showCoords;
  const boardRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{ from: string; x: number; y: number; moved: boolean; src: string } | null>(null);
  const dragRef = useRef(drag);
  dragRef.current = drag;
  const suppressClick = useRef(false);
  const lastDrop = useRef<string | null>(null);
  const disp = (sq: string) => {
    const f = FILES.indexOf(sq[0]);
    const r = Number(sq[1]) - 1;
    return p.orientation === "w" ? [f, 7 - r] : [7 - f, r];
  };
  const glideFor = (sq: string): [number, number] | null => {
    if (p.lastMove && lastDrop.current && p.lastMove[1] !== lastDrop.current) lastDrop.current = null;
    if (settings.reducedMotion || !p.lastMove || p.lastMove[1] !== sq || lastDrop.current === sq) return null;
    const [fx, fy] = disp(p.lastMove[0]);
    const [tx, ty] = disp(sq);
    return [fx - tx, fy - ty];
  };

  useEffect(() => {
    if (!drag) return;
    const move = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const moved = d.moved || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 5;
      if (moved && !d.moved) p.onDragStart(d.from);
      setDrag({ ...d, x: e.clientX, y: e.clientY, moved });
    };
    const up = (e: PointerEvent) => {
      const d = dragRef.current;
      setDrag(null);
      if (!d?.moved) return;
      suppressClick.current = true;
      setTimeout(() => (suppressClick.current = false), 50);
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-square]");
      const to = el?.getAttribute("data-square");
      if (to && to !== d.from) {
        lastDrop.current = to;
        p.onDrop(d.from, to);
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up, { once: true });
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!drag]);

  const sqSize = (boardRef.current?.clientWidth ?? 480) / 8;
  const label = "flex items-center justify-center font-mono text-[11px] font-bold uppercase text-amber-100/90 sm:text-xs";

  return (
    <div className={cn("relative w-full select-none rounded-xl shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8)] ring-1 ring-white/10", coords ? "p-5 sm:p-6" : "p-1.5")} style={{ background: t.frame }} data-testid="board-2d">
      {coords && (
        <>
          <div className="absolute inset-x-5 top-0 grid h-5 grid-cols-8 sm:inset-x-6 sm:h-6" data-testid="coords-top">{files.map((f) => <span key={f} className={label}>{FILES[f]}</span>)}</div>
          <div className="absolute inset-x-5 bottom-0 grid h-5 grid-cols-8 sm:inset-x-6 sm:h-6" data-testid="coords-bottom">{files.map((f) => <span key={f} className={label} data-testid={`coord-file-${FILES[f]}`}>{FILES[f]}</span>)}</div>
          <div className="absolute inset-y-5 left-0 grid w-5 grid-rows-8 sm:inset-y-6 sm:w-6" data-testid="coords-left">{ranks.map((r) => <span key={r} className={label} data-testid={`coord-rank-${r + 1}`}>{r + 1}</span>)}</div>
          <div className="absolute inset-y-5 right-0 grid w-5 grid-rows-8 sm:inset-y-6 sm:w-6" data-testid="coords-right">{ranks.map((r) => <span key={r} className={label}>{r + 1}</span>)}</div>
        </>
      )}
      <div ref={boardRef} className="relative aspect-square w-full overflow-hidden rounded-sm" role="grid" aria-label="Chess board">
        <div className="grid h-full w-full grid-cols-8 grid-rows-8">
          {ranks.map((r) =>
            files.map((f) => {
              const sq = `${FILES[f]}${r + 1}`;
              const isLight = (f + r) % 2 === 1;
              const piece = pieces.get(sq);
              const isTarget = p.targets.includes(sq);
              const isSel = p.selected === sq;
              const isLast = p.lastMove?.includes(sq);
              const mark = p.marks[sq];
              return (
                <button
                  key={sq}
                  type="button"
                  data-testid={`square-${sq}`}
                  data-square={sq}
                  aria-label={`${sq}${piece ? ` ${piece.color === "w" ? "white" : "black"} ${PIECE_NAMES[piece.type]}` : ""}`}
                  onClick={() => {
                    if (suppressClick.current) return;
                    p.onSquare(sq);
                  }}
                  className="relative flex items-center justify-center focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-sky-400"
                  style={{ background: isLight ? t.light : t.dark }}
                >
                  {isLast && <span className="absolute inset-0" style={{ background: "rgba(250,204,21,0.38)" }} />}
                  {mark && <span className="absolute inset-0" style={{ background: mark }} />}
                  {p.checkSquare === sq && <span className="absolute inset-0 bg-[radial-gradient(circle,rgba(239,68,68,0.95),transparent_72%)]" />}
                  {isSel && <span className="absolute inset-0 ring-4 ring-inset ring-amber-400" />}
                  {piece && (
                    <GlideImg
                      offset={glideFor(sq)}
                      animId={p.fen}
                      src={pieceSrc(set, piece.color, piece.type)}
                      alt=""
                      draggable={false}
                      data-testid={`piece-${sq}`}
                      onPointerDown={(e) => {
                        if (!p.canDrag(sq) || e.button > 0) return;
                        setDrag({ from: sq, x: e.clientX, y: e.clientY, moved: false, src: pieceSrc(set, piece.color, piece.type) });
                      }}
                      style={{ touchAction: p.canDrag(sq) ? "none" : undefined }}
                      className={cn("relative z-[1] h-[88%] w-[88%] drop-shadow-[0_3px_3px_rgba(0,0,0,0.45)] transition-transform duration-150", p.canDrag(sq) && "cursor-grab", isSel && "-translate-y-1 scale-110", drag?.moved && drag.from === sq && "opacity-25")}
                    />
                  )}
                  {p.threats.includes(sq) && <span className="pointer-events-none absolute inset-0 z-[2] ring-[3px] ring-inset ring-red-500" data-testid={`threat-${sq}`} />}
                  {isTarget && <span className={cn("absolute z-[2] rounded-full", piece ? "inset-0.5 ring-4 ring-amber-500/80" : "h-[28%] w-[28%] bg-black/30")} />}
                </button>
              );
            }),
          )}
        </div>
        {drag?.moved && (
          <img src={drag.src} alt="" className="pointer-events-none fixed z-50 drop-shadow-[0_10px_12px_rgba(0,0,0,0.6)]" style={{ left: drag.x - sqSize / 2, top: drag.y - sqSize / 2, width: sqSize, height: sqSize }} data-testid="drag-ghost" />
        )}
        {p.arrows.length > 0 && (
          <svg viewBox="0 0 8 8" className="pointer-events-none absolute inset-0 z-[3] h-full w-full" data-testid="board-arrows">
            <defs>
              {p.arrows.map((a, i) => (
                <marker key={i} id={`ah-${i}`} markerWidth="3" markerHeight="3" refX="1.5" refY="1.5" orient="auto">
                  <path d="M0,0 L3,1.5 L0,3 z" fill={a.color} />
                </marker>
              ))}
            </defs>
            {p.arrows.map((a, i) => {
              const s = center(a.from, p.orientation);
              const e = center(a.to, p.orientation);
              return <line key={i} x1={s.x} y1={s.y} x2={e.x} y2={e.y} stroke={a.color} strokeWidth={0.17} strokeLinecap="round" markerEnd={`url(#ah-${i})`} opacity={0.88} data-testid={`arrow-${a.from}-${a.to}`} />;
            })}
          </svg>
        )}
      </div>
    </div>
  );
}
