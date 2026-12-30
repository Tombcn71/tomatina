"use client";

import { FileLink } from "@/components/file-link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ColorPanel } from "@/components/color-panel";
import { Input } from "@/components/ui/input";
import { Field, NativeSelect } from "@/components/native-select";
import { uid } from "@/lib/storage";
import { eur, groupByQuarter } from "@/lib/tax";
import type { ClientType, Invoice, Profile } from "@/lib/types";
import { useFormatters, useLang } from "@/lib/i18n";

const parseDate = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};

export function InvoicesTab({
  invoices,
  profile,
  onChange,
}: {
  invoices: Invoice[];
  profile: Profile;
  onChange: (list: Invoice[]) => void;
}) {
  const { t: tr } = useLang();
  const { listDate } = useFormatters();
  const [date, setDate] = useState("");
  const [client, setClient] = useState("");
  const [base, setBase] = useState("");
  const defaults = (t: ClientType) =>
    t === "eu"
      ? { iva: "0", ret: "0" }
      : t === "es"
        ? { iva: "21", ret: String(profile.retentionPct) }
        : { iva: "21", ret: "0" };
  const firstType: ClientType = profile.clientTypes.includes("es")
    ? "es"
    : (profile.clientTypes[0] ?? "es");
  const [type, setType] = useState<ClientType>(firstType);
  const [iva, setIva] = useState(defaults(firstType).iva);
  const [ret, setRet] = useState(defaults(firstType).ret);
  const pickType = (t: ClientType) => {
    setType(t);
    setIva(defaults(t).iva);
    setRet(defaults(t).ret);
  };

  const sorted = [...invoices].sort((a, b) => b.date.localeCompare(a.date));
  const groups = groupByQuarter(invoices, (i) => i.base);
  const total = invoices.reduce((s, i) => s + i.base, 0);

  return (
    <ColorPanel tone="invoice" title={tr.invoices}>
      <section className="space-y-3 border-t border-current/15 pt-5 first-of-type:border-0 first-of-type:pt-0">
        <h3 className="text-lg font-semibold tracking-tight">
          {tr.addInvoice}
        </h3>
        <form
          className="grid gap-4 sm:grid-cols-3"
          onSubmit={(e) => {
            e.preventDefault();
            onChange([
              ...invoices,
              {
                id: uid(),
                date,
                client,
                base: Number(base),
                ivaPct: Number(iva),
                retentionPct: Number(ret),
              },
            ]);
            setClient("");
            setBase("");
          }}
        >
          <Field label={tr.date}>
            <Input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>
          <Field label={tr.clientType}>
            <NativeSelect
              value={type}
              onChange={(e) => pickType(e.target.value as ClientType)}
            >
              {(Object.keys(tr.clientTypes) as ClientType[]).map((t) => (
                <option key={t} value={t}>
                  {tr.clientTypes[t]}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label={tr.client}>
            <Input
              required
              value={client}
              onChange={(e) => setClient(e.target.value)}
            />
          </Field>
          <Field label={tr.amountExcl}>
            <Input
              type="number"
              min="0"
              step="0.01"
              required
              value={base}
              onChange={(e) => setBase(e.target.value)}
            />
          </Field>
          <Field label={tr.iva}>
            <NativeSelect value={iva} onChange={(e) => setIva(e.target.value)}>
              <option value="21">21%</option>
              <option value="10">10%</option>
              <option value="4">4%</option>
              <option value="0">{tr.ivaReverse}</option>
            </NativeSelect>
          </Field>
          <Field label={tr.retention}>
            <NativeSelect value={ret} onChange={(e) => setRet(e.target.value)}>
              <option value="0">{tr.none}</option>
              <option value="7">7%</option>
              <option value="15">15%</option>
            </NativeSelect>
          </Field>
          <div className="sm:col-span-3">
            <Button type="submit">{tr.add}</Button>
          </div>
        </form>
      </section>

      <section className="space-y-3 border-t border-current/15 pt-5 first-of-type:border-0 first-of-type:pt-0">
        <h3 className="text-lg font-semibold tracking-tight">{tr.invoices}</h3>
        {sorted.length === 0 ? (
          <p className="text-base text-muted-foreground">{tr.noInvoices}</p>
        ) : (
          <div className="space-y-8">
            {groups.map((g) => (
              <div key={g.label} className="space-y-3">
                <h4 className="flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-border pb-1 text-xl font-bold tracking-tight">
                  <span>{g.label}</span>
                  <span className="text-base font-medium text-muted-foreground">
                    {g.items.length} · {eur(g.total)}
                  </span>
                </h4>
                <ul className="space-y-3 sm:hidden">
                  {g.items.map((i) => (
                    <li
                      key={i.id}
                      className="flex items-start justify-between gap-3 rounded-xl bg-card p-4 ring-1 ring-border"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="truncate text-base font-semibold">
                          {i.client}
                        </p>
                        {i.file && <FileLink path={i.file} />}
                        <p className="text-sm text-muted-foreground">
                          {listDate.format(parseDate(i.date))}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          IVA {i.ivaPct ? eur((i.base * i.ivaPct) / 100) : "0%"}
                          {i.retentionPct
                            ? ` · IRPF −${eur((i.base * i.retentionPct) / 100)}`
                            : ""}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <p className="text-lg font-semibold tabular-nums">
                          {eur(i.base)}
                        </p>
                        <button
                          type="button"
                          className="rounded-md px-2 py-1 text-sm text-muted-foreground hover:text-destructive"
                          onClick={() =>
                            onChange(invoices.filter((x) => x.id !== i.id))
                          }
                        >
                          ✕ {tr.remove}
                        </button>
                      </div>
                    </li>
                  ))}
                  <li className="flex justify-between rounded-xl bg-muted px-4 py-3 text-base font-semibold">
                    <span>{tr.total}</span>
                    <span className="tabular-nums">{eur(g.total)}</span>
                  </li>
                </ul>
                <div className="hidden overflow-x-auto rounded-xl ring-1 ring-border sm:block">
                  <table className="w-full min-w-[600px] text-base">
                    <thead className="bg-muted/60 text-left text-sm font-medium text-muted-foreground">
                      <tr>
                        <th className="px-4 py-2.5 font-medium">{tr.date}</th>
                        <th className="px-4 py-2.5 font-medium">{tr.client}</th>
                        <th className="px-4 py-2.5 text-right font-medium">
                          {tr.amount}
                        </th>
                        <th className="px-4 py-2.5 text-right font-medium">
                          IVA
                        </th>
                        <th className="px-4 py-2.5 text-right font-medium">
                          IRPF
                        </th>
                        <th className="w-10 px-2 py-2.5" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {g.items.map((i) => (
                        <tr
                          key={i.id}
                          className="group transition-colors hover:bg-muted/40"
                        >
                          <td className="whitespace-nowrap px-4 py-3.5 text-muted-foreground tabular-nums">
                            {listDate.format(parseDate(i.date))}
                          </td>
                          <td className="px-4 py-3.5 font-medium">
                            {i.client} {i.file && <FileLink path={i.file} />}
                          </td>
                          <td className="px-4 py-3.5 text-right font-medium tabular-nums">
                            {eur(i.base)}
                          </td>
                          <td className="px-4 py-3.5 text-right tabular-nums text-muted-foreground">
                            {i.ivaPct ? eur((i.base * i.ivaPct) / 100) : "0%"}
                          </td>
                          <td className="px-4 py-3.5 text-right tabular-nums text-muted-foreground">
                            {i.retentionPct
                              ? `−${eur((i.base * i.retentionPct) / 100)}`
                              : "—"}
                          </td>
                          <td className="px-2 py-3 text-right">
                            <button
                              type="button"
                              aria-label={tr.remove}
                              title={tr.remove}
                              className="rounded-md px-2.5 py-1.5 text-muted-foreground opacity-40 transition hover:bg-destructive/10 hover:text-destructive focus:opacity-100 group-hover:opacity-100"
                              onClick={() =>
                                onChange(invoices.filter((x) => x.id !== i.id))
                              }
                            >
                              ✕
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="border-t border-border bg-muted/40 font-semibold">
                      <tr>
                        <td className="px-4 py-3.5" colSpan={2}>
                          {tr.total}
                        </td>
                        <td className="px-4 py-3.5 text-right tabular-nums">
                          {eur(g.total)}
                        </td>
                        <td colSpan={3} />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            ))}
            <div className="flex justify-between rounded-xl bg-muted px-4 py-3 text-lg font-bold">
              <span>{tr.total}</span>
              <span className="tabular-nums">{eur(total)}</span>
            </div>
          </div>
        )}
      </section>
    </ColorPanel>
  );
}
