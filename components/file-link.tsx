"use client";

import { Paperclip } from "lucide-react";
import { useLang } from "@/lib/i18n";

/** Link naar het bewaarde bestand van een factuur (privé, alleen zichtbaar als je bent ingelogd). */
export function FileLink({ path }: { path: string }) {
  const { lang } = useLang();
  return (
    <a
      href={`/api/file?path=${encodeURIComponent(path)}`}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-sm font-medium text-primary hover:bg-primary/20"
    >
      <Paperclip className="size-3.5" />
      {lang === "es" ? "Ver factura" : "Bekijk factuur"}
    </a>
  );
}
