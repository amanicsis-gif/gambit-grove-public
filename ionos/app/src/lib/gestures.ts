/** What the opponent's body language should say, worked out from what the coach just said. */
export type CueKind = "wave" | "explain" | "point" | "warn" | "shrug" | "approve" | "cheer";

export interface CoachCue {
  /** changes whenever a new gesture should start */
  id: string;
  kind: CueKind;
  /** squares to point at, in order */
  squares: string[];
  /** how long to keep talking and gesturing */
  ms: number;
  /** set when the cue comes from the end-of-game review */
  end?: "win" | "loss" | "draw";
}

interface MsgLike {
  id: string;
  role: string;
  text: string;
  tone?: string;
  arrows?: { from: string; to: string }[];
  squares?: string[];
}

const TAG = /\[\[[^\]]*\]\]/g;

export function cueFromMessage(m: MsgLike, streaming: boolean): CoachCue {
  if (streaming) return { id: `${m.id}:talking`, kind: "explain", squares: [], ms: 30000 };
  const text = m.text.replace(TAG, "").trim();
  const ms = Math.min(9000, Math.max(2600, 1800 + text.length * 42));
  const squares: string[] = [];
  for (const a of m.arrows ?? []) squares.push(a.from, a.to);
  for (const s of m.squares ?? []) squares.push(s);
  const pts = squares.filter((s, i) => squares.indexOf(s) === i).slice(0, 2);
  const id = `${m.id}:done`;
  const t = text.toLowerCase();
  let kind: CueKind;
  if (m.tone === "blunder") kind = "warn";
  else if (m.tone === "inaccuracy") kind = "shrug";
  else if (m.tone === "win") kind = "cheer";
  else if (m.tone === "loss") kind = "approve";
  else if (m.tone === "draw") kind = "shrug";
  else if (m.tone === "best" || m.tone === "good") kind = "approve";
  else if (/\b(careful|watch out|danger|under attack|hanging|blunder|threat(en)?s?)\b/.test(t)) kind = "warn";
  else if (/\b(great|excellent|well done|brilliant|nice|good move|exactly)\b/.test(t)) kind = "approve";
  else if (/^(hi|hello|welcome|greetings)\b/.test(t)) kind = "wave";
  else if (pts.length) kind = "point";
  else kind = "explain";
  const end = m.tone === "win" || m.tone === "loss" || m.tone === "draw" ? m.tone : undefined;
  return end ? { id, kind, squares: pts, ms, end } : { id, kind, squares: pts, ms };
}
