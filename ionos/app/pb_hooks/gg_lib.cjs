// Shared helpers for the multiplayer, friends and tournament routes.
// Loaded with require() from inside each handler (never from the top level of a *.pb.js file).
const { Chess } = require(`${__hooks}/chess.cjs`);

const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const CODE_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
const STALE_SECONDS = 24 * 3600;

function nowUnix() {
  return Math.floor(Date.now() / 1000);
}

function toPbDate(ms) {
  return new Date(ms).toISOString().replace("T", " ");
}

function splitMoves(rec) {
  const raw = rec.getString("moves").trim();
  return raw ? raw.split(" ") : [];
}

/** Replays the saved moves from the starting position so repetition and move counts are exact. */
function replay(moves) {
  const g = new Chess();
  for (let i = 0; i < moves.length; i++) g.move(moves[i]);
  return g;
}

function seatOf(room, authId) {
  if (!authId) return "";
  if (room.getString("white_player") === authId) return "w";
  if (room.getString("black_player") === authId) return "b";
  return "";
}

function playerName(p) {
  return (p.getString("name") || "").trim() || "Player";
}

function newRoomCode() {
  for (let i = 0; i < 12; i++) {
    const code = $security.randomStringWithAlphabet(8, CODE_ALPHABET);
    try {
      $app.findFirstRecordByFilter("rooms", "code = {:c}", { c: code });
    } catch (_) {
      return code;
    }
  }
  return $security.randomStringWithAlphabet(10, CODE_ALPHABET);
}

function createRoom(fields) {
  const room = new Record($app.findCollectionByNameOrId("rooms"));
  room.set("code", newRoomCode());
  room.set("fen", START_FEN);
  room.set("moves", "");
  room.set("status", fields.status || "waiting");
  room.set("public", !!fields.public);
  if (fields.white) {
    room.set("white_player", fields.white.id);
    room.set("white_name", playerName(fields.white));
  }
  if (fields.black) {
    room.set("black_player", fields.black.id);
    room.set("black_name", playerName(fields.black));
  }
  if (fields.challengeTo) room.set("challenge_to", fields.challengeTo);
  if (fields.tournament) room.set("tournament", fields.tournament);
  $app.save(room);
  return room;
}

// ---------- Ratings ----------
function updateStats(white, black, result) {
  if (!white || !black || white.id === black.id) return;
  if (white.getBool("guest") || black.getBool("guest")) return;
  const rw = white.getInt("rating") || 800;
  const rb = black.getInt("rating") || 800;
  const sw = result === "1-0" ? 1 : result === "0-1" ? 0 : 0.5;
  const ew = 1 / (1 + Math.pow(10, (rb - rw) / 400));
  const k = 32;
  const apply = (p, score, expected, oldRating) => {
    p.set("rating", Math.max(100, Math.round(oldRating + k * (score - expected))));
    p.set("games_played", p.getInt("games_played") + 1);
    if (score === 1) p.set("wins", p.getInt("wins") + 1);
    else if (score === 0) p.set("losses", p.getInt("losses") + 1);
    else p.set("draws", p.getInt("draws") + 1);
    $app.save(p);
  };
  apply(white, sw, ew, rw);
  apply(black, 1 - sw, 1 - ew, rb);
}

// ---------- Finishing a room ----------
function finishRoom(room, result, reason) {
  if (room.getString("status") === "finished") return room;
  room.set("status", "finished");
  room.set("result", result);
  room.set("result_reason", reason);
  $app.save(room);
  try {
    const wId = room.getString("white_player");
    const bId = room.getString("black_player");
    if (wId && bId) updateStats($app.findRecordById("players", wId), $app.findRecordById("players", bId), result);
  } catch (err) {
    $app.logger().error("rating update failed", "error", String(err));
  }
  try {
    const tg = room.getString("tournament_game");
    if (tg) recordTournamentResult(room, tg, result);
  } catch (err) {
    $app.logger().error("tournament update failed", "error", String(err));
  }
  return room;
}

