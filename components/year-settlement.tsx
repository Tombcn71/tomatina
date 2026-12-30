"use client";

import { useLang, type Lang } from "@/lib/i18n";
import { eur, FOCUS, type Summary } from "@/lib/tax";

const COPY: Record<Lang, Record<string, string>> = {
  es: {
    title: "Cuentas del año",
    sub: "Trimestre a trimestre, y la liquidación final del año.",
    quarter: "Trimestre",
    income: "Facturado",
    costs: "Gastos",
    profit: "Resultado",
    taxable: "Resultado sujeto a impuestos del año (facturado − gastos)",
    iva: "IVA (303)",
    irpf: "IRPF (130)",
    total: "Total del año",
    done: "presentado",
    none: "—",
    carry: "a compensar",
    renta: "Liquidación final: Declaración de la Renta (modelo 100)",
    toPay: "A pagar",
    refund: "Te devuelven",
    rentaHint:
      "Hasta el 30 de junio del año siguiente. Estimación: ya descuenta los pagos del 130 y las retenciones; no incluye tu situación personal (hijos, hipoteca, etc.).",
  },
  nl: {
    title: "Rekening van het jaar",
    sub: "Kwartaal voor kwartaal, en de eindafrekening van het jaar.",
    quarter: "Kwartaal",
    income: "Gefactureerd",
    costs: "Kosten",
    profit: "Resultaat",
    taxable: "Belastbaar resultaat van het jaar (gefactureerd − kosten)",
    iva: "IVA (303)",
    irpf: "IRPF (130)",
    total: "Totaal jaar",
    done: "ingediend",
    none: "—",
    carry: "te verrekenen",
    renta: "Eindafrekening: Renta (modelo 100)",
    toPay: "Bij te betalen",
    refund: "Je krijgt terug",
    rentaHint:
      "Uiterlijk 30 juni van het volgende jaar. Schatting: de betaalde 130 en de ingehouden retención zijn er al af; je persoonlijke situatie (kinderen, hypotheek, enzovoort) zit er niet in.",
  },
};

export function YearSettlement({
  summary,
  paid,
}: {
  summary: Summary;
  paid: string[];
}) {
  const { lang } = useLang();
  const c = COPY[lang];
  if (summary.scope !== "year") return null;
  const y = FOCUS.year;
  const pay = (id: string) => summary.payments.find((p) => p.id === id);
  const rows = [1, 2, 3, 4].map((n) => ({
    n,
    q: summary.quarters[`${y}-${n}`],
    p303: pay(`303-${y}-${n}`),
    p130: pay(`130-${y}-${n}`),
  }));
  const renta = pay(`100-${y}`);
  const sum = (f: (r: (typeof rows)[number]) => number) =>
    rows.reduce((a, r) => a + f(r), 0);

  const cell = (p: ReturnType<typeof pay>) =>
    !p ? (
      <span className="text-muted-foreground">{c.none}</span>
    ) : (
      <span>
        <b className="tabular-nums">{eur(p.amount)}</b>
        {p.note?.code === "ivaCarry" || p.note?.code === "ivaRefund" ? (
          <span className="block text-xs text-muted-foreground">
            {eur(p.note.amount ?? 0)} {c.carry}
          </span>
        ) : null}
        {paid.includes(p.id) && (
          <span className="block text-xs text-emerald-700">✓ {c.done}</span>
        )}
      </span>
    );

  return (
    <div className="space-y-4 rounded-2xl bg-card p-5 ring-1 ring-border sm:p-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">
          {c.title} {y}
        </h2>
        <p className="text-base text-muted-foreground">{c.sub}</p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[40rem] text-left text-base">
          <thead className="text-sm text-muted-foreground">
            <tr className="border-b-2 border-border">
              <th className="py-2 pr-3 font-medium">{c.quarter}</th>
              <th className="py-2 pr-3 text-right font-medium">{c.income}</th>
              <th className="py-2 pr-3 text-right font-medium">{c.costs}</th>
              <th className="py-2 pr-3 text-right font-medium">{c.profit}</th>
              <th className="py-2 pr-3 text-right font-medium">{c.iva}</th>
              <th className="py-2 text-right font-medium">{c.irpf}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.n} className="border-b border-border/60 align-top">
                <td className="py-2.5 pr-3 font-semibold">{r.n}T</td>
                <td className="py-2.5 pr-3 text-right tabular-nums">
                  {eur(r.q?.income ?? 0)}
                </td>
                <td className="py-2.5 pr-3 text-right tabular-nums">
                  {eur(r.q?.costs ?? 0)}
                </td>
                <td className="py-2.5 pr-3 text-right font-semibold tabular-nums">
                  {eur((r.q?.income ?? 0) - (r.q?.costs ?? 0))}
                </td>
                <td className="py-2.5 pr-3 text-right">{cell(r.p303)}</td>
                <td className="py-2.5 text-right">{cell(r.p130)}</td>
              </tr>
            ))}
            <tr className="font-semibold">
              <td className="py-2.5 pr-3">{c.total}</td>
              <td className="py-2.5 pr-3 text-right tabular-nums">
                {eur(sum((r) => r.q?.income ?? 0))}
              </td>
              <td className="py-2.5 pr-3 text-right tabular-nums">
                {eur(sum((r) => r.q?.costs ?? 0))}
              </td>
              <td className="py-2.5 pr-3 text-right tabular-nums">
                {eur(sum((r) => r.p303?.amount ?? 0))}
              </td>
              <td className="py-2.5 text-right tabular-nums">
                {eur(sum((r) => r.p130?.amount ?? 0))}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="rounded-xl bg-muted px-5 py-4">
        <p className="text-base text-muted-foreground">{c.taxable}</p>
        <p className="text-3xl font-semibold tabular-nums">
          {eur(sum((r) => (r.q?.income ?? 0) - (r.q?.costs ?? 0)))}
        </p>
      </div>

      {renta && (
        <div className="rounded-xl bg-violet-600 px-5 py-4 text-white">
          <p className="text-base font-medium text-white/85">{c.renta}</p>
          {renta.note?.code === "rentaRefund" ? (
            <p className="mt-1 text-3xl font-semibold tabular-nums">
              {c.refund}: {eur(renta.note.amount ?? 0)}
            </p>
          ) : (
            <p className="mt-1 text-3xl font-semibold tabular-nums">
              {c.toPay}: {eur(renta.amount)}
            </p>
          )}
          <p className="mt-2 text-sm text-white/85">{c.rentaHint}</p>
        </div>
      )}
    </div>
  );
}
