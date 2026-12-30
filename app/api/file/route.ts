import { get } from "@vercel/blob";
import { NextResponse } from "next/server";
import { authMode, isAuthed } from "@/lib/auth";

/** Opent een bewaarde factuur. Het bestand is privé: alleen wie is ingelogd komt erbij. */
export async function GET(req: Request) {
  if (authMode() === "misconfigured" || !isAuthed(req)) return NextResponse.json({ error: "login" }, { status: 401 });
  const path = new URL(req.url).searchParams.get("path") ?? "";
  if (!/^facturas\/[\w.\- ]+$/.test(path) || path.includes("..")) return NextResponse.json({ error: "bad_path" }, { status: 400 });
  try {
    const blob = await get(path, { access: "private" });
    if (!blob || blob.statusCode !== 200) return NextResponse.json({ error: "not_found" }, { status: 404 });
    return new Response(blob.stream, {
      headers: {
        "content-type": blob.blob.contentType,
        "content-disposition": "inline",
        "cache-control": "private, max-age=3600",
        "x-content-type-options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
}
