import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { buttonVariants } from "@/components/ui/button";
import { pb } from "@/lib/pb";
import { useAuth } from "@/lib/auth";
import { useSeo } from "@/lib/seo";
import { academyXp, earnedAchievements } from "@/lib/stats";
import { Dossier } from "./Profile";

interface PublicPlayer {
  id: string;
  name: string;
  avatar_url: string;
  house: string;
  level: string;
  rating: number;
  games_played: number;
  wins: number;
  completed: string[] | null;
  stars: string[] | null;
}

export default function PlayerPage() {
  const { playerId = "" } = useParams();
  const { player } = useAuth();
  const [data, setData] = useState<PublicPlayer | null>(null);
  const [missing, setMissing] = useState(false);
  useSeo(data ? `${data.name || "Player"} — Player` : "Player", "A Gambit Grove player profile.");

  useEffect(() => {
    let alive = true;
    setData(null);
    setMissing(false);
    pb.collection("players")
      .getOne(playerId, { requestKey: null })
      .then((r) => {
        if (!alive) return;
        setData({
          id: r.id,
          name: String(r.name ?? ""),
          avatar_url: String(r.avatar_url ?? ""),
          house: String(r.house ?? ""),
          level: String(r.level ?? ""),
          rating: Number(r.rating ?? 0) || 800,
          games_played: Number(r.games_played ?? 0),
          wins: Number(r.wins ?? 0),
          completed: Array.isArray(r.completed) ? r.completed : null,
          stars: Array.isArray(r.stars) ? r.stars : null,
        });
      })
      .catch(() => alive && setMissing(true));
    return () => {
      alive = false;
    };
  }, [playerId]);

  const achievements = data ? earnedAchievements({ house: data.house, completed: data.completed, stars: data.stars }) : [];

  return (
    <div className="mx-auto max-w-[1500px] space-y-6 px-4 py-8 lg:px-6">
      {!data && !missing && <div className="h-64 animate-pulse rounded-3xl bg-white/5" />}
      {missing && (
        <div className="py-16 text-center">
          <h1 className="font-heading text-2xl text-white">Player not found</h1>
          <Link to="/" className={buttonVariants({ variant: "outline" }) + " mt-4"}>Home</Link>
        </div>
      )}
      {data && (
        <>
          <Dossier
            name={data.name}
            avatar={data.avatar_url}
            house={data.house}
            rating={data.rating}
            xp={academyXp(data)}
            level={data.level}
            stats={[
              { label: "match games", value: data.games_played },
              { label: "match wins", value: data.wins },
              { label: "badges", value: achievements.length },
              { label: "level", value: data.level || "—" },
            ]}
            achievements={achievements}
          />
          {player && player.id !== data.id && (
            <Link to="/multiplayer" className={buttonVariants()} data-testid="player-challenge-button">Go to the Match Lounge to challenge them</Link>
          )}
        </>
      )}
    </div>
  );
}
