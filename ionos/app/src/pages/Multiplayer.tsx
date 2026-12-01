import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { Copy, Globe, Link2, Loader2, Mail, Swords, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import PlayerGate from "@/components/auth/PlayerGate";
import { errorText, useAuth } from "@/lib/auth";
import { pb } from "@/lib/pb";
import { createRoom, toRoom, type RoomData } from "@/lib/rooms";
import { useSeo } from "@/lib/seo";

const COLOR_LABEL: Record<string, string> = { white: "I play White", black: "I play Black", random: "Random colour" };

interface FriendRow {
  id: string;
  friendId: string;
  name: string;
}

function Lounge() {
  const navigate = useNavigate();
  const { player } = useAuth();
  const me = player!;
  const [color, setColor] = useState("white");
  const [isPublic, setIsPublic] = useState(false);
  const [creating, setCreating] = useState(false);
  const [code, setCode] = useState("");
  const [open, setOpen] = useState<RoomData[] | null>(null);
  const [mine, setMine] = useState<RoomData[]>([]);
  const [friends, setFriends] = useState<FriendRow[] | null>(null);
  const [inviteUrl, setInviteUrl] = useState("");
  const [inviting, setInviting] = useState(false);

  const loadRooms = useCallback(async () => {
    try {
      const list = await pb.collection("rooms").getList(1, 30, { filter: 'status = "waiting"', sort: "-created", requestKey: null });
      const all = list.items.map((r) => toRoom(r as unknown as Record<string, unknown>));
      setMine(all.filter((r) => r.challengeTo === me.id));
      setOpen(all.filter((r) => r.isPublic && r.whitePlayer !== me.id && r.blackPlayer !== me.id).slice(0, 12));
    } catch {
      setOpen([]);
    }
  }, [me.id]);

  useEffect(() => {
    loadRooms();
    const t = setInterval(loadRooms, 5000);
    return () => clearInterval(t);
  }, [loadRooms]);

  useEffect(() => {
    if (me.guest) return;
    pb.collection("friends")
      .getFullList({ expand: "friend", sort: "-created", requestKey: null })
      .then((rows) =>
        setFriends(
          rows.map((r) => {
            const f = (r.expand as { friend?: { id: string; name?: string } } | undefined)?.friend;
            return { id: r.id, friendId: String(r.friend), name: f?.name || "Player" };
          }),
        ),
      )
      .catch(() => setFriends([]));
  }, [me.guest, me.id]);

  const create = async (opts: { challengeTo?: string } = {}) => {
    setCreating(true);
    try {
      const room = await createRoom({ color, isPublic: opts.challengeTo ? false : isPublic, challengeTo: opts.challengeTo });
      navigate(`/room/${room.code}`);
    } catch (e) {
      toast.error(errorText(e));
      setCreating(false);
    }
  };

  const invite = async () => {
    setInviting(true);
    try {
      const inv = await pb.send("/api/invites", { method: "POST", body: {} });
      const url = `${window.location.origin}/invite/${inv.code}`;
      setInviteUrl(url);
      navigator.clipboard?.writeText(url).then(() => toast.success("Friend invite link copied"), () => toast.info("Your invite link is ready below."));
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setInviting(false);
    }
  };

  const joinByCode = () => {
    const c = code.trim().split("/").pop();
    if (c) navigate(`/room/${c}`);
  };

  return (
    <div className="mx-auto max-w-[1500px] px-4 py-8 lg:px-6">
      <h1 className="font-heading text-4xl font-bold tracking-tight text-white md:text-5xl">The Match Lounge</h1>
      <p className="mt-2 max-w-2xl text-slate-300">Create a challenge, share the link, and play live. Moves appear on both boards within a moment, and every move is checked against the rules.</p>

      {mine.length > 0 && (
        <section className="mt-6 rounded-3xl border border-amber-300/30 bg-amber-400/10 p-5" aria-labelledby="for-you">
          <h2 id="for-you" className="font-heading text-lg font-semibold text-amber-100">Challenges for you</h2>
          <ul className="mt-3 space-y-2">
            {mine.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 rounded-xl bg-black/25 px-4 py-3">
                <span className="text-sm text-white">{r.whiteName || r.blackName} challenged you</span>
                <Link to={`/room/${r.code}`} className={buttonVariants({ size: "sm" })}>Accept</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-12">
        <section className="rounded-3xl border border-white/10 bg-[#0F1420] p-6 lg:col-span-5" data-testid="create-challenge-card" aria-labelledby="new-challenge">
          <h2 id="new-challenge" className="flex items-center gap-2 font-heading text-xl font-semibold text-white"><Swords className="size-5 text-amber-300" aria-hidden="true" /> New challenge</h2>
          <div className="mt-5 space-y-4">
            <p className="text-sm text-slate-200">Playing as <b className="text-white">{me.name || "Player"}</b>{me.guest ? " (guest)" : ""}</p>
            <div className="space-y-1.5">
              <Label htmlFor="mp-color">Colour</Label>
              <Select value={color} onValueChange={(v: string) => setColor(v)}>
                <SelectTrigger id="mp-color" className="w-full" data-testid="challenge-color-select"><SelectValue>{(v) => COLOR_LABEL[v as string]}</SelectValue></SelectTrigger>
                <SelectContent>
                  {Object.entries(COLOR_LABEL).map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-200">
              <Checkbox checked={isPublic} onCheckedChange={(c) => setIsPublic(!!c)} data-testid="challenge-public-checkbox" />
              List in open rooms so anyone can join
            </label>
            <Button className="w-full bg-amber-400 text-black hover:bg-amber-300" disabled={creating} onClick={() => create()} data-testid="create-challenge-button">
              {creating ? <Loader2 className="size-4 animate-spin" /> : <Link2 className="size-4" />} Create room &amp; get link
            </Button>
          </div>
          <div className="mt-6 border-t border-white/10 pt-5">
            <Label htmlFor="join-code">Have a room code or link?</Label>
            <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); joinByCode(); }}>
              <Input id="join-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="e.g. k3m9xq2a" data-testid="join-code-input" />
              <Button type="submit" variant="outline" data-testid="join-code-button">Join</Button>
            </form>
          </div>
        </section>

        <section className="space-y-6 lg:col-span-7">
          <div className="rounded-3xl border border-white/10 bg-[#0F1420] p-6" data-testid="open-rooms-card" aria-labelledby="open-rooms">
            <h2 id="open-rooms" className="flex items-center gap-2 font-heading text-xl font-semibold text-white"><Globe className="size-5 text-sky-300" aria-hidden="true" /> Open rooms</h2>
            <div className="mt-4 space-y-2">
              {open === null && <div className="h-14 animate-pulse rounded-xl bg-white/5" />}
              {open?.length === 0 && <p className="text-sm text-slate-300" data-testid="no-open-rooms">No open rooms right now. Be the first to create one, or invite a friend directly.</p>}
              {open?.map((r) => (
                <div key={r.id} className="flex items-center justify-between gap-3 rounded-xl bg-white/5 px-4 py-3" data-testid={`open-room-${r.code}`}>
                  <div className="min-w-0">
                    <p className="truncate text-sm text-white">{r.whiteName || r.blackName} is waiting</p>
                    <p className="font-mono text-xs text-slate-300">room {r.code} · you'd play {r.whitePlayer ? "Black" : "White"}</p>
                  </div>
                  <Link to={`/room/${r.code}`} className={buttonVariants({ size: "sm" })} data-testid={`join-room-${r.code}`}>Join</Link>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 bg-[#0F1420] p-6" data-testid="friends-card" aria-labelledby="friends-title">
            <h2 id="friends-title" className="flex items-center gap-2 font-heading text-xl font-semibold text-white"><Users className="size-5 text-emerald-300" aria-hidden="true" /> Friends</h2>
            {me.guest ? (
              <p className="mt-3 text-sm text-slate-200">
                Guests can play any room they have a link to. <Link to="/sign-up?next=/multiplayer" className="font-medium text-sky-300 underline">Create an account</Link> to build a friends list and send invite links.
              </p>
            ) : (
              <>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button variant="outline" onClick={invite} disabled={inviting} data-testid="create-invite-button"><UserPlus className="size-4" /> Create friend invite link</Button>
                  {inviteUrl && (
                    <Button variant="ghost" onClick={() => { navigator.clipboard?.writeText(inviteUrl); toast.success("Copied"); }} data-testid="copy-invite-button"><Copy className="size-4" /> Copy</Button>
                  )}
                </div>
                {inviteUrl && <p className="mt-2 break-all font-mono text-xs text-sky-200" data-testid="invite-url">{inviteUrl}</p>}
                <ul className="mt-4 space-y-2">
                  {friends?.length === 0 && <li className="text-sm text-slate-300">No friends yet. Share an invite link and they appear here once they accept.</li>}
                  {friends?.map((f) => (
                    <li key={f.id} className="flex items-center justify-between gap-3 rounded-xl bg-white/5 px-4 py-2.5" data-testid={`friend-${f.friendId}`}>
                      <Link to={`/players/${f.friendId}`} className="truncate text-sm text-white hover:underline">{f.name}</Link>
                      <Button size="sm" variant="secondary" disabled={creating} onClick={() => create({ challengeTo: f.friendId })} data-testid={`challenge-friend-${f.friendId}`}><Mail className="size-4" /> Challenge</Button>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-xs text-slate-300">A challenge shows up under "Challenges for you" in your friend's lounge the next time they open it.</p>
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

export default function Multiplayer() {
  useSeo("Multiplayer Chess — Challenge Friends by Link", "Create a chess room, share the challenge link and play friends live. Open rooms, friend invites and guest play supported.");
  return (
    <PlayerGate title="Step into the Match Lounge">
      <Lounge />
    </PlayerGate>
  );
}
