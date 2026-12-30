"use client";

import type Anthropic from "@anthropic-ai/sdk";
import { Loader2, MessageCircle, Send, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { applyTool } from "@/lib/assistant/tools";
import { useLang, type Lang } from "@/lib/i18n";
import { calculate } from "@/lib/tax";
import type { AppData } from "@/lib/types";
import { cn } from "@/lib/utils";

type Msg = Anthropic.Beta.BetaMessageParam;
type Block = Anthropic.Beta.BetaContentBlockParam;

const COPY: Record<Lang, { open: string; title: string; placeholder: string; hello: string; examples: string[]; error: string; noKey: string; busy: string }> = {
  es: {
    open: "Asistente",
    title: "Asistente",
    placeholder: "Escribe aquí…",
    hello: "Hola. Dime qué quieres apuntar y lo relleno por ti.",
    examples: ["¿Cómo pido un aplazamiento del modelo 130?", "Factura de 1.200 € a Acme S.L. de hoy, con IVA y retención", "Gasto de 49 € en software", "Cobré 2.000 € de un cliente en diciembre"],
    error: "Algo ha fallado. Inténtalo otra vez.",
    noKey: "Falta la clave de la IA (ANTHROPIC_API_KEY) en el servidor.",
    busy: "Demasiadas peticiones. Espera un minuto.",
  },
  nl: {
    open: "Assistent",
    title: "Assistent",
    placeholder: "Typ hier…",
    hello: "Hoi. Zeg wat je wilt noteren, dan vul ik het voor je in.",
    examples: ["Hoe vraag ik uitstel van betaling aan voor modelo 130?", "Factuur van €1.200 aan Acme S.L. van vandaag, met IVA en retentie", "Kost van €49 aan software", "In december €2.000 ontvangen van een klant"],
    error: "Er ging iets mis. Probeer het nog eens.",
    noKey: "De AI-sleutel (ANTHROPIC_API_KEY) ontbreekt op de server.",
    busy: "Te veel verzoeken. Wacht even een minuut.",
  },
};

/** Compacte weergave van de huidige gegevens, met id's zodat de assistent kan wijzigen of verwijderen. */
function snapshot(data: AppData, today: Date) {
  const s = calculate(data, today);
  const day = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return JSON.stringify({
    hoy: day(today),
    clientTypes: data.profile?.clientTypes,
    invoices: data.invoices,
    expenses: data.expenses,
    clients: data.clients,
    incomes: data.incomes,
    debts: data.debts,
    payments: s.payments.map((p) => ({ id: p.id, model: p.model, period: p.period, due: day(p.due), amount: p.amount, fileOnly: !!p.fileOnly, done: data.paid.includes(p.id) })),
  });
}

interface Dossier {
  authority?: string;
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
const dossiers = (m: Msg): Dossier[] =>
  m.role === "assistant" && Array.isArray(m.content)
    ? (m.content as Block[]).flatMap((b) => (b.type === "tool_use" && b.name === "prepare_application" ? [b.input as Dossier] : []))
    : [];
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

function DossierCard({ d }: { d: Dossier }) {
  const [copied, setCopied] = useState(false);
  const url = safeUrl(d.sedeUrl);
  return (
    <div className="space-y-3 rounded-2xl border-2 border-primary/40 bg-card p-4 text-base">
      <p className="font-semibold">{d.title}</p>
      <p className="text-muted-foreground">
        {d.debt}
        {d.amount ? ` · ${d.amount} €` : ""}
        {d.installments ? ` · ${d.installments}×` : ""}
      </p>
      <p className="whitespace-pre-wrap rounded-xl bg-muted p-3">{d.reason}</p>
      <ol className="list-decimal space-y-1 pl-5">
        {d.steps.map((s, i) => (
          <li key={i}>{s}</li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          className="h-10"
          onClick={() => {
            navigator.clipboard?.writeText(dossierText(d));
            setCopied(true);
          }}
        >
          {copied ? "✓" : "Copiar"}
        </Button>
        {url && (
          <a href={url} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-primary-foreground">
            Sede
          </a>
        )}
      </div>
    </div>
  );
}

const shownText = (m: Msg): string => {
  if (typeof m.content === "string") return m.content;
  const blocks = m.content as Block[];
  if (m.role === "user") {
    const first = blocks[0];
    return first && first.type === "text" ? first.text : "";
  }
  return blocks.map((b) => (b.type === "text" ? b.text : "")).join("").trim();
};

export function AssistantChat({ data, onChange }: { data: AppData; onChange: (d: AppData) => void }) {
  const { lang } = useLang();
  const c = COPY[lang];
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const dataRef = useRef(data);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    dataRef.current = data;
  }, [data]);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs, busy, open]);

  async function send(input: string) {
    const q = input.trim();
    if (!q || busy) return;
    setText("");
    setError("");
    setBusy(true);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let history: Msg[] = [
      ...msgs,
      { role: "user", content: [{ type: "text", text: q }, { type: "text", text: `<datos>${snapshot(dataRef.current, today)}</datos>` }] },
    ];
    setMsgs(history);

    try {
      for (let round = 0; round < 10; round++) {
        const res = await fetch("/api/assistant", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: history }),
        });
        if (!res.ok) {
          const e = (await res.json().catch(() => ({}))) as { error?: string };
          setError(e.error === "no_key" ? c.noKey : e.error === "rate_limited" ? c.busy : c.error);
          break;
        }
        const out = (await res.json()) as { content: Block[]; stop_reason: string };
        history = [...history, { role: "assistant", content: out.content }];
        setMsgs(history);
        if (out.stop_reason === "pause_turn") continue; // zoekopdracht liep nog: gewoon doorgaan
        if (out.stop_reason !== "tool_use") break;

        const results: Block[] = [];
        let next = dataRef.current;
        for (const b of out.content) {
          if (b.type !== "tool_use") continue;
          const r = applyTool(next, b.name, b.input);
          next = r.data;
          results.push({ type: "tool_result", tool_use_id: b.id, content: r.message, is_error: !r.ok });
        }
        dataRef.current = next;
        onChange(next);
        history = [...history, { role: "user", content: results }];
        setMsgs(history);
      }
    } catch {
      setError(c.error);
    } finally {
      setBusy(false);
    }
  }

  const visible = msgs.filter((m) => shownText(m) || dossiers(m).length);

  return (
    <>
      {!open && (
        <Button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-4 right-4 z-40 h-14 gap-2 rounded-full px-6 text-lg shadow-lg"
        >
          <MessageCircle className="size-6" />
          {c.open}
        </Button>
      )}

      {open && (
        <div className="fixed inset-x-0 bottom-0 z-40 flex h-[85dvh] flex-col rounded-t-2xl border-2 border-border bg-card shadow-2xl sm:inset-x-auto sm:bottom-4 sm:right-4 sm:h-[36rem] sm:w-[26rem] sm:rounded-2xl">
          <div className="flex items-center justify-between border-b-2 border-border px-4 py-3">
            <span className="text-lg font-semibold">{c.title}</span>
            <button type="button" aria-label="Cerrar" onClick={() => setOpen(false)} className="rounded-full p-2 hover:bg-muted">
              <X className="size-5" />
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            <p className="rounded-2xl bg-muted px-4 py-3 text-base">{c.hello}</p>
            {visible.length === 0 && (
              <div className="flex flex-col gap-2">
                {c.examples.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => send(ex)}
                    className="rounded-2xl border-2 border-border px-4 py-3 text-left text-base hover:bg-muted"
                  >
                    {ex}
                  </button>
                ))}
              </div>
            )}
            {visible.map((m, i) => (
              <div key={i} className="space-y-3">
                {shownText(m) && (
                  <p
                    className={cn(
                      "whitespace-pre-wrap rounded-2xl px-4 py-3 text-base",
                      m.role === "user" ? "ml-8 bg-primary text-primary-foreground" : "mr-8 bg-muted",
                    )}
                  >
                    {shownText(m)}
                  </p>
                )}
                {dossiers(m).map((d, j) => (
                  <DossierCard key={j} d={d} />
                ))}
              </div>
            ))}
            {busy && <Loader2 className="size-5 animate-spin text-muted-foreground" />}
            {error && <p className="text-base text-destructive">{error}</p>}
            <div ref={endRef} />
          </div>

          <form
            className="flex gap-2 border-t-2 border-border p-3"
            onSubmit={(e) => {
              e.preventDefault();
              send(text);
            }}
          >
            <Input value={text} onChange={(e) => setText(e.target.value)} placeholder={c.placeholder} className="rounded-full px-4" />
            <Button type="submit" disabled={busy || !text.trim()} className="h-11 w-11 shrink-0 rounded-full p-0" aria-label="Enviar">
              <Send className="size-5" />
            </Button>
          </form>
        </div>
      )}
    </>
  );
}
