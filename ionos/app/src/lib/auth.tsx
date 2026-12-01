import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { pb, errorText } from "./pb";

export interface Player {
  id: string;
  name: string;
  avatar_url: string;
  house: string;
  level: string;
  placement_score: number;
  rating: number;
  games_played: number;
  wins: number;
  losses: number;
  draws: number;
  completed: string[] | null;
  stars: string[] | null;
  settings: Record<string, unknown> | null;
  guest: boolean;
}

function toPlayer(r: unknown): Player | null {
  if (!r || typeof r !== "object") return null;
  const x = r as Record<string, unknown>;
  if (!x.id) return null;
  return {
    id: String(x.id),
    name: String(x.name ?? ""),
    avatar_url: String(x.avatar_url ?? ""),
    house: String(x.house ?? ""),
    level: String(x.level ?? ""),
    placement_score: Number(x.placement_score ?? 0),
    rating: Number(x.rating ?? 0) || 800,
    games_played: Number(x.games_played ?? 0),
    wins: Number(x.wins ?? 0),
    losses: Number(x.losses ?? 0),
    draws: Number(x.draws ?? 0),
    completed: Array.isArray(x.completed) ? (x.completed as string[]) : null,
    stars: Array.isArray(x.stars) ? (x.stars as string[]) : null,
    settings: x.settings && typeof x.settings === "object" && !Array.isArray(x.settings) ? (x.settings as Record<string, unknown>) : null,
    guest: !!x.guest,
  };
}

interface AuthCtx {
  player: Player | null;
  ready: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  playAsGuest: (name: string) => Promise<void>;
  signOut: () => void;
  updatePlayer: (patch: Record<string, unknown>) => Promise<void>;
  finishSocialLogin: (accessToken: string) => Promise<void>;
}

const Ctx = createContext<AuthCtx | null>(null);

function rand(n: number) {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(36).padStart(2, "0")).join("").slice(0, n);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [player, setPlayer] = useState<Player | null>(() => (pb.authStore.isValid && pb.authStore.record?.collectionName === "players" ? toPlayer(pb.authStore.record) : null));
  const [ready, setReady] = useState(!pb.authStore.isValid);
  const started = useRef(false);

  useEffect(() => {
    const off = pb.authStore.onChange((_t, rec) => {
      setPlayer(pb.authStore.isValid && rec?.collectionName === "players" ? toPlayer(rec) : null);
    });
    return off;
  }, []);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (!pb.authStore.isValid) {
      setReady(true);
      return;
    }
    pb.collection("players")
      .authRefresh({ requestKey: null })
      .catch(() => pb.authStore.clear())
      .finally(() => setReady(true));
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    await pb.collection("players").authWithPassword(email.trim(), password, { requestKey: null });
  }, []);

  const signUp = useCallback(async (name: string, email: string, password: string) => {
    await pb.collection("players").create({ name: name.trim().slice(0, 40), email: email.trim(), password, passwordConfirm: password, guest: false }, { requestKey: null });
    await pb.collection("players").authWithPassword(email.trim(), password, { requestKey: null });
  }, []);

  const playAsGuest = useCallback(async (name: string) => {
    const email = `guest-${rand(12)}@guest.gambitgrove.example`;
    const password = rand(24);
    await pb.collection("players").create({ name: name.trim().slice(0, 40) || "Guest", email, password, passwordConfirm: password, guest: true }, { requestKey: null });
    await pb.collection("players").authWithPassword(email, password, { requestKey: null });
  }, []);

  const signOut = useCallback(() => pb.authStore.clear(), []);

  const updatePlayer = useCallback(async (patch: Record<string, unknown>) => {
    const id = pb.authStore.record?.id;
    if (!id) return;
    const rec = await pb.collection("players").update(id, patch, { requestKey: null });
    pb.authStore.save(pb.authStore.token, rec);
  }, []);

  const finishSocialLogin = useCallback(async (accessToken: string) => {
    const res = await pb.send("/api/auth0-login", { method: "POST", body: { access_token: accessToken } });
    pb.authStore.save(res.token, res.record);
  }, []);

  return <Ctx.Provider value={{ player, ready, signIn, signUp, playAsGuest, signOut, updatePlayer, finishSocialLogin }}>{children}</Ctx.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth outside provider");
  return c;
}

// eslint-disable-next-line react-refresh/only-export-components
export { errorText };

// ---------- Social sign-in through Auth0 (authorization code flow with PKCE, only offered once the account details are filled in) ----------
export interface SocialConfig {
  configured: boolean;
  domain: string;
  clientId: string;
  audience: string;
}

let configPromise: Promise<SocialConfig> | null = null;
export function loadSocialConfig(): Promise<SocialConfig> {
  if (!configPromise) {
    configPromise = pb
      .send("/api/auth0-config", {})
      .then((r) => ({ configured: !!r.configured, domain: String(r.domain ?? ""), clientId: String(r.clientId ?? ""), audience: String(r.audience ?? "") }))
      .catch(() => ({ configured: false, domain: "", clientId: "", audience: "" }));
  }
  return configPromise;
}

/** The one address Auth0 sends people back to: the sign-in page under whatever path the site is served from (preview, production). */
export function socialReturnUrl(): string {
  const baseHref = document.querySelector("base")?.getAttribute("href") || document.querySelector('meta[name="app-base"]')?.getAttribute("content") || "/";
  const base = new URL(baseHref, window.location.origin).pathname.replace(/\/?$/, "/");
  return window.location.origin + base + "sign-in";
}

async function auth0Client(cfg: SocialConfig) {
  const { Auth0Client } = await import("@auth0/auth0-spa-js");
  return new Auth0Client({
    domain: cfg.domain,
    clientId: cfg.clientId,
    authorizationParams: { redirect_uri: socialReturnUrl(), audience: cfg.audience, scope: "openid profile email" },
    cacheLocation: "memory",
  });
}

export async function startSocialLogin(connection?: string, next?: string) {
  const cfg = await loadSocialConfig();
  if (!cfg.configured) throw new Error("Social sign-in is not set up yet.");
  const client = await auth0Client(cfg);
  await client.loginWithRedirect({ authorizationParams: connection ? { connection } : {}, appState: { next: next ?? "" } });
}

/** If Auth0 sent the visitor back with a refusal, says so in plain words (and nothing technical). */
export function socialReturnError(): string | null {
  const q = new URLSearchParams(window.location.search);
  const err = q.get("error");
  if (!err || q.get("code")) return null;
  const why = (q.get("error_description") || "").toLowerCase();
  if (err === "access_denied" && /not authorized|unauthorized/.test(why)) return "Social sign-in isn't switched on for this site yet. Please use email, or play as a guest.";
  if (err === "access_denied") return "Sign-in was cancelled. You can try again, or use email.";
  return "We couldn't finish signing you in. Please try again.";
}

let callbackPromise: Promise<{ token: string; next: string } | null> | null = null;
/** Call on the sign-in page: if the visitor just came back from Auth0, returns the access token and where they were headed. */
export function completeSocialCallback(): Promise<{ token: string; next: string } | null> {
  const q = new URLSearchParams(window.location.search);
  if (!q.get("code") || !q.get("state")) return Promise.resolve(null);
  if (!callbackPromise) {
    callbackPromise = (async () => {
      const cfg = await loadSocialConfig();
      if (!cfg.configured) return null;
      const client = await auth0Client(cfg);
      const res = await client.handleRedirectCallback();
      const token = await client.getTokenSilently({ cacheMode: "cache-only" });
      return { token, next: String((res.appState as { next?: string } | undefined)?.next ?? "") };
    })();
  }
  return callbackPromise;
}
