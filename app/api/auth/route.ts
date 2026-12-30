import { NextResponse } from "next/server";
import { authMode, checkPassword, COOKIE, isAuthed, makeToken, MAX_AGE } from "@/lib/auth";

const attempts = new Map<string, number[]>();

export async function GET(req: Request) {
  return NextResponse.json({ mode: authMode(), authed: isAuthed(req) });
}

export async function POST(req: Request) {
  const mode = authMode();
  if (mode === "misconfigured") return NextResponse.json({ error: "misconfigured" }, { status: 503 });
  if (mode === "open") return NextResponse.json({ ok: true });

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const now = Date.now();
  const list = (attempts.get(ip) ?? []).filter((t) => now - t < 60_000);
  list.push(now);
  attempts.set(ip, list);
  if (list.length > 8) return NextResponse.json({ error: "rate_limited" }, { status: 429 });

  const body = (await req.json().catch(() => ({}))) as { password?: unknown };
  if (typeof body.password !== "string" || !checkPassword(body.password)) {
    return NextResponse.json({ error: "wrong" }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, makeToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
  return res;
}
