"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLang, type Lang } from "@/lib/i18n";

const COPY: Record<Lang, { title: string; hint: string; password: string; enter: string; wrong: string; busy: string; error: string; misconfigured: string }> = {
  es: {
    title: "Tu contraseña, por favor 🔐",
    hint: "Tus datos fiscales están protegidos.",
    password: "Contraseña",
    enter: "Entrar",
    wrong: "Contraseña incorrecta.",
    busy: "Demasiados intentos. Espera un minuto.",
    error: "Algo ha fallado. Inténtalo otra vez.",
    misconfigured: "Falta configurar la contraseña en el servidor (APP_PASSWORD y AUTH_SECRET).",
  },
  nl: {
    title: "Je wachtwoord, alsjeblieft 🔐",
    hint: "Jullie belastinggegevens zijn beschermd.",
    password: "Wachtwoord",
    enter: "Binnenkomen",
    wrong: "Verkeerd wachtwoord.",
    busy: "Te veel pogingen. Wacht even een minuut.",
    error: "Er ging iets mis. Probeer het nog eens.",
    misconfigured: "Het wachtwoord is nog niet ingesteld op de server (APP_PASSWORD en AUTH_SECRET).",
  },
};

export function Login({ onDone }: { onDone: () => void }) {
  const { lang } = useLang();
  const c = COPY[lang];
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Lokaal zonder wachtwoord: meteen door
  useEffect(() => {
    fetch("/api/auth")
      .then((r) => r.json())
      .then((j: { mode?: string; authed?: boolean }) => {
        if (j.mode === "open" || j.authed) onDone();
        else if (j.mode === "misconfigured") setError(c.misconfigured);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (res.ok) return onDone();
      setError(res.status === 401 ? c.wrong : res.status === 429 ? c.busy : res.status === 503 ? c.misconfigured : c.error);
    } catch {
      setError(c.error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex w-full flex-col gap-4 text-center">
      <p className="text-xl font-semibold">{c.title}</p>
      <Input
        type="password"
        autoFocus
        autoComplete="current-password"
        placeholder={c.password}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        className="h-14 rounded-full px-6 text-center text-lg"
      />
      {error && <p className="text-base text-destructive">{error}</p>}
      <Button type="submit" size="lg" className="h-14 rounded-full text-lg" disabled={busy || !password}>
        {c.enter} 🎉
      </Button>
    </form>
  );
}
