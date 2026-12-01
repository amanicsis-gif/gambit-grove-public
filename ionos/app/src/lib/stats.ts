import { ALL_ITEMS, CHAPTERS } from "@/data/academy";

export interface SavedGame {
  id: string;
  mode: string;
  result: "win" | "loss" | "draw";
  pgn: string;
  difficulty: number;
  color: string;
  accuracy: number;
  endgame_converted: boolean;
  created: string;
}

interface AcademyBits {
  house?: string | null;
  completed?: string[] | null;
  stars?: string[] | null;
}

const kindOf = (id: string) => ALL_ITEMS.find((i) => i.id === id)?.kind;

/** Experience points earned in the Academy: lessons, puzzles, finished chapters and quiz stars. */
export function academyXp({ completed, stars }: AcademyBits): number {
  const done = completed ?? [];
  let xp = 0;
  for (const id of done) {
    const k = kindOf(id);
    if (k === "lesson") xp += 15;
    else if (k === "puzzle") xp += 10;
  }
  xp += CHAPTERS.filter((c) => c.items.every((i) => done.includes(i.id))).length * 50;
  xp += (stars ?? []).length * 5;
  return xp;
}

/** Badges earned so far. Pass saved games to include the ones earned against the engine. */
export function earnedAchievements(p: AcademyBits & { wins?: number }, games: SavedGame[] = []): string[] {
  const done = p.completed ?? [];
  const lessons = done.filter((id) => kindOf(id) === "lesson").length;
  const puzzles = done.filter((id) => kindOf(id) === "puzzle").length;
  const chapters = CHAPTERS.filter((c) => c.items.every((i) => done.includes(i.id))).length;
  const stars = (p.stars ?? []).length;
  const out: string[] = [];
  const add = (cond: boolean, id: string) => cond && out.push(id);
  add(!!p.house, "sorted");
  add(lessons >= 1, "first_lesson");
  add(puzzles >= 1, "first_puzzle");
  add(puzzles >= 5, "puzzle_hunter");
  add(lessons >= 6, "scholar");
  add(chapters >= 1, "chapter_clear");
  add(chapters >= 3, "graduate");
  add(stars >= 1, "first_star");
  add(stars >= 5, "star_pupil");
  add(games.length >= 1, "first_game");
  add(games.some((g) => g.result === "win"), "first_win");
  add(games.some((g) => g.result === "win" && g.difficulty >= 4), "giant_slayer");
  add(games.some((g) => g.result === "win" && g.endgame_converted), "endgame_converter");
  return out;
}
