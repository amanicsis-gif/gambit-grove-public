import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Chess, type Square } from "chess.js";
import { Box, Camera, Grid2x2, Hash, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useSettings, type CameraPreset } from "@/lib/settings";
import { kingInCheckSquare, threatenedSquares, MARK_COLORS, PIECE_NAMES, type Arrow } from "@/lib/chessUtil";
import type { CoachCue } from "@/lib/gestures";
import Board2D, { pieceSrc } from "./Board2D";

const Board3D = lazy(() => import("./Board3D"));

export const CAMERA_LABELS: Record<CameraPreset, string> = {
  white: "Classic (your side)",
  black: "Opponent side",
  top: "Top-down tactical",
  side: "Side view",
  cinematic: "Cinematic orbit",
};

export interface BoardStageProps {
  fen: string;
  orientation: "w" | "b";
  /** which colour the user may move: a colour, "both" (free play), or null (view-only) */
  movable: "w" | "b" | "both" | null;
  onMove: (from: string, to: string, promotion?: string) => boolean | void;
  lastMove?: [string, string] | null;
  marks?: Record<string, string>;
  arrows?: Arrow[];
  showControls?: boolean;
  /** tap on a red-outlined (threatened) piece while Threat spotlight is on */
  onThreatTap?: (sq: string) => void;
  /** the person sitting across the table in 3D: what the coach just said and whether they are thinking */
  opponent?: { cue: CoachCue | null; thinking: boolean; personaId: string };
}

function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

