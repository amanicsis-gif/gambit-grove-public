import { pb } from "./pb";

export interface RoomData {
  id: string;
  code: string;
  fen: string;
  moves: string[];
  status: "waiting" | "active" | "finished";
  result: string;
  reason: string;
  whiteName: string;
  blackName: string;
  whitePlayer: string;
  blackPlayer: string;
  isPublic: boolean;
  tournament: string;
  challengeTo: string;
}

/** Turns a saved room into the shape the pages use. */
export function toRoom(r: Record<string, unknown>): RoomData {
  const moves = String(r.moves ?? "").trim();
  return {
    id: String(r.id),
    code: String(r.code ?? ""),
    fen: String(r.fen ?? ""),
    moves: moves ? moves.split(" ") : [],
    status: (String(r.status) || "waiting") as RoomData["status"],
    result: String(r.result ?? ""),
    reason: String(r.result_reason ?? ""),
    whiteName: String(r.white_name ?? ""),
    blackName: String(r.black_name ?? ""),
    whitePlayer: String(r.white_player ?? ""),
    blackPlayer: String(r.black_player ?? ""),
    isPublic: !!r.public,
    tournament: String(r.tournament ?? ""),
    challengeTo: String(r.challenge_to ?? ""),
  };
}

export async function fetchRoom(code: string): Promise<RoomData> {
  const r = await pb.send(`/api/rooms/${encodeURIComponent(code)}`, { method: "GET" });
  return toRoom(r);
}

export async function createRoom(opts: { color: string; isPublic: boolean; challengeTo?: string }): Promise<RoomData> {
  const r = await pb.send("/api/rooms", { method: "POST", body: { color: opts.color, public: opts.isPublic, challenge_to: opts.challengeTo ?? "" } });
  return toRoom(r);
}

export async function joinRoom(code: string): Promise<RoomData> {
  return toRoom(await pb.send(`/api/rooms/${encodeURIComponent(code)}/join`, { method: "POST", body: {} }));
}

export async function moveInRoom(code: string, uci: string): Promise<RoomData> {
  return toRoom(await pb.send(`/api/rooms/${encodeURIComponent(code)}/move`, { method: "POST", body: { uci } }));
}

export async function resignRoom(code: string): Promise<RoomData | null> {
  const r = await pb.send(`/api/rooms/${encodeURIComponent(code)}/resign`, { method: "POST", body: {} });
  return r && r.closed ? null : toRoom(r);
}
