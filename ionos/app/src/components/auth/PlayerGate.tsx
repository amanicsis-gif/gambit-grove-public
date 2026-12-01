import { useState, type FormEvent, type ReactNode } from "react";
import { Link, useLocation } from "react-router";
import { Loader2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { errorText, useAuth } from "@/lib/auth";

/** Shows its children once someone is signed in (as a member or as a guest); otherwise offers both ways in. */
export default function PlayerGate({ title, children, allowGuest = true }: { title: string; children: ReactNode; allowGuest?: boolean }) {
  const { player, ready, playAsGuest } = useAuth();
  const loc = useLocation();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const next = encodeURIComponent(loc.pathname + loc.search);

  if (!ready) return <div className="mx-auto max-w-xl px-4 py-16"><div className="h-48 animate-pulse rounded-3xl bg-white/5" /></div>;
  if (player) return <>{children}</>;

  const guest = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Please enter a name so your opponent knows who you are.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await playAsGuest(name);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-16" data-testid="player-gate">
      <div className="rounded-3xl border border-white/10 bg-[#0F1420] p-6 md:p-8">
        <div className="text-5xl text-amber-300" aria-hidden="true">♞</div>
        <h1 className="mt-3 font-heading text-3xl font-bold text-white">{title}</h1>
        <p className="mt-2 text-slate-300">Sign in so your opponent can see who they are playing and your games find their way back to you.</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link to={`/sign-in?next=${next}`} className={buttonVariants()} data-testid="gate-signin">Sign in</Link>
          <Link to={`/sign-up?next=${next}`} className={buttonVariants({ variant: "outline" })} data-testid="gate-signup">Create an account</Link>
        </div>
        {allowGuest && (
          <form onSubmit={guest} className="mt-7 border-t border-white/10 pt-6" noValidate>
            <Label htmlFor="gate-guest-name">Or jump straight in as a guest</Label>
            <div className="mt-2 flex gap-2">
              <Input id="gate-guest-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name, e.g. Rookie Rhea" maxLength={30} aria-invalid={!!error} aria-describedby={error ? "gate-guest-error" : undefined} data-testid="gate-guest-name" />
              <Button type="submit" variant="secondary" disabled={busy} data-testid="gate-guest-button">{busy ? <Loader2 className="size-4 animate-spin" /> : "Continue"}</Button>
            </div>
            {error && <p id="gate-guest-error" role="alert" className="mt-2 text-sm text-red-300">{error}</p>}
            <p className="mt-2 text-xs text-slate-300">Guests can play friends but cannot keep a friends list or enter tournaments.</p>
          </form>
        )}
      </div>
    </div>
  );
}
