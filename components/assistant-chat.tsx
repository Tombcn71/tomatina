"use client";

import { Mic, SendHorizontal, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Waveform } from "@/components/waveform";
import { useLang, type Lang } from "@/lib/i18n";
import { getRecognition, type Recognition } from "@/lib/speech";
import { cn } from "@/lib/utils";

interface Dossier {
  title: string;
  debt: string;
  amount?: number;
  installments?: number;
  firstPaymentDate?: string;
  reason: string;
  documents: string[];
  steps: string[];
  sedeUrl?: string;
}
type Item = { role: "user" | "assistant"; text: string } | { role: "card"; d: Dossier };

const TYPE_SPEED = 14;
const SPEECH: Record<Lang, string> = { es: "es-ES", nl: "nl-NL" };

const COPY: Record<
  Lang,
  {
    pill: string;
    titlePrefix: string;
    ask: string;
    placeholder: string;
    listening: string;
    send: string;
    mic: string;
    micTip: string;
    close: string;
    open: string;
    error: string;
    noKey: string;
    noDb: string;
    login: string;
    busy: string;
    greeting: string;
  }
> = {
  es: {
    pill: "Pregúntale al asistente",
    titlePrefix: "Asistente inteligente",
    ask: "Pregúntame lo que quieras…",
    placeholder: "Escribe o pulsa el micrófono…",
    listening: "Te escucho…",
    send: "Enviar",
    mic: "Habla con el chat",
    micTip: "Pulsa el micrófono y cuéntamelo con tu voz.",
    close: "Cerrar",
    open: "Abrir chat",
    error: "Ahora mismo no puedo responder. Inténtalo de nuevo en un momento.",
    noKey: "Falta la clave de la IA (ANTHROPIC_API_KEY) en el servidor.",
    noDb: "La base de datos no está conectada (DATABASE_URL).",
    login: "La sesión ha caducado. Vuelve a entrar con la contraseña.",
    busy: "Demasiadas peticiones. Espera un minuto.",
    greeting: "¡Hola! Soy tu asistente de autónomos. Puedo mirar tus datos, apuntar o corregir facturas y gastos y preparar trámites como un aplazamiento. Puedes escribirme en español o en neerlandés. ¿Qué necesitas?",
  },
  nl: {
    pill: "Vraag het de assistent",
    titlePrefix: "Slimme assistent",
    ask: "Vraag me wat je wilt…",
    placeholder: "Typ of tik op de microfoon…",
    listening: "Ik luister…",
    send: "Versturen",
    mic: "Praat met de chat",
    micTip: "Tik op de microfoon en vertel het met je stem.",
    close: "Sluiten",
    open: "Chat openen",
    error: "Ik kan nu even niet antwoorden. Probeer het zo nog eens.",
    noKey: "De AI-sleutel (ANTHROPIC_API_KEY) ontbreekt op de server.",
    noDb: "De database is niet gekoppeld (DATABASE_URL).",
    login: "Je sessie is verlopen. Log opnieuw in met het wachtwoord.",
    busy: "Te veel verzoeken. Wacht even een minuut.",
    greeting: "Hoi! Ik ben je assistent voor autónomos. Ik kijk direct in je gegevens, noteer of corrigeer facturen en kosten en maak aanvragen klaar, zoals uitstel van betaling. Je kunt me in het Nederlands of Spaans schrijven. Wat heb je nodig?",
  },
};

const safeUrl = (u?: string) => {
  try {
    const h = new URL(u ?? "");
    return h.protocol === "https:" && /(\.|^)(gob\.es|seg-social\.es)$/.test(h.hostname) ? h.href : null;
  } catch {
    return null;
  }
};
const dossierText = (d: Dossier) =>
  [d.title, d.debt, d.amount ? `Importe: ${d.amount} €` : "", d.installments ? `Plazos: ${d.installments}` : "", d.firstPaymentDate ? `Primer pago: ${d.firstPaymentDate}` : "", "", d.reason, "", ...d.documents.map((x) => `- ${x}`)]
    .filter((x, i, a) => x || a[i - 1])
    .join("\n");

