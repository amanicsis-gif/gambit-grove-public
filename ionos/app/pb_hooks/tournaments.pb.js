// Graduation tournaments. Nothing here runs on a timer: starting, pairing and finishing
// all happen on the next visit or the next finished game.

routerAdd("GET", "/api/tournaments/refresh", (e) => {
  const lib = require(`${__hooks}/gg_lib.cjs`);
  try {
    lib.housekeeping();
  } catch (err) {
    $app.logger().error("tournament refresh failed", "error", String(err));
  }
  return e.json(200, { ok: true });
});

routerAdd("POST", "/api/tournaments/{id}/register", (e) => {
  const lib = require(`${__hooks}/gg_lib.cjs`);
  let t;
  try {
    t = $app.findRecordById("tournaments", e.request.pathValue("id"));
  } catch (_) {
    return e.json(404, { message: "Tournament not found" });
  }
  const me = e.auth;
  if (me.getBool("guest")) return e.json(403, { message: "Create an account to enter." });
  if (!me.getString("house")) return e.json(403, { message: "Complete the Sorting assessment first." });
  if (t.getString("status") !== "registration") return e.json(409, { message: "Registration is closed." });
  const count = $app.countRecords("tournament_entries", $dbx.exp("tournament = {:t}", { t: t.id }));
  try {
    $app.findFirstRecordByFilter("tournament_entries", "tournament = {:t} && player = {:p}", { t: t.id, p: me.id });
    return e.json(200, { ok: true });
  } catch (_) {}
  if (count >= (t.getInt("max_players") || 16)) return e.json(409, { message: "This tournament is full." });
  const entry = new Record($app.findCollectionByNameOrId("tournament_entries"));
  entry.set("tournament", t.id);
  entry.set("player", me.id);
  entry.set("name", lib.playerName(me));
  entry.set("house", me.getString("house"));
  entry.set("score", 0);
  $app.save(entry);
  return e.json(200, { ok: true });
}, $apis.requireAuth("players"));

routerAdd("POST", "/api/tournaments/{id}/withdraw", (e) => {
  let t;
  try {
    t = $app.findRecordById("tournaments", e.request.pathValue("id"));
  } catch (_) {
    return e.json(404, { message: "Tournament not found" });
  }
  if (t.getString("status") !== "registration") return e.json(409, { message: "The tournament has already started." });
  try {
    const entry = $app.findFirstRecordByFilter("tournament_entries", "tournament = {:t} && player = {:p}", { t: t.id, p: e.auth.id });
    $app.delete(entry);
  } catch (_) {}
  return e.json(200, { ok: true });
}, $apis.requireAuth("players"));
