"use client";

import { useLang, type Lang } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const LANGS: { id: Lang; label: string }[] = [
  { id: "es", label: "ES" },
  { id: "nl", label: "NL" },
];

export function PageHeader() {
  const { t, lang, setLang } = useLang();
  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-lg font-semibold text-primary-foreground">
          €
        </span>
        <h1 className="text-2xl font-semibold tracking-tight">{t.appTitle}</h1>
      </div>
      <div className="flex rounded-full bg-muted p-1 ring-1 ring-border" role="group" aria-label="Taal / Idioma">
        {LANGS.map((l) => (
          <button
            key={l.id}
            type="button"
            onClick={() => setLang(l.id)}
            aria-pressed={lang === l.id}
            className={cn(
              "rounded-full px-4 py-2 text-sm font-semibold transition-colors",
              lang === l.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {l.label}
          </button>
        ))}
      </div>
    </header>
  );
}

export function PageFooter() {
  const { t } = useLang();
  return <footer className="text-sm text-muted-foreground">{t.footer}</footer>;
}
