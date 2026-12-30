import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { authMode, isAuthed } from "@/lib/auth";

export const BLOB_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"];

/** Is Blob gekoppeld? Dan uploadt de browser bestanden rechtstreeks (zonder de 4,5 MB-limiet van de server). */
export async function GET() {
  return NextResponse.json({ enabled: Boolean(process.env.BLOB_READ_WRITE_TOKEN) });
}

export async function POST(req: Request) {
  if (authMode() === "misconfigured" || !isAuthed(req)) return NextResponse.json({ error: "login" }, { status: 401 });
  if (!process.env.BLOB_READ_WRITE_TOKEN) return NextResponse.json({ error: "no_blob" }, { status: 503 });
  const body = (await req.json()) as HandleUploadBody;
  try {
    const json = await handleUpload({
      body,
      request: req,
      onBeforeGenerateToken: async (pathname) => {
        if (!/^facturas\/[\w.\- ]+$/.test(pathname) || pathname.includes("..")) throw new Error("bad_path");
        return { allowedContentTypes: BLOB_TYPES, maximumSizeInBytes: 25 * 1024 * 1024, addRandomSuffix: true };
      },
    });
    return NextResponse.json(json);
  } catch (e) {
    console.error("blob upload", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "upload" }, { status: 400 });
  }
}
