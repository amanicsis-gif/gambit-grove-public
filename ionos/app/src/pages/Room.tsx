import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { Chess } from "chess.js";
import { Copy, Flag, Loader2, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import BoardStage from "@/components/chess/BoardStage";
import PlayerGate from "@/components/auth/PlayerGate";
import { errorText, useAuth } from "@/lib/auth";
import { pb } from "@/lib/pb";
import { fetchRoom, joinRoom, moveInRoom, resignRoom, toRoom, type RoomData } from "@/lib/rooms";
import { useSettings } from "@/lib/settings";
import { useSeo } from "@/lib/seo";
import { playSound } from "@/lib/audio";

function RoomView({ code }: { code: string }) {
  const navigate = useNavigate();
  const { player } = useAuth();
  const me = player!;
  const { settings } = useSettings();
  const [room, setRoom] = useState<RoomData | null>(null);
  const [missing, setMissing] = useState(false);
  const [live, setLive] = useState(false);
  const [busy, setBusy] = useState(false);
  const lastPush = useRef(0);
  const roomRef = useRef<RoomData | null>(null);
  const soundsRef = useRef(settings.sounds);
  soundsRef.current = settings.sounds;

  const apply = useCallback((next: RoomData, pushed = false) => {
    const prev = roomRef.current;
    if (prev && next.moves.length > prev.moves.length && soundsRef.current) playSound("move");
    // Ignore an older picture of the game (a slow poll arriving after a newer push).
    if (prev && prev.id === next.id && next.moves.length < prev.moves.length && next.status === prev.status) return;
    roomRef.current = next;
    setRoom(next);
    if (pushed) {
      lastPush.current = Date.now();
      setLive(true);
    }
  }, []);

  // First load, then live updates, with a quiet poll as a safety net.
  useEffect(() => {
    let alive = true;
    let unsub: (() => void) | null = null;
    fetchRoom(code)
      .then((r) => {
        if (!alive) return;
        apply(r);
        pb.collection("rooms")
          .subscribe(r.id, (e) => {
            if (e.action === "delete") {
              setMissing(true);
              return;
            }
            apply(toRoom(e.record as unknown as Record<string, unknown>), true);
          })
          .then((u) => {
            if (!alive) u();
            else unsub = u;
          })
          .catch(() => undefined);
      })
      .catch(() => alive && setMissing(true));
    const poll = setInterval(() => {
      if (Date.now() - lastPush.current < 8000) return;
      if (roomRef.current?.status === "finished") return;
      setLive(false);
      fetchRoom(code).then((r) => alive && apply(r)).catch(() => alive && setMissing(true));
    }, 2000);
    return () => {
      alive = false;
      clearInterval(poll);
      unsub?.();
    };
  }, [code, apply]);

  const seat: "w" | "b" | null = room ? (room.whitePlayer === me.id ? "w" : room.blackPlayer === me.id ? "b" : null) : null;
  const game = useMemo(() => (room ? new Chess(room.fen) : null), [room]);
  const lastMove = useMemo<[string, string] | null>(() => {
    if (!room?.moves.length) return null;
    try {
      const g = new Chess();
      for (const m of room.moves) g.move(m);
      const h = g.history({ verbose: true });
      const l = h[h.length - 1];
      return [l.from, l.to];
    } catch {
      return null;
    }
  }, [room?.moves]);

  const link = `${window.location.origin}${window.location.pathname}`;
  const myTurn = !!(room && seat && room.status === "active" && game?.turn() === seat);
  const openSeat = !!room && room.status === "waiting" && (!room.whitePlayer || !room.blackPlayer) && !seat;
  const host = room ? room.whiteName || room.blackName : "";

  const accept = async () => {
    setBusy(true);
    try {
      apply(await joinRoom(code));
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const onMove = (from: string, to: string, promotion = "q") => {
    if (!game || !myTurn || !room) return false;
    const g = new Chess(game.fen());
    let mv;
    try {
      mv = g.move({ from, to, promotion });
    } catch {
      return false;
    }
    if (settings.sounds) playSound(mv.captured ? "capture" : "move");
    const before = room;
    apply({ ...room, fen: g.fen(), moves: [...room.moves, mv.san] });
    moveInRoom(code, `${mv.from}${mv.to}${mv.promotion ?? ""}`)
      .then((r) => apply(r))
      .catch((e) => {
        toast.error(errorText(e));
        roomRef.current = before;
        fetchRoom(code).then((r) => apply(r)).catch(() => undefined);
      });
    return true;
  };

  const resign = async () => {
    if (!window.confirm(room?.status === "waiting" ? "Close this room?" : "Resign this game?")) return;
    try {
      const r = await resignRoom(code);
      if (r) apply(r);
      else navigate("/multiplayer");
    } catch (e) {
      toast.error(errorText(e));
    }
  };

  const copy = () => {
    navigator.clipboard?.writeText(link).then(() => toast.success("Challenge link copied"), () => toast.info(link));
  };

  const resultText = room?.result
    ? `${room.result === "1-0" ? "White wins" : room.result === "0-1" ? "Black wins" : "Draw"} · ${room.reason}`
    : null;
  const iWon = !!room && !!seat && ((room.result === "1-0" && seat === "w") || (room.result === "0-1" && seat === "b"));

  if (missing)
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <div className="rounded-2xl border border-white/10 bg-[#0F1420] p-10">
          <h1 className="font-heading text-2xl text-white">Room not found</h1>
          <p className="mt-2 text-slate-300">The link may be wrong, or the room was closed.</p>
          <Link to="/multiplayer" className={buttonVariants({ variant: "outline" }) + " mt-6"}>Back to the lounge</Link>
        </div>
      </div>
    );

  return (
    <div className="mx-auto grid max-w-[1400px] gap-6 px-4 py-8 lg:grid-cols-12 lg:px-6">
      <section className="lg:col-span-8">
        {!room ? (
          <div className="grid aspect-square max-h-[80vh] place-items-center rounded-2xl border border-white/10 bg-[#0F1420]"><Loader2 className="size-8 animate-spin text-amber-300" /></div>
        ) : (
          <BoardStage fen={room.fen} orientation={seat ?? "w"} movable={myTurn ? seat : null} onMove={onMove} lastMove={lastMove} />
        )}
      </section>
      <aside className="flex flex-col gap-4 lg:col-span-4">
        <div className="rounded-2xl border border-white/10 bg-[#0F1420] p-5" data-testid="room-info">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="font-heading text-xl font-semibold text-white">Room <span className="font-mono text-amber-300">{code}</span></h1>
            <span className="flex items-center gap-2">
              <span className={live ? "flex items-center gap-1 text-[11px] text-emerald-300" : "flex items-center gap-1 text-[11px] text-slate-300"} data-testid="room-live-indicator">
                <span className={live ? "size-2 animate-pulse rounded-full bg-emerald-400" : "size-2 rounded-full bg-slate-400"} /> {live ? "Live" : "Syncing"}
              </span>
              <Badge variant="outline" data-testid="room-status">{room?.status ?? "…"}</Badge>
            </span>
          </div>
          <div className="mt-4 space-y-2 text-sm">
            <p className="flex justify-between gap-3"><span className="text-slate-300">♔ White</span><span className="text-white" data-testid="room-white-player">{room?.whiteName || "waiting…"}{seat === "w" ? " (you)" : ""}</span></p>
            <p className="flex justify-between gap-3"><span className="text-slate-300">♚ Black</span><span className="text-white" data-testid="room-black-player">{room?.blackName || "waiting…"}{seat === "b" ? " (you)" : ""}</span></p>
          </div>
          {room?.tournament && <p className="mt-3 text-xs text-amber-200">This is a tournament game — <Link to="/tournaments" className="underline">see the standings</Link>.</p>}
          {resultText && <p className="mt-4 rounded-lg bg-amber-400/15 px-3 py-2 text-sm text-amber-100" role="status" data-testid="room-result">{resultText}{seat ? (iWon ? " — well played, you won!" : room?.result === "1/2-1/2" ? "" : " — better luck next time.") : ""}</p>}
          {room?.status === "active" && seat && <p className="mt-4 text-sm text-slate-200" role="status" data-testid="room-turn">{myTurn ? "Your move." : "Waiting for your opponent…"}</p>}
          {room && !seat && !openSeat && <p className="mt-4 text-sm text-slate-300">You're watching this game.</p>}
        </div>

        {seat && room?.status === "waiting" && (
          <div className="rounded-2xl border border-sky-400/30 bg-sky-500/10 p-5" data-testid="share-link-card">
            <p className="flex items-center gap-2 text-sm font-medium text-sky-100"><Share2 className="size-4" /> Send this link to your opponent</p>
            <p className="mt-2 break-all font-mono text-xs text-sky-100" data-testid="room-share-link">{link}</p>
            <Button size="sm" className="mt-3" onClick={copy} data-testid="copy-room-link-button"><Copy className="size-4" /> Copy link</Button>
          </div>
        )}

        {openSeat && (
          <div className="rounded-2xl border border-amber-300/30 bg-amber-400/10 p-5" data-testid="join-room-card">
            <p className="text-sm text-amber-100">{host || "Someone"} challenged you!</p>
            <Button className="mt-3 w-full bg-amber-400 text-black hover:bg-amber-300" onClick={accept} disabled={busy} data-testid="accept-challenge-button">
              {busy ? <Loader2 className="size-4 animate-spin" /> : null} Accept challenge
            </Button>
          </div>
        )}

        <div className="rounded-2xl border border-white/10 bg-[#0F1420] p-4 font-mono text-sm" data-testid="room-moves">
          {room?.moves.length ? room.moves.map((m, i) => <span key={i} className="mr-2 inline-block">{i % 2 === 0 && <span className="text-slate-300">{i / 2 + 1}.</span>} {m}</span>) : <span className="text-slate-300">No moves yet.</span>}
        </div>
        {seat && room && room.status !== "finished" && (
          <Button variant="ghost" className="text-red-300" onClick={resign} data-testid="room-resign-button"><Flag className="size-4" /> {room.status === "waiting" ? "Close room" : "Resign"}</Button>
        )}
        {room?.status === "finished" && <Link to="/multiplayer" className={buttonVariants({ variant: "outline" })}>Back to the lounge</Link>}
      </aside>
    </div>
  );
}

export default function RoomPage() {
  const { code = "" } = useParams();
  useSeo("Chess Challenge Room", "Join this chess challenge and play live in Gambit Grove.", { noindex: true });
  return (
    <PlayerGate title="Join this game">
      <RoomView key={code} code={code} />
    </PlayerGate>
  );
}
