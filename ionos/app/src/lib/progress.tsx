import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useAuth } from "@/lib/auth";

/** Academy progress. Saved to the player's account when signed in; kept for the visit otherwise. */
interface Progress {
  house: string | null;
  level: string | null;
  completed: string[];
  stars: string[];
  setHouse: (id: string, meta?: { level?: string; score?: number }) => void;
  markComplete: (id: string) => void;
  addStar: (id: string) => void;
}

const ProgressContext = createContext<Progress | null>(null);

const union = (a: string[], b: string[]) => Array.from(new Set([...a, ...b]));
const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

export function ProgressProvider({ children }: { children: ReactNode }) {
  const { player, updatePlayer } = useAuth();
  const [house, setHouseState] = useState<string | null>(null);
  const [level, setLevel] = useState<string | null>(null);
  const [score, setScore] = useState<number | null>(null);
  const [completed, setCompleted] = useState<string[]>([]);
  const [stars, setStars] = useState<string[]>([]);
  const loadedFor = useRef<string | null>(null);

  // Signing in: bring in the saved progress, merged with anything done before signing in.
  useEffect(() => {
    if (!player) {
      if (loadedFor.current) {
        loadedFor.current = null;
        setHouseState(null);
        setLevel(null);
        setScore(null);
        setCompleted([]);
        setStars([]);
      }
      return;
    }
    if (loadedFor.current === player.id) return;
    loadedFor.current = player.id;
    setHouseState((h) => player.house || h);
    setLevel((l) => player.level || l);
    setCompleted((c) => union(player.completed ?? [], c));
    setStars((s) => union(player.stars ?? [], s));
  }, [player]);

  // Keep the account up to date as progress is made.
  useEffect(() => {
    if (!player || loadedFor.current !== player.id) return;
    const patch: Record<string, unknown> = {};
    if (house && house !== player.house) patch.house = house;
    if (level && level !== player.level) patch.level = level;
    if (score !== null && score !== player.placement_score) patch.placement_score = score;
    if (!sameSet(completed, player.completed ?? [])) patch.completed = completed;
    if (!sameSet(stars, player.stars ?? [])) patch.stars = stars;
    if (!Object.keys(patch).length) return;
    const t = setTimeout(() => {
      updatePlayer(patch).catch(() => undefined);
    }, 400);
    return () => clearTimeout(t);
  }, [house, level, score, completed, stars, player, updatePlayer]);

  return (
    <ProgressContext.Provider
      value={{
        house,
        level,
        completed,
        stars,
        setHouse: (id, meta) => {
          setHouseState(id);
          if (meta?.level) setLevel(meta.level);
          if (typeof meta?.score === "number") setScore(meta.score);
        },
        markComplete: (id) => setCompleted((c) => (c.includes(id) ? c : [...c, id])),
        addStar: (id) => setStars((s) => (s.includes(id) ? s : [...s, id])),
      }}
    >
      {children}
    </ProgressContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useProgress(): Progress {
  const c = useContext(ProgressContext);
  if (!c) throw new Error("useProgress outside provider");
  return c;
}
