import { ALL_ITEMS, CHAPTERS } from "@/data/academy";

/**
 * A saved item remains available for review. Otherwise, only the first
 * incomplete item after a passed exercise is open.
 */
export function academyItemUnlocked(itemId: string, completed: readonly string[]): boolean {
  const index = ALL_ITEMS.findIndex((item) => item.id === itemId);
  if (index < 0) return false;
  if (completed.includes(itemId)) return true;
  if (index === 0 || completed.includes(ALL_ITEMS[index - 1].id)) return true;

  const current = ALL_ITEMS[index];
  const chapter = CHAPTERS.find((candidate) => candidate.id === current.chapterId);
  const firstInChapter = !!chapter && chapter.items[0]?.id === itemId;
  return !!chapter && firstInChapter && completed.includes(`chapter-${chapter.number - 1}`);
}
