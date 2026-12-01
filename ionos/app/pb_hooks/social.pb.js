// Friend invite links.

routerAdd("POST", "/api/invites", (e) => {
  const lib = require(`${__hooks}/gg_lib.cjs`);
  if (e.auth.getBool("guest")) return e.json(403, { message: "Create an account to invite friends." });
  const rec = new Record($app.findCollectionByNameOrId("invites"));
  rec.set("code", $security.randomStringWithAlphabet(10, "abcdefghjkmnpqrstuvwxyz23456789"));
  rec.set("inviter", e.auth.id);
  $app.save(rec);
  return e.json(200, { code: rec.getString("code"), inviter_name: lib.playerName(e.auth) });
}, $apis.requireAuth("players"));

routerAdd("GET", "/api/invites/{code}", (e) => {
  const lib = require(`${__hooks}/gg_lib.cjs`);
  try {
    const inv = $app.findFirstRecordByFilter("invites", "code = {:c}", { c: e.request.pathValue("code") });
    const who = $app.findRecordById("players", inv.getString("inviter"));
    return e.json(200, { code: inv.getString("code"), inviter_id: who.id, inviter_name: lib.playerName(who) });
  } catch (_) {
    return e.json(404, { message: "Invite not found" });
  }
});

routerAdd("POST", "/api/invites/{code}/accept", (e) => {
  const lib = require(`${__hooks}/gg_lib.cjs`);
  if (e.auth.getBool("guest")) return e.json(403, { message: "Create an account to accept invites." });
  let inv;
  try {
    inv = $app.findFirstRecordByFilter("invites", "code = {:c}", { c: e.request.pathValue("code") });
  } catch (_) {
    return e.json(404, { message: "Invite not found" });
  }
  const inviterId = inv.getString("inviter");
  if (inviterId === e.auth.id) return e.json(400, { message: "You cannot befriend yourself." });
  const link = (a, b) => {
    try {
      $app.findFirstRecordByFilter("friends", "owner = {:a} && friend = {:b}", { a: a, b: b });
    } catch (_) {
      const f = new Record($app.findCollectionByNameOrId("friends"));
      f.set("owner", a);
      f.set("friend", b);
      $app.save(f);
    }
  };
  link(e.auth.id, inviterId);
  link(inviterId, e.auth.id);
  const who = $app.findRecordById("players", inviterId);
  return e.json(200, { friend_id: who.id, friend_name: lib.playerName(who) });
}, $apis.requireAuth("players"));
