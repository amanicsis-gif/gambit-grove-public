import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { Loader2, UserRound } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { completeSocialCallback, errorText, loadSocialConfig, socialReturnError, startSocialLogin, useAuth } from "@/lib/auth";
import { useSeo } from "@/lib/seo";
import { cn } from "@/lib/utils";

const SOCIAL = [{ label: "Google", connection: "gambit-grove-google", mark: "G" }];

function safeNext(raw: string | null): string {
  return raw && raw.startsWith("/") && !raw.startsWith("//") ? raw : "/profile";
}

export default function SignIn({ initialMode = "in" }: { initialMode?: "in" | "up" }) {
  useSeo("Sign in", "Sign in to Gambit Grove to save your Academy progress, play friends and enter tournaments.", { noindex: true });
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get("next"));
  const { player, ready, signIn, signUp, playAsGuest, signOut, finishSocialLogin } = useAuth();
  const [mode, setMode] = useState<"in" | "up">(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [guestName, setGuestName] = useState("");
  const [error, setError] = useState(() => socialReturnError() ?? "");
  const [busy, setBusy] = useState(false);
  const [social, setSocial] = useState<boolean>(false);
  const [returning, setReturning] = useState(() => new URLSearchParams(window.location.search).has("code"));

  useEffect(() => {
    loadSocialConfig().then((c) => setSocial(c.configured));
    if (socialReturnError()) navigate("/sign-in", { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Coming back from the social sign-in page.
  useEffect(() => {
    if (!returning) return;
    completeSocialCallback()
      .then(async (res) => {
        if (!res) {
          setReturning(false);
          return;
        }
        await finishSocialLogin(res.token);
        navigate(safeNext(res.next || null), { replace: true });
      })
      .catch((e) => {
        setError(errorText(e, "We couldn't finish signing you in. Please try again."));
        setReturning(false);
        navigate("/sign-in", { replace: true });
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await fn();
      navigate(next, { replace: true });
    } catch (e) {
      setError(errorText(e, mode === "in" ? "That email and password don't match. Please try again." : "We couldn't create your account. Please check your details."));
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (mode === "up" && password.length < 8) {
      setError("Please choose a password with at least 8 characters.");
      return;
    }
    run(() => (mode === "in" ? signIn(email, password) : signUp(name, email, password)));
  };

  const goSocial = async (connection?: string) => {
    setError("");
    try {
      await startSocialLogin(connection, next);
    } catch (e) {
      setError(errorText(e, "Social sign-in isn't available right now."));
    }
  };

  if (returning) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center px-4 py-32 text-center" role="status">
        <Loader2 className="size-8 animate-spin text-amber-300" />
        <p className="mt-4 text-slate-200">Signing you in…</p>
      </div>
    );
  }

  if (ready && player) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center" data-testid="already-signed-in">
        <div className="text-6xl text-amber-300">♞</div>
        <h1 className="mt-4 font-heading text-3xl font-bold text-white">You're in, {player.name || "player"}</h1>
        <p className="mt-3 text-slate-300">{player.guest ? "You're playing as a guest. Create an account any time to keep your progress." : "You're signed in on this device."}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link to={next} className={cn(buttonVariants(), "bg-amber-400 text-black hover:bg-amber-300")}>Continue</Link>
          <Button variant="outline" onClick={signOut}>Sign out</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 lg:py-16">
      <div className="grid gap-8 lg:grid-cols-2">
        <section className="rounded-3xl border border-white/10 bg-[#0F1420] p-6 md:p-8" aria-labelledby="signin-title">
          <p className="font-mono text-xs tracking-widest text-amber-300">THE GROVE GATES</p>
          <h1 id="signin-title" className="mt-2 font-heading text-3xl font-bold tracking-tight text-white">{mode === "in" ? "Welcome back" : "Join the Grove"}</h1>
          <p className="mt-2 text-slate-300">{mode === "in" ? "Sign in to pick up your Academy progress, friends and tournaments." : "An account keeps your House, lessons, stars, games and friends safe."}</p>

          <div className="mt-6 grid grid-cols-2 gap-1 rounded-xl bg-white/5 p-1" role="group" aria-label="Sign in or create an account">
            {(["in", "up"] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                onClick={() => { setMode(m); setError(""); }}
                className={cn("min-h-11 rounded-lg px-3 text-sm font-semibold transition-[background-color,color] duration-150", mode === m ? "bg-amber-400 text-black" : "text-slate-200 hover:bg-white/10")}
                data-testid={`mode-${m}`}
              >
                {m === "in" ? "Sign in" : "Create account"}
              </button>
            ))}
          </div>

          {social && (
            <div className="mt-6" data-testid="social-buttons">
              <p className="text-sm font-medium text-slate-200">Continue with</p>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {SOCIAL.map((s) => (
                  <Button key={s.connection} type="button" variant="outline" className="h-11 justify-start gap-2 border-white/20" onClick={() => goSocial(s.connection)} data-testid={`social-${s.connection}`}>
                    <span aria-hidden className="grid size-6 place-items-center rounded-md bg-white/10 text-xs font-bold">{s.mark || "●"}</span>
                    {s.label}
                  </Button>
                ))}
              </div>
              <p className="my-5 flex items-center gap-3 text-xs uppercase tracking-wider text-slate-400"><span className="h-px flex-1 bg-white/10" />or use email<span className="h-px flex-1 bg-white/10" /></p>
            </div>
          )}

          <form onSubmit={submit} className={cn("space-y-4", !social && "mt-6")} noValidate>
            {mode === "up" && (
              <div className="space-y-1.5">
                <Label htmlFor="su-name">Display name</Label>
                <Input id="su-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} autoComplete="nickname" placeholder="e.g. Rookie Rhea" required data-testid="signup-name" />
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="si-email">Email</Label>
              <Input id="si-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required aria-invalid={!!error} aria-describedby={error ? "si-error" : undefined} data-testid="signin-email" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="si-password">Password</Label>
              <Input id="si-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "in" ? "current-password" : "new-password"} required aria-invalid={!!error} aria-describedby={error ? "si-error" : mode === "up" ? "si-hint" : undefined} data-testid="signin-password" />
              {mode === "up" && <p id="si-hint" className="text-xs text-slate-400">At least 8 characters.</p>}
            </div>
            {error && <p id="si-error" role="alert" className="rounded-lg border border-red-400/40 bg-red-500/10 px-3 py-2 text-sm text-red-200" data-testid="auth-error">{error}</p>}
            <Button type="submit" className="h-11 w-full bg-amber-400 text-black hover:bg-amber-300" disabled={busy || !email.trim() || !password || (mode === "up" && !name.trim())} data-testid="auth-submit">
              {busy && <Loader2 className="size-4 animate-spin" />} {mode === "in" ? "Sign in" : "Create my account"}
            </Button>
          </form>
        </section>

        <section className="flex flex-col gap-6">
          <div className="rounded-3xl border border-white/10 bg-gradient-to-br from-[#151C2C] to-[#0B0F19] p-6 md:p-8">
            <h2 className="flex items-center gap-2 font-heading text-xl font-semibold text-white"><UserRound className="size-5 text-sky-300" /> Just want to play?</h2>
            <p className="mt-2 text-slate-300">Pick a name and jump straight into a match room. Guests can play friends but can't enter tournaments or keep progress after they leave.</p>
            <form className="mt-4 space-y-3" onSubmit={(e) => { e.preventDefault(); run(() => playAsGuest(guestName)); }}>
              <div className="space-y-1.5">
                <Label htmlFor="guest-name">Guest name</Label>
                <Input id="guest-name" value={guestName} onChange={(e) => setGuestName(e.target.value)} maxLength={40} placeholder="e.g. Pawn Storm" data-testid="guest-name" />
              </div>
              <Button type="submit" variant="outline" className="h-11 w-full border-white/20" disabled={busy || !guestName.trim()} data-testid="guest-submit">Play as a guest</Button>
            </form>
          </div>
          <ul className="space-y-3 rounded-3xl border border-white/10 bg-[#0F1420] p-6 text-sm text-slate-200">
            <li>♟ Your House, lessons and quiz stars are saved</li>
            <li>♞ Challenge friends with a link and keep a friends list</li>
            <li>♛ Enter the Graduation Cup and climb the ratings</li>
            <li>♚ Your board and coach settings follow you</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
