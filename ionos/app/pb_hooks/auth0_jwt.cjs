// Checks an Auth0 access token (RS256) without trusting anything the browser says about it.
// Loaded with require() from inside the handler. `sha256hex` is passed in so this file stays plain JavaScript.

const DIGEST_INFO_SHA256 = "3031300d060960864801650304020105000420";
const LEEWAY = 60; // seconds of clock drift allowed

function b64urlToBytes(s) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  const str = String(s).replace(/=+$/, "");
  if (!/^[A-Za-z0-9_-]*$/.test(str) || str.length % 4 === 1) throw new Error("bad base64url");
  const out = [];
  let bits = 0;
  let acc = 0;
  for (let i = 0; i < str.length; i++) {
    acc = (acc << 6) | alphabet.indexOf(str[i]);
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push((acc >> bits) & 0xff);
      acc &= (1 << bits) - 1;
    }
  }
  return out;
}

function bytesToHex(bytes) {
  let h = "";
  for (let i = 0; i < bytes.length; i++) h += (bytes[i] < 16 ? "0" : "") + bytes[i].toString(16);
  return h;
}

function bytesToText(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return decodeURIComponent(escape(s));
}

function modPow(base, exp, mod) {
  let result = 1n;
  let b = base % mod;
  let e = exp;
  while (e > 0n) {
    if (e & 1n) result = (result * b) % mod;
    b = (b * b) % mod;
    e >>= 1n;
  }
  return result;
}

function verifyRs256(signingInput, sigBytes, jwk, sha256hex) {
  const nBytes = b64urlToBytes(jwk.n);
  while (nBytes.length && nBytes[0] === 0) nBytes.shift();
  const k = nBytes.length;
  if (k < 256) throw new Error("signing key too small");
  if (sigBytes.length !== k) return false;
  const n = BigInt("0x" + bytesToHex(nBytes));
  const e = BigInt("0x" + bytesToHex(b64urlToBytes(jwk.e)));
  if (e < 3n || e % 2n === 0n) throw new Error("bad exponent");
  const s = BigInt("0x" + bytesToHex(sigBytes));
  if (s >= n) return false;
  let em = modPow(s, e, n).toString(16);
  while (em.length < k * 2) em = "0" + em;
  const padLen = k - 3 - (DIGEST_INFO_SHA256.length / 2 + 32);
  const expected = "0001" + "ff".repeat(padLen) + "00" + DIGEST_INFO_SHA256 + sha256hex(signingInput);
  return em === expected;
}

/**
 * Returns the verified claims, or throws an Error whose message says which check failed.
 * cfg: { issuer, audience, clientId }   jwks: { keys: [...] }
 */
function verifyAccessToken(token, cfg, jwks, sha256hex, nowSeconds) {
  const parts = String(token).split(".");
  if (parts.length !== 3 || parts.some((p) => !p)) throw new Error("not a signed token");
  const header = JSON.parse(bytesToText(b64urlToBytes(parts[0])));
  if (header.alg !== "RS256") throw new Error("unexpected signing method");
  if (!header.kid) throw new Error("no key id");

  const keys = (jwks && jwks.keys) || [];
  const jwk = keys.find((k) => k && k.kid === header.kid && k.kty === "RSA" && (!k.use || k.use === "sig") && (!k.alg || k.alg === "RS256"));
  if (!jwk) throw new Error("signing key not found");

  if (!verifyRs256(parts[0] + "." + parts[1], b64urlToBytes(parts[2]), jwk, sha256hex)) throw new Error("bad signature");

  const c = JSON.parse(bytesToText(b64urlToBytes(parts[1])));
  const now = nowSeconds;
  if (c.iss !== cfg.issuer) throw new Error("wrong issuer");
  const aud = Array.isArray(c.aud) ? c.aud : [c.aud];
  if (aud.indexOf(cfg.audience) === -1) throw new Error("wrong audience");
  if (c.azp !== cfg.clientId) throw new Error("token was issued to a different app");
  if (typeof c.exp !== "number" || c.exp + LEEWAY < now) throw new Error("expired");
  if (typeof c.nbf === "number" && c.nbf - LEEWAY > now) throw new Error("not valid yet");
  if (typeof c.iat === "number" && c.iat - LEEWAY > now) throw new Error("issued in the future");
  if (typeof c.sub !== "string" || !c.sub || c.sub.length > 200) throw new Error("no subject");
  if (/@clients$/.test(c.sub) || c.gty === "client-credentials") throw new Error("not a person");
  return c;
}

module.exports = { verifyAccessToken, b64urlToBytes };
