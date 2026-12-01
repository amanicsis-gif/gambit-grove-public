import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { CalendarClock, Crown, Info, Loader2, Swords, Trophy, Users } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { errorText, useAuth } from "@/lib/auth";
import { pb } from "@/lib/pb";
import { useSeo } from "@/lib/seo";
import { HOUSES } from "@/data/academy";
import { cn } from "@/lib/utils";

interface Tournament {
  id: string;
  name: string;
  description: string;
  startsAt: string;
  minPlayers: number;
  maxPlayers: number;
  status: "registration" | "running" | "finished";
  rounds: number;
  currentRound: number;
  lowCountPlan: string;
  eligibility: string;
}

interface Entry {
  id: string;
  tournament: string;
  player: string;
  name: string;
  house: string;
  score: number;
}

interface Pairing {
  id: string;
  tournament: string;
  round: number;
  white: string;
  black: string;
  whiteName: string;
  blackName: string;
  roomCode: string;
  status: "active" | "finished" | "bye";
  result: string;
}

const s = (v: unknown) => String(v ?? "");
const n = (v: unknown) => Number(v ?? 0) || 0;

function readTournament(r: Record<string, unknown>): Tournament {
  return {
    id: s(r.id),
    name: s(r.name),
    description: s(r.description),
    startsAt: s(r.starts_at),
    minPlayers: n(r.min_players) || 4,
    maxPlayers: n(r.max_players) || 16,
    status: (s(r.status) || "registration") as Tournament["status"],
    rounds: n(r.rounds),
    currentRound: n(r.current_round),
    lowCountPlan: s(r.low_count_plan),
    eligibility: s(r.eligibility),
  };
}

function resultLabel(p: Pairing): string {
  if (p.status === "bye") return "Bye (1 point)";
  if (p.status === "active") return "In progress";
  if (p.result === "1-0") return `${p.whiteName} won`;
  if (p.result === "0-1") return `${p.blackName} won`;
  return "Draw";
}

