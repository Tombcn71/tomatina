"use client";

import { upload } from "@vercel/blob/client";
import { FileUp, Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CATEGORIES } from "@/lib/categories";
import { useLang, useFormatters, type Lang } from "@/lib/i18n";
import { prepareFile, safeName } from "@/lib/image";
import { uid } from "@/lib/storage";
import { eur, quarterLabel } from "@/lib/tax";
import type { Expense, Invoice } from "@/lib/types";
import { cn } from "@/lib/utils";

interface Read {
  kind: "issued" | "received";
  date: string;
  counterparty: string;
  description: string;
  base: number;
  ivaPct: number;
  ivaAmount: number;
  retentionPct: number;
  category: string;
  notes: string;
}

interface Row {
  id: string;
  name: string;
  status: "waiting" | "reading" | "done" | "error";
  error?: string;
  r?: Read;
  include: boolean;
  duplicate: boolean;
  /** Pad in Blob als het bestand bewaard is */
  file?: string;
}

const MAX_FILES = 80;
const MAX_INLINE = 4 * 1024 * 1024; // zonder Blob: limiet van een request naar de server
const MAX_PDF = 20 * 1024 * 1024;
const PARALLEL = 3;

const COPY: Record<Lang, Record<string, string>> = {
  es: {
    title: "Sube tus facturas",
    hint: "Arrastra aquí todas las del año, o pulsa el botón. Yo leo las fechas y los importes.",
    small: "PDF o foto (también desde el iPhone) · hasta 80 a la vez",
    choose: "Elegir facturas",
    edit: "Editar",
    close: "Cerrar",
    inOverview: "Ya aparecen en el Resumen y en Ingresos.",
    reading: "Leyendo",
    waiting: "En cola",
    issued: "Emitida (ingreso)",
    received: "Recibida (gasto)",
    date: "Fecha",
    who: "Cliente / proveedor",
    desc: "Descripción",
    base: "Base (sin IVA)",
    iva: "IVA %",
    ivaEur: "IVA €",
    ret: "Retención %",
    cat: "Categoría",
    addAll: "Añadir",
    discard: "Descartar todo",
    dup: "Posible duplicado",
    check: "Revisa:",
    include: "Incluir",
    added: "Añadidas ✓",
    errFile: "Archivo no válido o demasiado grande (PDF, JPG, PNG o WebP).",
    errRead: "No se ha podido leer. Añádela a mano.",
    errKey: "Falta la clave de la IA (ANTHROPIC_API_KEY) en el servidor.",
    errMax: "Máximo 80 archivos a la vez.",
    summary: "leídas",
    income: "Ingresos (base)",
    costs: "Gastos (base)",
    needs: "Faltan datos",
    total: "Documentos en la app",
    withFile: "con archivo guardado",
    issuedN: "facturas emitidas",
    receivedN: "gastos",
    failed: "con error",
    readOk: "leídos bien",
  },
  nl: {
    title: "Upload je facturen",
    hint: "Sleep hier al je facturen van het jaar in, of druk op de knop. Ik lees de data en bedragen uit.",
    small: "Pdf of foto (ook van je iPhone) · tot 80 tegelijk",
    choose: "Kies facturen",
    edit: "Aanpassen",
    close: "Sluiten",
    inOverview: "Ze staan nu in het Overzicht en bij Inkomsten.",
    reading: "Aan het lezen",
    waiting: "In de wachtrij",
    issued: "Uitgegeven (inkomsten)",
    received: "Ontvangen (kosten)",
    date: "Datum",
    who: "Klant / leverancier",
    desc: "Omschrijving",
    base: "Bedrag (excl. IVA)",
    iva: "IVA %",
    ivaEur: "IVA €",
    ret: "Retentie %",
    cat: "Categorie",
    addAll: "Toevoegen",
    discard: "Alles weggooien",
    dup: "Mogelijk dubbel",
    check: "Controleer:",
    include: "Meenemen",
    added: "Toegevoegd ✓",
    errFile: "Ongeldig of te groot bestand (pdf, jpg, png of webp).",
    errRead: "Kon niet gelezen worden. Voeg hem handmatig toe.",
    errKey: "De AI-sleutel (ANTHROPIC_API_KEY) ontbreekt op de server.",
    errMax: "Maximaal 80 bestanden tegelijk.",
    summary: "gelezen",
    income: "Inkomsten (bedrag)",
    costs: "Kosten (bedrag)",
    needs: "Gegevens ontbreken",
    total: "Documenten in de app",
    withFile: "met bewaard bestand",
    issuedN: "uitgegeven facturen",
    receivedN: "kosten",
    failed: "mislukt",
    readOk: "goed gelezen",
  },
};

