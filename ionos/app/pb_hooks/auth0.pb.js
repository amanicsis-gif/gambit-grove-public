// Social sign-in through Auth0 (authorization code flow with PKCE, run in the browser).
// The tenant address, the app's public id and the API audience live in auth0.json — none of them is a secret.
// The browser only hands over the access token it received. Everything about who the person is
// is decided here: the token's signature, issuer, audience, expiry and the app it was issued to are all
// checked before a local session is issued, and accounts are keyed by verified issuer + subject only.

routerAdd("GET", "/api/auth0-config", (e) => {
  let cfg = {};
  try {
    cfg = JSON.parse(toString($os.readFile(`${__hooks}/auth0.json`)));
  } catch (_) {}
  const domain = String(cfg.domain || "").trim().replace(/^https?:\/\//, "").replace(/\/+$/, "");
  const clientId = String(cfg.clientId || "").trim();
  const audience = String(cfg.audience || "").trim();
  return e.json(200, { configured: !!(domain && clientId && audience), domain: domain, clientId: clientId, audience: audience });
});

routerAdd("POST", "/api/auth0-login", (e) => {
  const { verifyAccessToken } = require(`${__hooks}/auth0_jwt.cjs`);

  let cfg = {};
  try {
    cfg = JSON.parse(toString($os.readFile(`${__hooks}/auth0.json`)));
  } catch (_) {}
  const domain = String(cfg.domain || "").trim().replace(/^https?:\/\//, "").replace(/\/+$/, "");
  const clientId = String(cfg.clientId || "").trim();
  const audience = String(cfg.audience || "").trim();
  if (!domain || !clientId || !audience) return e.json(503, { message: "Social sign-in is not set up yet." });
  const issuer = `https://${domain}/`;

  const refuse = (why) => {
    $app.logger().warn("auth0 sign-in refused", "reason", why);
    return e.json(401, { message: "Sign-in was not accepted. Please try again." });
  };

  const accessToken = String(e.requestInfo().body.access_token || "");
  if (!accessToken || accessToken.length > 6000) return e.json(400, { message: "Sign-in could not be completed." });

  // 1. Fetch the tenant's public signing keys ourselves (never from the browser).
  let jwks;
  try {
    const res = $http.send({ url: `${issuer}.well-known/jwks.json`, method: "GET", timeout: 10 });
    if (res.statusCode !== 200 || !res.json || !Array.isArray(res.json.keys)) throw new Error("status " + res.statusCode);
    jwks = res.json;
  } catch (err) {
    $app.logger().error("auth0 keys unavailable", "error", String(err));
    return e.json(502, { message: "Could not reach the sign-in service. Please try again." });
  }

  // 2. Signature, exact issuer, API audience, expiry and authorised app.
  let claims;
  try {
    claims = verifyAccessToken(accessToken, { issuer: issuer, audience: audience, clientId: clientId }, jwks, (s) => $security.sha256(s), Math.floor(Date.now() / 1000));
  } catch (err) {
    return refuse(String(err && err.message ? err.message : err));
  }

  // The account key is the verified issuer and subject together. Nothing else identifies a person.
  const identity = `${claims.iss}|${claims.sub}`;

  // 3. Display details only (name, picture). Asked of Auth0 by the server using the verified token;
  //    a failure here never blocks sign-in and nothing here is used to find or link an account.
  let displayName = "";
  let picture = "";
  try {
    const res = $http.send({ url: `${issuer}userinfo`, method: "GET", headers: { Authorization: `Bearer ${accessToken}` }, timeout: 10 });
    if (res.statusCode === 200 && res.json && res.json.sub === claims.sub) {
      displayName = String(res.json.name || res.json.nickname || "").trim().slice(0, 40);
      const pic = String(res.json.picture || "");
      if (/^https:\/\/[^\s]+$/.test(pic) && pic.length <= 400) picture = pic;
    }
  } catch (_) {}
  if (!displayName) displayName = "Player";

  const find = () => {
    try {
      return $app.findFirstRecordByFilter("players", "auth0_sub = {:k}", { k: identity });
    } catch (_) {
      return null;
    }
  };

  let player = find();
  if (!player) {
    const rec = new Record($app.findCollectionByNameOrId("players"));
    // A made-up address that belongs to no one: never the person's real email, so nobody can be locked out of
    // (or into) an account by email, and password sign-in can never reach a social account.
    rec.set("email", `s-${$security.randomString(20).toLowerCase()}@social.invalid`);
    rec.set("emailVisibility", false);
    rec.setPassword($security.randomString(48));
    rec.set("verified", false);
    rec.set("guest", false);
    rec.set("name", displayName);
    if (picture) rec.set("avatar_url", picture);
    rec.set("auth0_sub", identity);
    try {
      $app.save(rec);
      player = rec;
    } catch (err) {
      // Two sign-ins at the same moment: the other one won, so use its account.
      player = find();
      if (!player) {
        $app.logger().error("auth0 account not created", "error", String(err));
        return e.json(500, { message: "We couldn't finish signing you in. Please try again." });
      }
    }
  }

  return $apis.recordAuthResponse(e, player, "auth0");
});