export default function Tournaments() {
  useSeo("Graduation Tournaments", "Academy graduates compete in the Graduation Cup — a Swiss-style chess tournament played live in match rooms.");
  const { player, ready } = useAuth();
  const [list, setList] = useState<Tournament[] | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [pairings, setPairings] = useState<Pairing[]>([]);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    try {
      await pb.send("/api/tournaments/refresh", { method: "GET" });
      const ts = (await pb.collection("tournaments").getList(1, 6, { sort: "-starts_at", requestKey: null })).items.map((r) => readTournament(r as unknown as Record<string, unknown>));
      setList(ts);
      if (ts.length) {
        const filter = ts.map((t) => `tournament = "${t.id}"`).join(" || ");
        const [es, gs] = await Promise.all([
          pb.collection("tournament_entries").getFullList({ filter, sort: "-score,created", requestKey: null }),
          pb.collection("tournament_games").getFullList({ filter, sort: "round,created", expand: "white,black", requestKey: null }),
        ]);
        setEntries(
          es.map((r) => ({ id: r.id, tournament: s(r.tournament), player: s(r.player), name: s(r.name), house: s(r.house), score: n(r.score) })),
        );
        setPairings(
          gs.map((r) => {
            const ex = (r.expand ?? {}) as Record<string, { name?: string } | undefined>;
            return {
              id: r.id,
              tournament: s(r.tournament),
              round: n(r.round),
              white: s(r.white),
              black: s(r.black),
              whiteName: s(ex.white?.name) || "Player",
              blackName: s(ex.black?.name) || "Player",
              roomCode: s(r.room_code),
              status: (s(r.status) || "active") as Pairing["status"],
              result: s(r.result),
            };
          }),
        );
      }
      setFailed(false);
    } catch {
      setFailed(true);
      setList((l) => l ?? []);
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, [load]);

  const act = async (id: string, action: "register" | "withdraw") => {
    setBusy(id + action);
    try {
      await pb.send(`/api/tournaments/${id}/${action}`, { method: "POST", body: {} });
      toast.success(action === "register" ? "You're registered!" : "You've withdrawn from this tournament.");
      await load();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy("");
    }
  };

  return (
    <div>
      <section className="relative isolate overflow-hidden">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_left,rgba(245,158,11,0.18),transparent_60%),radial-gradient(ellipse_at_bottom_right,rgba(56,189,248,0.12),transparent_55%)]" />
        <div className="mx-auto max-w-[1500px] px-4 py-14 lg:px-6">
          <p className="font-mono text-xs tracking-widest text-amber-300">THE ARENA</p>
          <h1 className="mt-2 font-heading text-4xl font-bold tracking-tight text-white md:text-5xl">Graduation Tournaments</h1>
          <p className="mt-3 max-w-2xl text-slate-300">Finish the Sorting, then prove it over the board. Once enough players have registered, the cup starts by itself and every round is played live in a match room.</p>
        </div>
      </section>
      <div className="mx-auto max-w-[1500px] space-y-6 px-4 lg:px-6">
        {list === null && <div className="h-48 animate-pulse rounded-3xl bg-white/5" />}
        {failed && <p role="status" className="text-slate-300">Tournaments could not be loaded just now. Please try again in a moment.</p>}
        {list?.map((t) => {
          const es = entries.filter((e) => e.tournament === t.id);
          const ps = pairings.filter((p) => p.tournament === t.id);
          const joined = !!player && es.some((e) => e.player === player.id);
          const pct = Math.min(100, (es.length / t.minPlayers) * 100);
          const missing = Math.max(0, t.minPlayers - es.length);
          const roundPairs = ps.filter((p) => p.round === t.currentRound);
          const winner = t.status === "finished" ? es[0] : null;
          return (
            <article key={t.id} className="grid gap-6 rounded-3xl border border-white/10 bg-[#0F1420] p-6 md:p-8 lg:grid-cols-12" data-testid={`tournament-${t.id}`}>
              <div className="lg:col-span-7">
                <div className="flex flex-wrap items-center gap-2">
                  <Trophy className="size-6 text-amber-300" aria-hidden="true" />
                  <h2 className="font-heading text-2xl font-bold text-white">{t.name}</h2>
                  <Badge variant="outline" className="capitalize text-slate-100">{t.status === "registration" ? "open for registration" : t.status}</Badge>
                </div>
                <p className="mt-2 text-slate-200">{t.description}</p>
                <p className="mt-3 flex items-center gap-2 font-mono text-sm text-slate-200">
                  <CalendarClock className="size-4" aria-hidden="true" />
                  {t.status === "registration" ? "Starts " : "Started "}
                  {new Date(t.startsAt.replace(" ", "T")).toLocaleString()}
                </p>
                <p className="mt-2 text-sm text-slate-300">{t.eligibility}</p>

                {t.status === "registration" && (
                  <div className="mt-5">
                    <div className="flex justify-between text-xs text-slate-300">
                      <span><Users className="mr-1 inline size-3" aria-hidden="true" />{es.length} registered</span>
                      <span>min {t.minPlayers} · max {t.maxPlayers}</span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10">
                      <div className="h-full bg-gradient-to-r from-amber-400 to-amber-600 transition-[width] duration-500" style={{ width: `${pct}%` }} data-testid="tournament-fill-bar" />
                    </div>
                  </div>
                )}
                {t.status === "registration" && missing > 0 && (
                  <div className="mt-4 flex gap-2 rounded-xl border border-sky-400/30 bg-sky-500/10 p-3 text-sm text-sky-100" data-testid="low-count-notice">
                    <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    <span>Needs {missing} more player{missing === 1 ? "" : "s"}. {t.lowCountPlan}</span>
                  </div>
                )}

                {t.status === "running" && (
                  <div className="mt-5" data-testid="tournament-round">
                    <h3 className="text-sm font-semibold text-slate-100">Round {t.currentRound} of {t.rounds}</h3>
                    <ul className="mt-3 space-y-2">
                      {roundPairs.map((p) => {
                        const mine = !!player && (p.white === player.id || p.black === player.id);
                        return (
                          <li key={p.id} className={cn("flex flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-3 text-sm", mine ? "border border-amber-300/40 bg-amber-400/10" : "bg-white/5")}>
                            <span className="text-white">
                              {p.status === "bye" ? `${p.whiteName} — bye` : `${p.whiteName} vs ${p.blackName}`}
                              {mine && <span className="ml-2 text-xs font-semibold text-amber-200">your game</span>}
                            </span>
                            <span className="flex items-center gap-3">
                              <span className="text-xs text-slate-200">{resultLabel(p)}</span>
                              {p.status === "active" && p.roomCode && (
                                <Link to={`/room/${p.roomCode}`} className={buttonVariants({ size: "sm", variant: mine ? "default" : "outline" })} data-testid={`tournament-room-${p.roomCode}`}>
                                  {mine ? "Play" : "Watch"}
                                </Link>
                              )}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                    <p className="mt-3 text-xs text-slate-300">The next round starts as soon as every game in this one is finished. A game with no move for 24 hours is lost by the player whose turn it was.</p>
                  </div>
                )}

                {winner && (
                  <p className="mt-5 flex items-center gap-2 rounded-xl bg-amber-400/15 px-4 py-3 text-amber-100" data-testid="tournament-winner">
                    <Crown className="size-5" aria-hidden="true" /> Champion: <b>{winner.name}</b> with {winner.score} points
                  </p>
                )}

                {t.status === "registration" && (
                  <div className="mt-5 flex flex-wrap gap-2">
                    {!ready ? null : !player || player.guest ? (
                      <Link to="/sign-in?next=/tournaments" className={buttonVariants()} data-testid="tournament-signin-button">Sign in to register</Link>
                    ) : !player.house ? (
                      <Link to="/academy" className={buttonVariants({ variant: "outline" })} data-testid="tournament-sorting-button">Complete the Sorting to qualify</Link>
                    ) : joined ? (
                      <Button variant="outline" onClick={() => act(t.id, "withdraw")} disabled={!!busy} data-testid="tournament-withdraw-button">
                        {busy === t.id + "withdraw" && <Loader2 className="size-4 animate-spin" />} Withdraw
                      </Button>
                    ) : (
                      <Button className="bg-amber-400 text-black hover:bg-amber-300" onClick={() => act(t.id, "register")} disabled={!!busy || es.length >= t.maxPlayers} data-testid="tournament-register-button">
                        {busy === t.id + "register" && <Loader2 className="size-4 animate-spin" />} {es.length >= t.maxPlayers ? "Tournament full" : "Register"}
                      </Button>
                    )}
                    <Link to="/play" className={buttonVariants({ variant: "ghost" })} data-testid="tournament-practice-button">
                      <Swords className="size-4" aria-hidden="true" /> Warm up against the coach
                    </Link>
                  </div>
                )}
              </div>

              <div className="lg:col-span-5">
                <h3 className="text-sm font-semibold text-slate-100">{t.status === "registration" ? "Entrants" : "Standings"}</h3>
                <ol className="mt-3 space-y-2" data-testid="tournament-entrants">
                  {es.length === 0 && <li className="text-sm text-slate-300">No entrants yet — seats are open.</li>}
                  {es.map((e, i) => {
                    const h = HOUSES[e.house];
                    return (
                      <li key={e.id} className="flex items-center justify-between gap-2 rounded-lg bg-white/5 px-3 py-2 text-sm">
                        <span className="min-w-0 truncate text-white">
                          {i + 1}. <Link to={`/players/${e.player}`} className="hover:underline">{e.name || "Player"}</Link>
                          {player?.id === e.player && <span className="ml-2 text-xs text-amber-200">you</span>}
                        </span>
                        <span className="flex shrink-0 items-center gap-2">
                          {h && <span style={{ color: h.color }} title={h.name}><span aria-hidden="true">{h.crest}</span><span className="sr-only">{h.name}</span></span>}
                          {t.status !== "registration" && <span className="font-mono text-slate-100">{e.score}</span>}
                        </span>
                      </li>
                    );
                  })}
                  {t.status === "registration" &&
                    [...Array(missing)].map((_, i) => (
                      <li key={`open-${i}`} className="rounded-lg border border-dashed border-white/20 px-3 py-2 text-sm text-slate-300">Open seat</li>
                    ))}
                </ol>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
