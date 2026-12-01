import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { errorText, useAuth } from "@/lib/auth";
import { pb } from "@/lib/pb";
import { useSeo } from "@/lib/seo";

export default function InvitePage() {
  const { code = "" } = useParams();
  useSeo("You're invited to Gambit Grove", "A friend invited you to play chess at Gambit Grove.", { noindex: true });
  const navigate = useNavigate();
  const { player, ready } = useAuth();
  const [inviter, setInviter] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const [busy, setBusy] = useState(false);
  const next = encodeURIComponent(`/invite/${code}`);

  useEffect(() => {
    let alive = true;
    pb.send(`/api/invites/${encodeURIComponent(code)}`, { method: "GET" })
      .then((r) => alive && setInviter(String(r.inviter_name || "A Gambit Grove player")))
      .catch(() => alive && setInvalid(true));
    return () => {
      alive = false;
    };
  }, [code]);

  const accept = async () => {
    setBusy(true);
    try {
      const f = await pb.send(`/api/invites/${encodeURIComponent(code)}/accept`, { method: "POST", body: {} });
      toast.success(`You and ${f.friend_name} are now friends`);
      navigate("/multiplayer");
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const signedMember = !!player && !player.guest;

  return (
    <div className="mx-auto max-w-lg px-4 py-24 text-center" data-testid="invite-page">
      <div className="text-6xl text-amber-300" aria-hidden="true">♞</div>
      {invalid ? (
        <>
          <h1 className="mt-4 font-heading text-3xl text-white">This invite link isn't valid</h1>
          <p className="mt-3 text-slate-300">Ask your friend to send a fresh one from the Match Lounge.</p>
          <Link to="/play" className={buttonVariants({ variant: "outline" }) + " mt-6"}>Just play</Link>
        </>
      ) : (
        <>
          <h1 className="mt-4 font-heading text-3xl font-bold text-white" data-testid="invite-title">{inviter ? `${inviter} invited you` : "Loading invite…"}</h1>
          <p className="mt-3 text-slate-300">Accept to become friends, challenge each other to live games and follow each other's progress.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {!ready ? (
              <Loader2 className="size-5 animate-spin text-amber-300" />
            ) : signedMember ? (
              <Button onClick={accept} disabled={busy || !inviter} className="bg-amber-400 text-black hover:bg-amber-300" data-testid="accept-invite-button">Accept invite</Button>
            ) : (
              <>
                <Link to={`/sign-up?next=${next}`} className={buttonVariants() + " bg-amber-400 text-black hover:bg-amber-300"} data-testid="invite-signup-button">Create an account to accept</Link>
                <Link to={`/sign-in?next=${next}`} className={buttonVariants({ variant: "outline" })}>I already have one</Link>
              </>
            )}
            <Link to="/play" className={buttonVariants({ variant: "ghost" })}>Just play</Link>
          </div>
        </>
      )}
    </div>
  );
}