const toBase64 = (f: File) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
    r.onerror = reject;
    r.readAsDataURL(f);
  });

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const norm = (s: string) => s.trim().toLowerCase();
const key = (date: string, who: string, base: number) =>
  `${date}|${norm(who)}|${Math.round(base * 100)}`;
const valid = (r?: Read) =>
  !!r &&
  /^\d{4}-\d{2}-\d{2}$/.test(r.date) &&
  r.base > 0 &&
  r.counterparty.trim().length > 0;

export function InvoiceUpload({
  invoices,
  expenses,
  onAdd,
}: {
  invoices: Invoice[];
  expenses: Expense[];
  onAdd: (invoices: Invoice[], expenses: Expense[]) => void;
}) {
  const { lang } = useLang();
  const fmt = useFormatters();
  const c = COPY[lang];
  const input = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState("");
  const [done, setDone] = useState(0);
  const [running, setRunning] = useState(false);
  const [openIds, setOpenIds] = useState<string[]>([]);
  const [drag, setDrag] = useState(false);
  const [blob, setBlob] = useState(false);
  useEffect(() => {
    fetch("/api/blob")
      .then((r) => r.json())
      .then((j: { enabled?: boolean }) => setBlob(Boolean(j.enabled)))
      .catch(() => {});
  }, []);

  const existing = new Set([
    ...invoices.map((i) => key(i.date, i.client, i.base)),
    ...expenses.map((e) => key(e.date, e.description, e.amount)),
  ]);
  const patch = (id: string, p: Partial<Row>) =>
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...p } : r)));
  const setRead = <K extends keyof Read>(id: string, k: K, v: Read[K]) =>
    setRows((rs) =>
      rs.map((r) => (r.id === id && r.r ? { ...r, r: { ...r.r, [k]: v } } : r)),
    );

  async function readOne(original: File, id: string) {
    patch(id, { status: "reading" });
    let file: File;
    try {
      file = await prepareFile(original); // iPhone-foto's: verkleind naar ±1 MB
    } catch {
      return patch(id, { status: "error", error: c.errFile, include: false });
    }
    if (file.size > (blob ? MAX_PDF : MAX_INLINE))
      return patch(id, { status: "error", error: c.errFile, include: false });

    // Met Blob: het bestand wordt bewaard (privé) en de server leest het daar. Zonder Blob: direct meesturen.
    let path: string | undefined;
    if (blob) {
      try {
        const up = await upload(`facturas/${safeName(file.name)}`, file, {
          access: "private",
          handleUploadUrl: "/api/blob",
          multipart: file.size > 8 * 1024 * 1024,
        });
        path = up.pathname;
      } catch {
        return patch(id, { status: "error", error: c.errRead, include: false });
      }
    }
    const body = JSON.stringify(
      path
        ? { path, lang }
        : { type: file.type, lang, data: await toBase64(file) },
    );
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        const res = await fetch("/api/invoice-read", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body,
        });
        const json = (await res.json().catch(() => ({}))) as {
          result?: Read;
          error?: string;
        };
        if (res.ok && json.result) {
          const r = json.result;
          return patch(id, {
            status: "done",
            r,
            file: path,
            include: valid(r),
            duplicate:
              valid(r) &&
              existing.has(
                key(
                  r.date,
                  r.kind === "issued"
                    ? r.counterparty
                    : r.description || r.counterparty,
                  r.base,
                ),
              ),
          });
        }
        if (json.error === "rate_limited") {
          await sleep(15000);
          continue;
        }
        const msg =
          json.error === "bad_file"
            ? c.errFile
            : json.error === "no_key"
              ? c.errKey
              : c.errRead;
        return patch(id, { status: "error", error: msg, include: false });
      } catch {
        await sleep(2000);
      }
    }
    patch(id, { status: "error", error: c.errRead, include: false });
  }

  async function pick(list: FileList | null) {
    if (!list || !list.length) return;
    setError("");
    setDone(0);
    const files = Array.from(list);
    if (files.length + rows.length > MAX_FILES) return setError(c.errMax);
    const batch = files.map((f) => ({ f, id: uid() }));
    setRows((rs) => [
      ...rs,
      ...batch.map(({ f, id }) => ({
        id,
        name: f.name,
        status: "waiting" as const,
        include: false,
        duplicate: false,
      })),
    ]);
    setRunning(true);
    let next = 0;
    const worker = async () => {
      while (next < batch.length) {
        const { f, id } = batch[next++];
        await readOne(f, id);
      }
    };
    await Promise.all(
      Array.from({ length: Math.min(PARALLEL, batch.length) }, worker),
    );
    setRunning(false);
    if (input.current) input.current.value = "";
  }

  const ready = rows.filter(
    (r) => r.status === "done" && r.include && valid(r.r),
  );
  const finished = rows.filter(
    (r) => r.status === "done" || r.status === "error",
  ).length;
  const perQuarter = Object.entries(
    ready.reduce<Record<string, { issued: number; received: number }>>(
      (acc, r) => {
        const k = quarterLabel(r.r!.date);
        acc[k] ??= { issued: 0, received: 0 };
        acc[k][r.r!.kind] += r.r!.base;
        return acc;
      },
      {},
    ),
  ).sort(
    ([a], [b]) =>
      a.split(" ")[1].localeCompare(b.split(" ")[1]) || a.localeCompare(b),
  );
  const sum = (kind: Read["kind"]) =>
    ready.filter((r) => r.r!.kind === kind).reduce((a, r) => a + r.r!.base, 0);

  function addAll() {
    const inv: Invoice[] = [];
    const exp: Expense[] = [];
    for (const row of ready) {
      const r = row.r!;
      if (r.kind === "issued")
        inv.push({
          id: uid(),
          date: r.date,
          client: r.counterparty.trim(),
          base: r.base,
          ivaPct: r.ivaPct,
          retentionPct: r.retentionPct,
          file: row.file,
        });
      else
        exp.push({
          id: uid(),
          date: r.date,
          description: (r.description || r.counterparty).trim(),
          category: r.category,
          amount: r.base,
          ivaAmount: r.ivaAmount,
          file: row.file,
        });
    }
    onAdd(inv, exp);
    setDone(inv.length + exp.length);
    setRows([]);
  }

  const toggleOpen = (id: string) =>
    setOpenIds((o) =>
      o.includes(id) ? o.filter((x) => x !== id) : [...o, id],
    );

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        void pick(e.dataTransfer.files);
      }}
      className={cn(
        "space-y-5 rounded-3xl border-4 border-dashed p-6 text-center transition-colors sm:p-8",
        drag
          ? "border-primary bg-primary/10"
          : "border-primary/40 bg-primary/5",
      )}
    >
      <div className="flex flex-col items-center gap-3">
        <span className="flex size-16 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
          <FileUp className="size-8" />
        </span>
        <p className="text-2xl font-bold tracking-tight">{c.title}</p>
        <p className="max-w-md text-lg text-muted-foreground">{c.hint}</p>
        <input
          ref={input}
          type="file"
          multiple
          accept="application/pdf,image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => pick(e.target.files)}
        />
        <Button
          type="button"
          size="lg"
          className="h-14 rounded-full px-8 text-lg"
          disabled={running}
          onClick={() => input.current?.click()}
        >
          {running ? <Loader2 className="size-5 animate-spin" /> : null}
          {running ? `${c.reading} ${finished}/${rows.length}` : c.choose}
        </Button>
        <p className="text-base text-muted-foreground">{c.small}</p>
        <p className="rounded-full bg-card px-5 py-2 text-base ring-1 ring-border">
          {c.total}:{" "}
          <b className="text-xl tabular-nums">
            {invoices.length + expenses.length}
          </b>
          <span className="text-muted-foreground">
            {" "}
            · {invoices.length} {c.issuedN} · {expenses.length} {c.receivedN} ·{" "}
            {[...invoices, ...expenses].filter((x) => x.file).length}{" "}
            {c.withFile}
          </span>
        </p>
      </div>

      {error && <p className="text-base text-destructive">{error}</p>}
      {done > 0 && rows.length === 0 && (
        <p className="text-lg font-semibold text-primary">
          {c.added} ({done}) · {c.inOverview}
        </p>
      )}

      {rows.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl bg-muted/50 px-4 py-3 text-base">
            <span className="w-full">
              <span className="flex items-baseline justify-between gap-3 font-semibold">
                <span className="text-2xl tabular-nums">
                  {finished} / {rows.length}
                </span>
                <span className="text-base font-medium text-muted-foreground">
                  {rows.filter((r) => r.status === "done").length} {c.readOk}
                  {rows.some((r) => r.status === "error") && (
                    <b className="text-destructive">
                      {" "}
                      · {rows.filter((r) => r.status === "error").length}{" "}
                      {c.failed}
                    </b>
                  )}
                </span>
              </span>
              <progress
                value={finished}
                max={Math.max(1, rows.length)}
                className="mt-1.5 block h-2.5 w-full overflow-hidden rounded-full [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-border [&::-webkit-progress-value]:bg-primary [&::-webkit-progress-value]:transition-all"
              />
            </span>
            <span>
              {c.income}: <b>{eur(sum("issued"))}</b>
            </span>
            <span>
              {c.costs}: <b>{eur(sum("received"))}</b>
            </span>
          </div>
          {perQuarter.length > 0 && (
            <div className="flex flex-wrap gap-2 text-sm">
              {perQuarter.map(([q, v]) => (
                <span
                  key={q}
                  className="rounded-full bg-violet-50 px-3 py-1.5 ring-1 ring-violet-200"
                >
                  <b>{q}</b>: {c.income} {eur(v.issued)} · {c.costs}{" "}
                  {eur(v.received)}
                </span>
              ))}
            </div>
          )}

          <div className="space-y-2 text-left">
            {rows.map((row) => {
              const r = row.r;
              const expanded =
                openIds.includes(row.id) ||
                (row.status === "done" && !valid(r));
              return (
                <div
                  key={row.id}
                  className={cn(
                    "rounded-xl border-2 bg-card p-3",
                    row.status === "error"
                      ? "border-destructive/40"
                      : "border-border",
                  )}
                >
                  <div className="flex flex-wrap items-center gap-3">
                    {row.status === "done" && (
                      <input
                        type="checkbox"
                        className="size-5"
                        aria-label={c.include}
                        checked={row.include}
                        onChange={(e) =>
                          patch(row.id, { include: e.target.checked })
                        }
                      />
                    )}
                    {row.status === "done" && r ? (
                      <>
                        <span className="min-w-0 flex-1 truncate text-base">
                          <b>{r.counterparty || row.name}</b>
                          <span className="text-muted-foreground">
                            {" "}
                            ·{" "}
                            {r.date
                              ? fmt.listDate.format(new Date(r.date))
                              : "?"}{" "}
                            · {r.kind === "issued" ? c.issued : c.received}
                          </span>
                        </span>
                        {r.date && (
                          <span className="rounded-full bg-violet-100 px-3 py-1 text-sm font-semibold text-violet-900">
                            {quarterLabel(r.date)}
                          </span>
                        )}
                        <span className="text-lg font-semibold tabular-nums">
                          {eur(r.base)}
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => toggleOpen(row.id)}
                        >
                          {expanded ? c.close : c.edit}
                        </Button>
                      </>
                    ) : (
                      <>
                        <span className="min-w-0 flex-1 truncate text-base text-muted-foreground">
                          {row.name}
                        </span>
                        {(row.status === "waiting" ||
                          row.status === "reading") && (
                          <span className="flex items-center gap-2 text-base text-muted-foreground">
                            {row.status === "reading" && (
                              <Loader2 className="size-4 animate-spin" />
                            )}
                            {row.status === "reading" ? c.reading : c.waiting}
                          </span>
                        )}
                      </>
                    )}
                    {row.duplicate && (
                      <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-medium text-amber-900">
                        {c.dup}
                      </span>
                    )}
                    {row.status === "done" && !valid(r) && (
                      <span className="rounded-full bg-rose-100 px-3 py-1 text-sm font-medium text-rose-900">
                        {c.needs}
                      </span>
                    )}
                  </div>
                  {row.status === "error" && (
                    <p className="mt-2 text-base text-destructive">
                      {row.error}
                    </p>
                  )}
                  {row.status === "done" && r?.notes && !expanded && (
                    <p className="mt-2 text-sm text-muted-foreground">
                      <b>{c.check}</b> {r.notes}
                    </p>
                  )}
                  {expanded && r && (
                    <div className="mt-3 space-y-3">
                      {r.notes && (
                        <p className="text-base">
                          <b>{c.check}</b> {r.notes}
                        </p>
                      )}
                      <div className="flex flex-wrap gap-2">
                        {(["issued", "received"] as const).map((k) => (
                          <Button
                            key={k}
                            type="button"
                            size="sm"
                            variant={r.kind === k ? "default" : "outline"}
                            className="rounded-full"
                            onClick={() => setRead(row.id, "kind", k)}
                          >
                            {c[k]}
                          </Button>
                        ))}
                      </div>
                      <div className="grid gap-3 sm:grid-cols-3">
                        <div className="space-y-1">
                          <Label>{c.date}</Label>
                          <Input
                            type="date"
                            value={r.date}
                            onChange={(e) =>
                              setRead(row.id, "date", e.target.value)
                            }
                          />
                        </div>
                        <div className="space-y-1 sm:col-span-2">
                          <Label>{c.who}</Label>
                          <Input
                            value={r.counterparty}
                            onChange={(e) =>
                              setRead(row.id, "counterparty", e.target.value)
                            }
                          />
                        </div>
                        <div className="space-y-1">
                          <Label>{c.base}</Label>
                          <Input
                            type="number"
                            step="0.01"
                            value={r.base}
                            onChange={(e) =>
                              setRead(row.id, "base", Number(e.target.value))
                            }
                          />
                        </div>
                        {r.kind === "issued" ? (
                          <>
                            <div className="space-y-1">
                              <Label>{c.iva}</Label>
                              <Input
                                type="number"
                                value={r.ivaPct}
                                onChange={(e) =>
                                  setRead(
                                    row.id,
                                    "ivaPct",
                                    Number(e.target.value),
                                  )
                                }
                              />
                            </div>
                            <div className="space-y-1">
                              <Label>{c.ret}</Label>
                              <Input
                                type="number"
                                value={r.retentionPct}
                                onChange={(e) =>
                                  setRead(
                                    row.id,
                                    "retentionPct",
                                    Number(e.target.value),
                                  )
                                }
                              />
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="space-y-1">
                              <Label>{c.ivaEur}</Label>
                              <Input
                                type="number"
                                step="0.01"
                                value={r.ivaAmount}
                                onChange={(e) =>
                                  setRead(
                                    row.id,
                                    "ivaAmount",
                                    Number(e.target.value),
                                  )
                                }
                              />
                            </div>
                            <div className="space-y-1">
                              <Label>{c.cat}</Label>
                              <select
                                value={r.category}
                                onChange={(e) =>
                                  setRead(row.id, "category", e.target.value)
                                }
                                className="h-11 w-full rounded-lg border border-input bg-background px-3 text-base"
                              >
                                {CATEGORIES.map((cat) => (
                                  <option key={cat.id} value={cat.id}>
                                    {cat.label[lang]}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div className="space-y-1 sm:col-span-3">
                              <Label>{c.desc}</Label>
                              <Input
                                value={r.description}
                                onChange={(e) =>
                                  setRead(row.id, "description", e.target.value)
                                }
                              />
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="sticky bottom-3 flex flex-wrap justify-center gap-2 rounded-2xl bg-card/95 p-2 shadow-lg ring-1 ring-border backdrop-blur">
            <Button
              type="button"
              size="lg"
              className="h-12 rounded-full px-8 text-lg"
              disabled={running || ready.length === 0}
              onClick={addAll}
            >
              {c.addAll} {ready.length}
            </Button>
            <Button
              type="button"
              size="lg"
              variant="ghost"
              disabled={running}
              onClick={() => setRows([])}
            >
              {c.discard}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
