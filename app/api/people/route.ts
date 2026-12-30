import { NextResponse } from "next/server";
import { authMode, isAuthed } from "@/lib/auth";
import { getSql, ready } from "@/lib/db";

export async function GET(req: Request) {
  if (authMode() === "misconfigured") return NextResponse.json({ error: "misconfigured" }, { status: 503 });
  if (!isAuthed(req)) return NextResponse.json({ error: "login" }, { status: 401 });
  const sql = getSql();
  if (!sql) return NextResponse.json({ error: "no_db" }, { status: 503 });
  try {
    await ready(sql);
    const rows = await sql`select id, name, data from people order by created_at, id`;
    return NextResponse.json(rows, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    console.error("people GET", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "db" }, { status: 502 });
  }
}