function resultFromGame(g, moverColor) {
  if (g.isCheckmate()) return { result: moverColor === "w" ? "1-0" : "0-1", reason: "checkmate" };
  if (g.isStalemate()) return { result: "1/2-1/2", reason: "stalemate" };
  if (g.isInsufficientMaterial()) return { result: "1/2-1/2", reason: "insufficient material" };
  if (g.isThreefoldRepetition()) return { result: "1/2-1/2", reason: "threefold repetition" };
  if (g.isDraw()) return { result: "1/2-1/2", reason: "fifty-move rule" };
  return null;
}

// ---------- Tournaments ----------
function addPoints(tournamentId, playerId, points) {
  if (!playerId) return;
  const entry = $app.findFirstRecordByFilter("tournament_entries", "tournament = {:t} && player = {:p}", { t: tournamentId, p: playerId });
  entry.set("score", entry.getFloat("score") + points);
  $app.save(entry);
}

function recordTournamentResult(room, tgId, result) {
  const tg = $app.findRecordById("tournament_games", tgId);
  if (tg.getString("status") === "finished") return;
  tg.set("status", "finished");
  tg.set("result", result);
  $app.save(tg);
  const tid = tg.getString("tournament");
  addPoints(tid, tg.getString("white"), result === "1-0" ? 1 : result === "0-1" ? 0 : 0.5);
  addPoints(tid, tg.getString("black"), result === "0-1" ? 1 : result === "1-0" ? 0 : 0.5);
  advanceIfRoundDone(tid);
}

function pairNextRound(t) {
  const tid = t.id;
  const round = t.getInt("current_round") + 1;
  const entries = $app.findRecordsByFilter("tournament_entries", "tournament = {:t}", "-score,created", 100, 0, { t: tid });
  const past = $app.findRecordsByFilter("tournament_games", "tournament = {:t}", "", 500, 0, { t: tid });
  const met = {};
  const hadBye = {};
  past.forEach((g) => {
    const w = g.getString("white");
    const b = g.getString("black");
    if (w && b) {
      met[w + "|" + b] = true;
      met[b + "|" + w] = true;
    } else if (w) hadBye[w] = true;
  });
  let pool = entries.slice();
  let bye = null;
  if (pool.length % 2 === 1) {
    for (let i = pool.length - 1; i >= 0; i--) {
      if (!hadBye[pool[i].getString("player")]) {
        bye = pool.splice(i, 1)[0];
        break;
      }
    }
    if (!bye) bye = pool.pop();
  }
  const tgs = $app.findCollectionByNameOrId("tournament_games");
  while (pool.length > 1) {
    const first = pool.shift();
    let idx = 0;
    for (let i = 0; i < pool.length; i++) {
      if (!met[first.getString("player") + "|" + pool[i].getString("player")]) {
        idx = i;
        break;
      }
    }
    const second = pool.splice(idx, 1)[0];
    const flip = round % 2 === 0;
    const wEntry = flip ? second : first;
    const bEntry = flip ? first : second;
    const white = $app.findRecordById("players", wEntry.getString("player"));
    const black = $app.findRecordById("players", bEntry.getString("player"));
    const tg = new Record(tgs);
    tg.set("tournament", tid);
    tg.set("round", round);
    tg.set("white", white.id);
    tg.set("black", black.id);
    tg.set("status", "active");
    $app.save(tg);
    const room = createRoom({ status: "active", white: white, black: black, tournament: tid });
    room.set("tournament_game", tg.id);
    $app.save(room);
    tg.set("room_code", room.getString("code"));
    $app.save(tg);
  }
  if (bye) {
    const tg = new Record(tgs);
    tg.set("tournament", tid);
    tg.set("round", round);
    tg.set("white", bye.getString("player"));
    tg.set("status", "bye");
    tg.set("result", "bye");
    $app.save(tg);
    addPoints(tid, bye.getString("player"), 1);
  }
  t.set("current_round", round);
  $app.save(t);
}