const bubble = "rounded-2xl rounded-bl-sm bg-white shadow-sm ring-1 ring-black/5";

function DossierCard({ d }: { d: Dossier }) {
  const [copied, setCopied] = useState(false);
  const url = safeUrl(d.sedeUrl);
  return (
    <div className={cn(bubble, "max-w-[96%] space-y-3 px-4 py-3")}>
      <p className="font-bold">{d.title}</p>
      <p className="text-muted-foreground">
        {d.debt}
        {d.amount ? ` · ${d.amount} €` : ""}
        {d.installments ? ` · ${d.installments}×` : ""}
      </p>
      <p className="rounded-xl bg-(--demo-soft)/60 p-3 whitespace-pre-line">{d.reason}</p>
      <ol className="list-decimal space-y-1 pl-5">
        {d.steps.map((s, i) => (
          <li key={i}>{s}</li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            navigator.clipboard?.writeText(dossierText(d));
            setCopied(true);
          }}
          className="rounded-full bg-white px-3.5 py-1.5 text-sm text-ink shadow-sm ring-1 ring-black/5 transition hover:bg-(--demo-soft)"
        >
          {copied ? "✓" : "Copiar"}
        </button>
        {url && (
          <a href={url} target="_blank" rel="noreferrer" className="rounded-full bg-(--demo-brand) px-3.5 py-1.5 text-sm text-(--demo-on)">
            Sede
          </a>
        )}
      </div>
    </div>
  );
}

export function AssistantChat({ personId, flush, reload }: { personId: string; flush: () => Promise<void>; reload: () => Promise<void> }) {
  const { lang } = useLang();
  const labels = COPY[lang];
  const greeting = labels.greeting;
  
  const [open, setOpen] = useState(false);
  // First time the chat opens, the mic pulses softly (a few seconds) so people notice they can talk.
  const [micHint, setMicHint] = useState<"idle" | "on" | "done">("idle");
  const [messages, setMessages] = useState<Item[]>([]);
  const [thinking, setThinking] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [chars, setChars] = useState(0);
  const [input, setInput] = useState("");
  const [listening, setListening] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const recognition = useRef<Recognition | null>(null);
  const canListen = useSyncExternalStore(
    () => () => {},
    () => Boolean(getRecognition()),
    () => false,
  );

  useEffect(() => {
    if (micHint !== "on") return;
    const id = setTimeout(() => setMicHint("done"), 9000);
    return () => clearTimeout(id);
  }, [micHint]);

  useEffect(() => {
    if (pending === null) return;
    if (chars < pending.length) {
      const id = setTimeout(() => setChars((c) => c + 1), TYPE_SPEED);
      return () => clearTimeout(id);
    }
    const id = setTimeout(() => {
      setMessages((m) => [...m, { role: "assistant", text: pending }]);
      setPending(null);
      setChars(0);
    }, 150);
    return () => clearTimeout(id);
  }, [pending, chars]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages, thinking, chars, open]);

  useEffect(() => () => recognition.current?.stop(), []);

  async function ask(question: string, base: Item[]) {
    const next: Item[] = [...base, { role: "user", text: question }];
    setMessages(next);
    setThinking(true);
    let reply = "";
    try {
      // Eerst opslaan wat nog niet in de database staat: de assistent leest rechtstreeks uit de database.
      await flush();
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          personId,
          messages: next.flatMap((m) => (m.role === "card" ? [] : [{ role: m.role, text: m.text }])),
        }),
      });
      if (!res.ok) {
        const e = (await res.json().catch(() => ({}))) as { error?: string };
        reply =
          e.error === "no_key" ? labels.noKey : e.error === "no_db" ? labels.noDb : e.error === "rate_limited" ? labels.busy : res.status === 401 ? labels.login : labels.error;
      } else {
        const out = (await res.json()) as { text?: string; cards?: Dossier[]; changed?: boolean };
        if (out.cards?.length) setMessages((m) => [...m, ...out.cards!.map((d) => ({ role: "card" as const, d }))]);
        if (out.changed) await reload();
        reply = out.text?.trim() || labels.error;
      }
    } catch {
      reply = labels.error;
    }
    setThinking(false);
    setChars(0);
    setPending(reply || labels.error);
  }

  function openChat() {
    setOpen(true);
    setMicHint((h) => (h === "idle" ? "on" : h));
    if (messages.length > 0 || pending !== null) return; // heropend: gesprek blijft staan
    setChars(0);
    setPending(greeting);
  }

  function submit(text = input) {
    setMicHint("done");
    const q = text.trim();
    if (!q || thinking || pending !== null) return;
    setInput("");
    void ask(q, messages);
  }

  function toggleMic() {
    setMicHint("done");
    if (listening) {
      recognition.current?.stop();
      return;
    }
    const Ctor = getRecognition();
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = SPEECH[lang];
    rec.interimResults = true;
    // Keep listening through short pauses; stop only after a real silence (or when the mic is tapped again).
    rec.continuous = true;
    let finalText = "";
    let silence: ReturnType<typeof setTimeout> | undefined;
    const armSilence = () => {
      clearTimeout(silence);
      silence = setTimeout(() => rec.stop(), 3000);
    };
    rec.onresult = (e) => {
      finalText = Array.from(e.results)
        .map((r) => r[0].transcript)
        .join("");
      setInput(finalText);
      armSilence();
    };
    rec.onend = () => {
      clearTimeout(silence);
      setListening(false);
      if (finalText.trim()) submit(finalText);
    };
    rec.onerror = () => {
      clearTimeout(silence);
      setListening(false);
    };
    recognition.current = rec;
    setListening(true);
    rec.start();
    armSilence();
  }

  const busy = thinking || pending !== null;
  const showTip = canListen && !messages.some((m) => m.role === "user") && !thinking && !listening;

  if (!open) {
    const pill =
      "animate-in fade-in zoom-in-75 relative flex items-center gap-2.5 overflow-hidden rounded-full bg-(--demo-brand) px-5 py-3.5 font-semibold whitespace-nowrap text-(--demo-on) shadow-[0_16px_34px_-8px_rgba(0,0,0,0.55),0_5px_12px_rgba(0,0,0,0.25)] ring-1 ring-black/10 duration-500 [animation-delay:1000ms] [animation-fill-mode:backwards] transition hover:shadow-[0_20px_40px_-8px_rgba(0,0,0,0.65),0_6px_14px_rgba(0,0,0,0.28)]";
    const shimmer = (
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-0 w-1/3 animate-shimmer bg-linear-to-r from-transparent via-white/50 to-transparent motion-reduce:hidden"
      />
    );
    return (
      <>
        {/* Computer: pil rechtsonder. */}
        <div className="fixed right-6 bottom-6 z-[70] hidden md:block">
          <button onClick={openChat} aria-label={labels.open} className={cn(pill, "px-6 hover:scale-105")}>
            {shimmer}
            <Sparkles className="relative size-5" />
            <span className="relative">{labels.pill}</span>
          </button>
        </div>
        {/* Telefoon: pil onderin het midden. */}
        <div className="fixed bottom-4 left-1/2 z-[70] w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 md:hidden">
          <button onClick={openChat} aria-label={labels.open} className={pill}>
            {shimmer}
            <Sparkles className="relative size-5" />
            <span className="relative">{labels.pill}</span>
          </button>
        </div>
      </>
    );
  }

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 fixed inset-x-3 bottom-3 z-[70] flex h-[78dvh] max-h-[40rem] flex-col overflow-hidden rounded-3xl border bg-card text-card-foreground shadow-2xl shadow-black/30 duration-300 md:inset-x-auto md:right-6 md:bottom-6 md:h-[36rem] md:w-[26rem]">
      <div className="relative flex items-center gap-4 overflow-hidden bg-linear-to-r from-(--demo-brand) to-(--demo-light) px-5 py-4 text-(--demo-on)">
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-0 w-1/4 animate-shimmer bg-linear-to-r from-transparent via-white/25 to-transparent motion-reduce:hidden"
        />
        <div className="relative flex size-11 shrink-0 items-center justify-center rounded-full bg-white text-(--demo-brand)">
          <Sparkles className="size-5" />
        </div>
        <div className="relative min-w-0 flex-1">
          <p className="truncate text-lg leading-tight font-bold">{labels.ask}</p>
          <p className="truncate text-xs opacity-80">
            {labels.titlePrefix} · Autónomo
          </p>
        </div>
        <button
          onClick={() => setOpen(false)}
          aria-label={labels.close}
          className="relative flex size-9 shrink-0 items-center justify-center rounded-full bg-white/20 transition hover:bg-white/35"
        >
          <X className="size-5" />
        </button>
      </div>

      <div className="flex flex-1 flex-col gap-3 overflow-y-auto bg-(--demo-soft)/45 px-5 py-5 text-[0.95rem]">
        {messages.map((m, i) =>
          m.role === "card" ? (
            <DossierCard key={i} d={m.d} />
          ) : (
            <div
              key={i}
              className={cn(
                "max-w-[88%] rounded-2xl px-4 py-2.5 whitespace-pre-line",
                m.role === "user" ? "ml-auto rounded-br-sm bg-(--demo-soft)" : "rounded-bl-sm bg-white shadow-sm ring-1 ring-black/5",
              )}
            >
              {m.text}
            </div>
          ),
        )}
        {thinking && (
          <div className="flex w-fit gap-1 rounded-2xl rounded-bl-sm bg-white px-4 py-3.5 shadow-sm ring-1 ring-black/5">
            <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground" />
            <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:150ms]" />
            <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:300ms]" />
          </div>
        )}
        {pending !== null && (
          <div className="max-w-[88%] rounded-2xl rounded-bl-sm bg-white px-4 py-2.5 whitespace-pre-line shadow-sm ring-1 ring-black/5">
            {pending.slice(0, chars)}
            <span className="ml-0.5 inline-block h-4 w-0.5 translate-y-0.5 animate-blink bg-foreground" />
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {showTip && (
        <p className="flex items-center justify-center gap-2 border-t px-4 pt-3 text-center text-sm text-muted-foreground">
          <Mic className="size-4 shrink-0 text-(--demo-brand)" />
          {labels.micTip}
        </p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className={cn("flex items-center gap-2 px-3 py-3 md:gap-2", !showTip && "border-t")}
      >
        <div className="flex min-h-12 min-w-0 flex-1 items-center gap-2 rounded-full border bg-background px-4 md:min-h-14 md:px-5">
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={listening ? labels.listening : labels.placeholder}
            disabled={busy}
            className="h-11 w-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground md:h-12"
          />
          {listening && <Waveform className="h-6 w-14 shrink-0 scale-y-50" />}
        </div>
        {canListen && (
          <button
            type="button"
            onClick={toggleMic}
            aria-label={labels.mic}
            className="relative flex size-12 shrink-0 items-center justify-center rounded-full border-2 border-(--demo-brand)/40 text-(--demo-brand) hover:bg-(--demo-soft) md:size-14"
          >
            {listening && <span className="absolute inset-0 animate-ring rounded-full bg-(--demo-brand)/30 motion-reduce:hidden" />}
            {micHint === "on" && !listening && (
              <span className="absolute inset-0 animate-ring rounded-full bg-(--demo-brand)/40 motion-reduce:hidden" />
            )}
            <Mic className="relative size-6" />
          </button>
        )}
        <button
          type="submit"
          aria-label={labels.send}
          disabled={busy || !input.trim()}
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-(--demo-brand) text-(--demo-on) disabled:opacity-40 md:size-12"
        >
          <SendHorizontal className="size-5" />
        </button>
      </form>
    </div>
  );
}
