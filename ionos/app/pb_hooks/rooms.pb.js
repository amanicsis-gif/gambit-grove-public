// Multiplayer rooms. Every move is checked against the rules here, so nobody can cheat from the browser.

routerAdd("POST", "/api/rooms", (e) => {
  const lib = require(`${__hooks}/gg_lib.cjs`);
  const body = e.requestInfo().body;
  let color = String(body.color || "white");
  if (color !== "white" && color !== "black") color = Math.random() < 0.5 ? "white" : "black";
  const me = e.auth;
  const fields = { status: "waiting", public: !!body.public };
  fields[color] = me;

  const challengeTo = String(body.challenge_to || "");
  if (challengeTo) {
    try {
      $app.findFirstRecordByFilter("friends", "owner = {:a} && friend = {:b}", { a: me.id, b: challengeTo });
      fields.challengeTo = challengeTo;
    } catch (_) {
      return e.json(403, { message: "You can only challenge your friends." });
    }
  }
  const room = lib.createRoom(fields);
  return e.json(200, room);
}, $apis.requireAuth("players"));

routerAdd("GET", "/api/rooms/{code}", (e) => {
  try {
    const room = $app.findFirstRecordByFilter("rooms", "code = {:c}", { c: e.request.pathValue("code") });
    return e.json(200, room);
  } catch (_) {
    return e.json(404, { message: "Room not found" });
  }
});

routerAdd("POST", "/api/rooms/{code}/join", (e) => {
  const lib = require(`${__hooks}/gg_lib.cjs`);
  let room;
  try {
    room = $app.findFirstRecordByFilter("rooms", "code = {:c}", { c: e.request.pathValue("code") });
  } catch (_) {
    return e.json(404, { message: "Room not found" });
  }
  const me = e.auth;
  if (lib.seatOf(room, me.id)) return e.json(200, room);
  if (room.getString("status") !== "waiting") return e.json(409, { message: "This room is already full." });
  const whiteFree = !room.getString("white_player");
  const blackFree = !room.getString("black_player");
  if (!whiteFree && !blackFree) return e.json(409, { message: "This room is already full." });
  const seat = whiteFree ? "white" : "black";
  room.set(seat + "_player", me.id);
  room.set(seat + "_name", lib.playerName(me));
  room.set("status", "active");
  $app.save(room);
  return e.json(200, room);
}, $apis.requireAuth("players"));

routerAdd("POST", "/api/rooms/{code}/move", (e) => {
  const lib = require(`${__hooks}/gg_lib.cjs`);
  let room;
  try {
    room = $app.findFirstRecordByFilter("rooms", "code = {:c}", { c: e.request.pathValue("code") });
  } catch (_) {
    return e.json(404, { message: "Room not found" });
  }
  const seat = lib.seatOf(room, e.auth.id);
  if (!seat) return e.json(403, { message: "You are not playing in this room." });
  if (room.getString("status") !== "active") return e.json(409, { message: "This game is not in progress." });

  const uci = String(e.requestInfo().body.uci || "");
  if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) return e.json(400, { message: "That move could not be read." });

  const moves = lib.splitMoves(room);
  const g = lib.replay(moves);
  if (g.turn() !== seat) return e.json(409, { message: "It is not your turn." });
  let played;
  try {
    played = g.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.length > 4 ? uci[4] : undefined });
  } catch (_) {
    return e.json(400, { message: "That move is not allowed." });
  }
  moves.push(played.san);
  room.set("moves", moves.join(" "));
  room.set("fen", g.fen());
  $app.save(room);
  const end = lib.resultFromGame(g, seat);
  if (end) lib.finishRoom(room, end.result, end.reason);
  return e.json(200, room);
}, $apis.requireAuth("players"));

routerAdd("POST", "/api/rooms/{code}/resign", (e) => {
  const lib = require(`${__hooks}/gg_lib.cjs`);
  let room;
  try {
    room = $app.findFirstRecordByFilter("rooms", "code = {:c}", { c: e.request.pathValue("code") });
  } catch (_) {
    return e.json(404, { message: "Room not found" });
  }
  const seat = lib.seatOf(room, e.auth.id);
  if (!seat) return e.json(403, { message: "You are not playing in this room." });
  const status = room.getString("status");
  if (status === "finished") return e.json(409, { message: "This game has already finished." });
  if (status === "waiting") {
    // Nobody has joined yet: closing the room simply removes it.
    $app.delete(room);
    return e.json(200, { closed: true });
  }
  lib.finishRoom(room, seat === "w" ? "0-1" : "1-0", "resignation");
  return e.json(200, room);
}, $apis.requireAuth("players"));