function advanceIfRoundDone(tid) {
  const t = $app.findRecordById("tournaments", tid);
  if (t.getString("status") !== "running") return;
  const round = t.getInt("current_round");
  const open = $app.findRecordsByFilter("tournament_games", "tournament = {:t} && round = {:r} && status = 'active'", "", 1, 0, { t: tid, r: round });
  if (open.length > 0) return;
  if (round >= t.getInt("rounds")) {
    t.set("status", "finished");
    $app.save(t);
  } else {
    pairNextRound(t);
  }
}

function startTournament(t) {
  const n = $app.countRecords("tournament_entries", $dbx.exp("tournament = {:t}", { t: t.id }));
  t.set("status", "running");
  t.set("rounds", Math.min(4, Math.max(1, n - 1)));
  t.set("current_round", 0);
  $app.save(t);
  pairNextRound(t);
  advanceIfRoundDone(t.id);
}

function nextSaturday() {
  const d = new Date();
  const days = (6 - d.getUTCDay() + 7) % 7 || 7;
  const s = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + days, 18, 0, 0));
  return s.getTime();
}

/** Runs on each visit to the tournaments page: roll over, start, create, and settle abandoned games. */
function housekeeping() {
  const nowMs = Date.now();
  // Abandoned games: no move for 24 hours, the side to move loses on time.
  const running = $app.findRecordsByFilter("tournaments", "status = 'running'", "", 20, 0);
  running.forEach((t) => {
    const games = $app.findRecordsByFilter("tournament_games", "tournament = {:t} && status = 'active'", "", 100, 0, { t: t.id });
    games.forEach((tg) => {
      try {
        const room = $app.findFirstRecordByFilter("rooms", "code = {:c}", { c: tg.getString("room_code") });
        if (room.getString("status") !== "active") return;
        if (nowUnix() - room.getDateTime("updated").unix() < STALE_SECONDS) return;
        const turn = replay(splitMoves(room)).turn();
        finishRoom(room, turn === "w" ? "0-1" : "1-0", "timeout");
      } catch (err) {
        $app.logger().error("stale game check failed", "error", String(err));
      }
    });
  });

  const open = $app.findRecordsByFilter("tournaments", "status = 'registration'", "starts_at", 20, 0);
  open.forEach((t) => {
    const startsMs = t.getDateTime("starts_at").unix() * 1000;
    if (startsMs > nowMs) return;
    const n = $app.countRecords("tournament_entries", $dbx.exp("tournament = {:t}", { t: t.id }));
    if (n >= (t.getInt("min_players") || 4)) startTournament(t);
    else {
      t.set("starts_at", toPbDate(startsMs + 7 * 24 * 3600 * 1000 * Math.max(1, Math.ceil((nowMs - startsMs) / (7 * 24 * 3600 * 1000)))));
      $app.save(t);
    }
  });

  const live = $app.findRecordsByFilter("tournaments", "status = 'registration' || status = 'running'", "", 1, 0);
  if (live.length === 0) {
    const t = new Record($app.findCollectionByNameOrId("tournaments"));
    t.set("name", "Graduation Cup");
    t.set("description", "A Swiss-style tournament for Academy graduates. Up to 4 rounds, one game per round, played live in a match room.");
    t.set("starts_at", toPbDate(nextSaturday()));
    t.set("min_players", 4);
    t.set("max_players", 16);
    t.set("status", "registration");
    t.set("rounds", 0);
    t.set("current_round", 0);
    t.set("low_count_plan", "If fewer than 4 players have registered when the start time passes, the cup moves to the following week and everyone keeps their seat. Meanwhile you can warm up against the practice coach.");
    t.set("eligibility", "Finish the Sorting assessment and sign in to register. Guests cannot enter.");
    $app.save(t);
  }
}

module.exports = {
  START_FEN,
  splitMoves,
  replay,
  seatOf,
  playerName,
  createRoom,
  finishRoom,
  resultFromGame,
  housekeeping,
  startTournament,
};
