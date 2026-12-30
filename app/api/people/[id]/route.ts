import { NextResponse } from "next/server";
import { authMode, isAuthed } from "@/lib/auth";
import { getSql, ready } from "@/lib/db";

const MAX_BYTES = 2_000_000;
const LISTS = ["clients", "incomes", "debts", "homeCosts", "invoices", "expenses", "paid"] as const;

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (authMode() === "misconfigured") return NextResponse.json({ error: "misconfigured" }, { status: 503 });
  if (!isAuthed(req)) return NextResponse.json({ error: "login" }, { status: 401 });
  const { id } = await params;
  if (!/^[a-z0-9]{4,32}$/.test(id)) return NextResponse.json({ error: "bad_id" }, { status: 400 });

  const text = await req.text();
  if (text.length > MAX_BYTES) return NextResponse.json({ error: "too_big" }, { status: 413 });
  let body: { name?: unknown; data?: Record<string, unknown> };
  try {
    body = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  const { name, data } = body;
  if (typeof name !== "string" || name.length > 60 || !data || typeof data !== "object" || LISTS.some((k) => !Array.isArray(data[k]))) {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  const sql = getSql();
  if (!sql) return NextResponse.json({ error: "no_db" }, { status: 503 });
  try {
    await ready(sql);
    await sql`
      insert into people (id, name, data) values (${id}, ${name}, ${sql.json(data as never)})
      on conflict (id) do update set name = excluded.name, data = excluded.data, updated_at = now()`;
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("people PUT", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "db" }, { status: 502 });
  }
}
