import { useEffect, useState } from "react";
import { Link } from "react-router";
import { LogOut, Pencil, Swords } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ACHIEVEMENTS, ALL_ITEMS, HOUSES } from "@/data/academy";
import { errorText, useAuth, type Player } from "@/lib/auth";
import { pb } from "@/lib/pb";
import { academyXp, earnedAchievements, type SavedGame } from "@/lib/stats";
import { useSeo } from "@/lib/seo";
import { cn } from "@/lib/utils";

interface DossierProps {
  name: string;
  avatar: string;
  house: string;
  rating: number;
  xp: number;
  level: string;
  stats: { label: string; value: number | string }[];
  achievements: string[];
}

export function Dossier({ name, avatar, house, rating, xp, level, stats, achievements }: DossierProps) {
  const h = house ? HOUSES[house] : null;
  return (
    <section className="grid gap-6 rounded-3xl border border-white/10 bg-gradient-to-br from-[#151C2C] to-[#0B0F19] p-6 md:p-8 lg:grid-cols-12" data-testid="player-dossier">
      <div className="flex items-center gap-5 lg:col-span-6">
        {avatar ? <img src={avatar} alt="" className="size-20 rounded-2xl object-cover ring-2 ring-amber-300/40" /> : <div className="grid size-20 place-items-center rounded-2xl bg-white/5 text-4xl" aria-hidden="true">♟</div>}
        <div className="min-w-0">
          <h1 className="break-words font-heading text-3xl font-bold tracking-tight text-white" data-testid="profile-name">{name || "Unnamed player"}</h1>
          <p className="text-sm font-medium" style={{ color: h?.color ?? "#CBD5E1" }} data-testid="profile-house">{h ? `${h.crest} ${h.name}` : "Not yet sorted"}</p>
          {level && <p className="text-xs uppercase tracking-wider text-slate-300">{level}</p>}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:col-span-6">
        <div className="rounded-xl bg-white/5 p-3 text-center"><div className="font-mono text-2xl text-amber-300" data-testid="profile-rating">{rating}</div><div className="text-xs text-slate-300">rating</div></div>
        <div className="rounded-xl bg-white/5 p-3 text-center"><div className="font-mono text-2xl text-white" data-testid="profile-xp">{xp}</div><div className="text-xs text-slate-300">XP</div></div>
        {stats.map((s) => (
          <div key={s.label} className="rounded-xl bg-white/5 p-3 text-center"><div className="font-mono text-2xl text-white">{s.value}</div><div className="text-xs text-slate-300">{s.label}</div></div>
        ))}
      </div>
      <div className="lg:col-span-12">
        <h2 className="text-sm font-semibold text-slate-100">Achievements</h2>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4" data-testid="profile-achievements">
          {Object.entries(ACHIEVEMENTS).map(([id, a]) => {
            const has = achievements.includes(id);
            return (
              <li key={id} className={cn("rounded-xl border p-3", has ? "border-amber-300/40 bg-amber-400/10" : "border-white/10")} data-testid={`achievement-${id}`}>
                <p className={cn("text-sm font-medium", has ? "text-amber-100" : "text-slate-300")}>{has ? "★ " : "☆ "}{a.label}{has ? "" : " (locked)"}</p>
                <p className="text-xs text-slate-300">{a.desc}</p>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

export function SignedOutCard() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center" data-testid="profile-signed-out">
      <div className="text-6xl text-amber-300" aria-hidden="true">♚</div>
      <h1 className="mt-4 font-heading text-3xl font-bold text-white">Your player dossier awaits</h1>
      <p className="mt-3 text-slate-300">Sign in to keep your rating, House, Academy progress, achievements, games and friends.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link to="/sign-in?next=/profile" className={buttonVariants()} data-testid="profile-signin-button">Sign in</Link>
        <Link to="/sign-up?next=/profile" className={buttonVariants({ variant: "outline" })}>Create an account</Link>
        <Link to="/play" className={buttonVariants({ variant: "ghost" })}>Play as guest</Link>
      </div>
    </div>
  );
}

export default function ProfilePage() {
  useSeo("Your profile", "Your Gambit Grove player profile: rating, House, achievements and saved games.", { noindex: true });
  const { player, ready, updatePlayer, signOut } = useAuth();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [games, setGames] = useState<SavedGame[] | null>(null);
  const [friendCount, setFriendCount] = useState(0);

  useEffect(() => {
    if (!player) return;
    const c = new AbortController();
    pb.collection("saved_games")
      .getList(1, 30, { sort: "-created", requestKey: null, signal: c.signal })
      .then((r) => setGames(r.items as unknown as SavedGame[]))
      .catch(() => setGames([]));
    pb.collection("friends")
      .getList(1, 1, { requestKey: null, signal: c.signal })
      .then((r) => setFriendCount(r.totalItems))
      .catch(() => undefined);
    return () => c.abort();
  }, [player?.id]);

  if (!ready) return <div className="mx-auto max-w-[1500px] px-4 py-8"><div className="h-64 animate-pulse rounded-3xl bg-white/5" /></div>;
  if (!player) return <SignedOutCard />;

  const p: Player = player;
  const lessonsDone = ALL_ITEMS.filter((i) => (p.completed ?? []).includes(i.id)).length;
  const xp = academyXp(p);
  const badges = earnedAchievements(p, games ?? []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await updatePlayer({ name: name.trim().slice(0, 40) });
      setEditing(false);
      toast.success("Name updated");
    } catch (er) {
      toast.error(errorText(er));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1500px] space-y-6 px-4 py-8 lg:px-6">
      <Dossier
        name={p.name}
        avatar={p.avatar_url}
        house={p.house}
        rating={p.rating}
        xp={xp}
        level={p.level}
        stats={[
          { label: "match games", value: p.games_played },
          { label: "W / L / D", value: `${p.wins}/${p.losses}/${p.draws}` },
          { label: "Academy items", value: lessonsDone },
          { label: "friends", value: friendCount },
        ]}
        achievements={badges}
      />

      {p.guest && (
        <p className="rounded-2xl border border-amber-300/30 bg-amber-400/10 p-4 text-sm text-amber-100">
          You are playing as a guest. <Link to="/sign-up?next=/profile" className="font-semibold underline">Create an account</Link> to keep your progress on any device.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {editing ? (
          <form className="flex flex-wrap items-end gap-2" onSubmit={save}>
            <div className="space-y-1.5">
              <Label htmlFor="profile-name-input">Display name</Label>
              <Input id="profile-name-input" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} data-testid="profile-name-input" />
            </div>
            <Button type="submit" disabled={!name.trim() || busy} data-testid="profile-name-save">Save</Button>
            <Button type="button" variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
          </form>
        ) : (
          <Button variant="outline" onClick={() => { setName(p.name); setEditing(true); }} data-testid="profile-edit-name-button"><Pencil className="size-4" /> Edit display name</Button>
        )}
        <Link to={`/players/${p.id}`} className={buttonVariants({ variant: "ghost" })} data-testid="public-profile-link">View public profile</Link>
        <Button variant="ghost" onClick={signOut} data-testid="profile-signout-button"><LogOut className="size-4" /> Sign out</Button>
      </div>

      <section className="rounded-3xl border border-white/10 bg-[#0F1420] p-6">
        <h2 className="font-heading text-xl font-semibold text-white">Recent games against the coach</h2>
        {games && games.length === 0 ? (
          <p className="mt-3 text-sm text-slate-300">No saved games yet. <Link to="/play" className="text-sky-300 underline"><Swords className="inline size-3" /> Play the engine</Link> and finished games appear here.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <Table data-testid="games-table">
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Result</TableHead><TableHead>Level</TableHead><TableHead>Colour</TableHead><TableHead>Accuracy</TableHead></TableRow></TableHeader>
              <TableBody>
                {(games ?? []).map((g) => (
                  <TableRow key={g.id}>
                    <TableCell className="font-mono text-xs">{new Date(g.created.replace(" ", "T")).toLocaleDateString()}</TableCell>
                    <TableCell className={cn("capitalize", g.result === "win" ? "text-emerald-300" : g.result === "loss" ? "text-red-300" : "text-slate-200")}>{g.result}{g.endgame_converted ? " ♚" : ""}</TableCell>
                    <TableCell>{g.difficulty}</TableCell>
                    <TableCell>{g.color === "w" ? "White" : "Black"}</TableCell>
                    <TableCell className="font-mono">{g.accuracy ? `${g.accuracy}%` : "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>
    </div>
  );
}