export default function BoardStage({ fen, orientation, movable, onMove, lastMove = null, marks = {}, arrows = [], showControls = true, onThreatTap, opponent }: BoardStageProps) {
  const { settings, update } = useSettings();
  const [selected, setSelected] = useState<string | null>(null);
  const canGL = useMemo(webglAvailable, []);
  const view = settings.view === "3d" && canGL ? "3d" : "2d";

  const game = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return null;
    }
  }, [fen]);

  const canMoveColor = (c: "w" | "b") => movable === "both" ? game?.turn() === c : movable === c && game?.turn() === c;

  const targets = useMemo(() => {
    if (!selected || !game) return [];
    return game.moves({ square: selected as Square, verbose: true }).map((m) => m.to as string);
  }, [selected, game]);

  useEffect(() => {
    // warm the promotion-picker artwork so it appears instantly
    for (const c of ["w", "b"] as const) for (const t of ["q", "r", "b", "n"]) new Image().src = pieceSrc(settings.pieceSet2d ?? "cburnett", c, t);
  }, [settings.pieceSet2d]);
  const [promo, setPromo] = useState<{ from: string; to: string; color: "w" | "b" } | null>(null);

  /** Route a from→to attempt: legal check, then promotion picker if a pawn reaches the last rank. */
  const attempt = (from: string, to: string) => {
    if (!game) return;
    const legal = game.moves({ square: from as Square, verbose: true }).filter((m) => m.to === to);
    setSelected(null);
    if (!legal.length) return;
    if (legal.some((m) => m.promotion)) {
      setPromo({ from, to, color: legal[0].color });
      return;
    }
    onMove(from, to);
  };

  const onSquare = (sq: string) => {
    if (onThreatTap && threats.includes(sq) && !(selected && targets.includes(sq))) onThreatTap(sq);
    if (!game || !movable) return;
    const piece = game.get(sq as Square);
    if (selected && targets.includes(sq)) {
      attempt(selected, sq);
      return;
    }
    if (piece && canMoveColor(piece.color)) {
      setSelected(sq === selected ? null : sq);
    } else {
      setSelected(null);
    }
  };

  const canDrag = (sq: string) => {
    if (!game || !movable || promo) return false;
    const piece = game.get(sq as Square);
    return !!piece && canMoveColor(piece.color);
  };
  const onDrop = (from: string, to: string) => {
    if (from === to) return;
    attempt(from, to);
  };
  const onDragStart = (sq: string) => setSelected(sq);

  const myColor: "w" | "b" = movable === "w" || movable === "b" ? movable : movable === "both" ? ((game?.turn() as "w" | "b") ?? orientation) : orientation;
  const threats = settings.threatSpotlight ? threatenedSquares(fen, myColor) : [];
  const threatMarks = Object.fromEntries(threats.map((t) => [t, MARK_COLORS.blunder]));
  const allMarks = { ...threatMarks, ...marks };

  const props = { fen, orientation, selected, targets, lastMove, marks: allMarks, arrows, checkSquare: kingInCheckSquare(fen), stage: opponent, onSquare, canDrag, onDrop, onDragStart, threats };

  return (
    <div className="mx-auto flex w-full max-w-[min(100%,calc(100vh-17.5rem))] flex-col gap-3">
      {showControls && (
        <div className="flex flex-wrap items-center gap-2" data-testid="board-controls">
          <div className="inline-flex rounded-lg border border-white/10 bg-[#0B0F19]/80 p-1 backdrop-blur-xl">
            <Button size="sm" variant={view === "3d" ? "default" : "ghost"} onClick={() => update({ view: "3d" })} disabled={!canGL} data-testid="view-toggle-3d" aria-pressed={view === "3d"}>
              <Box className="size-4" /> 3D
            </Button>
            <Button size="sm" variant={view === "2d" ? "default" : "ghost"} onClick={() => update({ view: "2d" })} data-testid="view-toggle-2d" aria-pressed={view === "2d"}>
              <Grid2x2 className="size-4" /> 2D
            </Button>
          </div>
          {view === "3d" && (
            <Select value={settings.camera} onValueChange={(v: string) => update({ camera: v as CameraPreset })}>
              <SelectTrigger size="sm" className="w-[175px] border-white/10 bg-[#0B0F19]/80" data-testid="camera-preset-select" aria-label="Camera view">
                <Camera className="size-4" />
                <SelectValue>{(v) => CAMERA_LABELS[v as CameraPreset]}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(CAMERA_LABELS) as CameraPreset[]).map((k) => (
                  <SelectItem key={k} value={k} data-testid={`camera-option-${k}`}>{CAMERA_LABELS[k]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Button size="sm" variant={settings.showCoords ? "secondary" : "ghost"} onClick={() => update({ showCoords: !settings.showCoords })} aria-pressed={settings.showCoords} data-testid="coords-toggle-button" title="Show coordinates">
            <Hash className="size-4" /> <span className="hidden sm:inline">Coordinates</span>
          </Button>
          <Button size="sm" variant={settings.threatSpotlight ? "destructive" : "ghost"} onClick={() => update({ threatSpotlight: !settings.threatSpotlight })} aria-pressed={settings.threatSpotlight} data-testid="threat-toggle-button" title="Highlight your pieces that are under attack">
            <ShieldAlert className="size-4" /> <span className="hidden sm:inline">Threats</span>
          </Button>
          {settings.threatSpotlight && <span className="text-xs text-red-300" data-testid="threat-count">{threats.length ? `${threats.length} of your pieces under attack${onThreatTap ? " — tap one to learn why" : ""}` : "No pieces under attack"}</span>}
          {!canGL && <span className="text-xs text-slate-400">3D unavailable on this device — using 2D.</span>}
        </div>
      )}
      <div className="relative">
      {view === "3d" ? (
        <Suspense fallback={<Board2D {...props} />}>
          <Board3D {...props} />
        </Suspense>
      ) : (
        <Board2D {...props} />
      )}
      {promo && (
        <div className="absolute inset-0 z-20 grid place-items-center rounded-xl bg-black/55 backdrop-blur-sm" data-testid="promotion-picker">
          <div className="rounded-2xl border border-amber-300/40 bg-[#0F1420] p-4 text-center shadow-2xl">
            <p className="mb-3 font-heading text-lg font-semibold text-white">Promote your pawn to…</p>
            <div className="flex gap-2">
              {(["q", "r", "b", "n"] as const).map((pt) => (
                <button key={pt} onClick={() => { const p = promo; setPromo(null); onMove(p.from, p.to, pt); }} data-testid={`promote-${pt}`} aria-label={`Promote to ${PIECE_NAMES[pt]}`} className="flex flex-col items-center gap-1 rounded-xl border border-white/10 bg-[#F0D9B5] p-2 transition-transform duration-150 hover:-translate-y-1 hover:ring-2 hover:ring-amber-400">
                  <img src={pieceSrc(settings.pieceSet2d ?? "cburnett", promo.color, pt)} alt="" className="size-14" />
                  <span className="text-xs font-semibold text-black">{PIECE_NAMES[pt]}</span>
                </button>
              ))}
            </div>
            <button onClick={() => setPromo(null)} className="mt-3 text-xs text-slate-400 hover:text-white" data-testid="promote-cancel">Cancel</button>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
