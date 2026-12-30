"use client";

import { Login } from "@/components/login";
import { useLang, type Lang } from "@/lib/i18n";

const COPY: Record<Lang, { hello: string; sub: string }> = {
  es: {
    hello: "¡Hola, Tom y Martina!",
    sub: "Facturas, gastos e impuestos claros, para que vosotros solo tengáis que vivir. 🌴",
  },
  nl: {
    hello: "Hoi, Tom en Martina!",
    sub: "Facturen, kosten en belasting helder, zodat jullie vooral kunnen leven. 🌴",
  },
};

export function Welcome({ onUnlocked }: { onUnlocked: () => void }) {
  const { lang } = useLang();
  const c = COPY[lang];
  return (
    <div className="animate-float-up mx-auto flex max-w-xl flex-col items-center gap-8 rounded-3xl border-2 border-border bg-gradient-to-b from-violet-50 to-card px-6 py-12 text-center sm:px-10 sm:py-16">
      <div className="text-6xl sm:text-7xl" aria-hidden>
        <span className="animate-hand-wave">👋</span>
      </div>
      <div className="space-y-3">
        <h2 className="text-4xl font-bold tracking-tight sm:text-5xl">
          {c.hello}
        </h2>
        <p className="text-lg text-muted-foreground">{c.sub}</p>
      </div>

      <div className="w-full rounded-2xl border-2 border-border bg-card p-5 sm:p-6">
        <Login onDone={onUnlocked} />
      </div>
    </div>
  );
}
