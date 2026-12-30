import { createHash, createHmac, timingSafeEqual } from "crypto";

export const COOKIE = "autonomo-session";
export const MAX_AGE = 30 * 24 * 60 * 60;

/**
 * open          = geen APP_PASSWORD en geen productie: lokaal ontwikkelen zonder slot
 * password      = APP_PASSWORD + AUTH_SECRET staan ingesteld
 * misconfigured = productie zonder wachtwoord of zonder geheim: alles dicht
 */
export function authMode(): "open" | "password" | "misconfigured" {
  const pw = process.env.APP_PASSWORD;
  if (!pw) return process.env.NODE_ENV === "production" ? "misconfigured" : "open";
  return (process.env.AUTH_SECRET ?? "").length >= 16 ? "password" : "misconfigured";
}

const sign = (payload: string) => createHmac("sha256", process.env.AUTH_SECRET ?? "").update(payload).digest("base64url");

export function makeToken() {
  const exp = String(Math.floor(Date.now() / 1000) + MAX_AGE);
  return `${exp}.${sign(exp)}`;
}

function verifyToken(token: string | undefined) {
  if (!token) return false;
  const [exp, sig] = token.split(".");
  if (!exp || !sig || Number(exp) < Date.now() / 1000) return false;
  const a = Buffer.from(sig);
  const b = Buffer.from(sign(exp));
  return a.length === b.length && timingSafeEqual(a, b);
}

export function checkPassword(input: string) {
  const hash = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(hash(input), hash(process.env.APP_PASSWORD ?? ""));
}

export function isAuthed(req: Request) {
  const mode = authMode();
  if (mode === "open") return true;
  if (mode === "misconfigured") return false;
  const m = /(?:^|;\s*)autonomo-session=([^;]+)/.exec(req.headers.get("cookie") ?? "");
  return verifyToken(m?.[1]);
}
