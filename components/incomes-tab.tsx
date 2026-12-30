"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ColorPanel } from "@/components/color-panel";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/native-select";
import { useFormatters, useLang } from "@/lib/i18n";
import { uid } from "@/lib/storage";
import { eur } from "@/lib/tax";
import type { Client, Income, Person } from "@/lib/types";
import { cn } from "@/lib/utils";

const keyOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

function monthTotals(list: Income[], key: string) {
  const inMonth = list.filter((i) => i.month === key);
  const received = inMonth.filter((i) => i.received).reduce((s, i) => s + i.amount, 0);
  const pending = inMonth.filter((i) => !i.received).reduce((s, i) => s + i.amount, 0);
  return { received, pending, total: received + pending };
}

export function IncomesTab({
  clients,
  incomes,
  people,
  activeId,
  onChange,
}: {
  clients: Client[];
  incomes: Income[];
  people: Person[];
  activeId: string;
  onChange: (clients: Client[], incomes: Income[]) => void;
}) {
  const { t } = useLang();
  const { monthYear, monthShort } = useFormatters();
  const [name, setName] = useState("");
  const [fillAmount, setFillAmount] = useState("");
  const [fillMonths, setFillMonths] = useState("12");

  const now = new Date();
  const months = Array.from({ length: 12 }, (_, i) => new Date(now.getFullYear(), now.getMonth() + i, 1));
  const keys = months.map(keyOf);
  const nowKey = keys[0];
  const label = (n: string) => (!n || n === "Ik" ? t.defaultName : n);

  const cell = (clientId: string, month: string) => incomes.find((i) => i.clientId === clientId && i.month === month);

  const setCell = (clientId: string, month: string, patch: { amount?: number; received?: boolean }) => {
    const cur = cell(clientId, month);
    if (!cur) {
      if (!patch.amount) return;
      onChange(clients, [...incomes, { id: uid(), clientId, month, amount: patch.amount, received: patch.received ?? false }]);
      return;
    }
    const next = { ...cur, ...patch };
    onChange(clients, next.amount > 0 ? incomes.map((i) => (i.id === cur.id ? next : i)) : incomes.filter((i) => i.id !== cur.id));
  };

  const addClient = () => {
    const c: Client = { id: uid(), name: name.trim() };
    const amount = Number(fillAmount);
    const n = Math.min(12, Math.max(1, Number(fillMonths) || 12));
    const filled: Income[] =
      amount > 0 ? keys.slice(0, n).map((m) => ({ id: uid(), clientId: c.id, month: m, amount, received: false })) : [];
    onChange([...clients, c], [...incomes, ...filled]);
    setName("");
    setFillAmount("");
    setFillMonths("12");
  };

  const me = monthTotals(incomes, nowKey);
  const yearTotal = incomes.filter((i) => keys.includes(i.month)).reduce((s, i) => s + i.amount, 0);

  return (
    <ColorPanel tone="income" title={t.incomeTitle}>
      {/* Deze maand */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold tracking-tight capitalize">
          {t.thisMonth} · {monthYear.format(now)}
        </h3>
        <div className="grid gap-3 sm:grid-cols-3">
          <Summary label={t.receivedLabel} value={eur(me.received)} className="ring-green-600" />
          <Summary label={t.pendingLabel} value={eur(me.pending)} className="ring-amber-500" />
          <Summary label={t.yearTotal} value={eur(yearTotal)} className="ring-slate-900 dark:ring-white" />
        </div>
      </section>

      {/* Stap 1: opdrachtgevers */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold tracking-tight">1. {t.clientsTitle}</h3>
        <form
          className="grid gap-4 sm:grid-cols-[2fr_1.5fr_1fr_auto] sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            addClient();
          }}
        >
          <Field label={t.clientName}>
            <Input required value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label={t.fillAmount}>
            <Input type="number" min="0" step="0.01" value={fillAmount} onChange={(e) => setFillAmount(e.target.value)} />
          </Field>
          <Field label={t.fillMonths}>
            <Input type="number" min="1" max="12" value={fillMonths} onChange={(e) => setFillMonths(e.target.value)} />
          </Field>
          <Button type="submit">{t.add}</Button>
        </form>
      </section>

      {/* Stap 2: overzicht komende 12 maanden */}
      <section className="space-y-3">
        <h3 className="text-lg font-semibold tracking-tight">2. {t.yearOverview}</h3>
        <p className="text-base text-muted-foreground">{t.yearHint}</p>

        {clients.length === 0 ? (
          <p className="rounded-xl bg-muted p-4 text-base">{t.noClients}</p>
        ) : (
          <div className="overflow-x-auto rounded-xl ring-1 ring-border">
            <table className="w-full min-w-[980px] border-collapse text-base">
              <thead>
                <tr className="bg-muted/60 text-left text-sm">
                  <th className="sticky left-0 z-10 min-w-40 bg-muted px-3 py-3 font-semibold">{t.clientsTitle}</th>
                  {months.map((m, i) => (
                    <th
                      key={keys[i]}
                      className={cn("px-2 py-3 text-center font-semibold capitalize", i === 0 && "bg-cyan-100 text-cyan-900")}
                    >
                      {monthShort.format(m)}
                      <span className="block text-xs font-normal text-muted-foreground">{m.getFullYear()}</span>
                    </th>
                  ))}
                  <th className="px-3 py-3 text-right font-semibold">{t.monthTotal}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {clients.map((c) => {
                  const rowTotal = incomes.filter((i) => i.clientId === c.id && keys.includes(i.month)).reduce((s, i) => s + i.amount, 0);
                  return (
                    <tr key={c.id}>
                      <td className="sticky left-0 z-10 bg-card px-3 py-2 font-semibold">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">{c.name}</span>
                          <button
                            type="button"
                            title={t.removeClient}
                            aria-label={t.removeClient}
                            className="shrink-0 rounded px-1 text-muted-foreground hover:text-destructive"
                            onClick={() =>
                              onChange(
                                clients.filter((x) => x.id !== c.id),
                                incomes.filter((i) => i.clientId !== c.id),
                              )
                            }
                          >
                            ✕
                          </button>
                        </div>
                      </td>
                      {keys.map((k, i) => {
                        const inc = cell(c.id, k);
                        return (
                          <td key={k} className={cn("px-1.5 py-2 align-top", i === 0 && "bg-cyan-50")}>
                            <Input
                              type="number"
                              min="0"
                              step="0.01"
                              inputMode="decimal"
                              aria-label={`${c.name} ${k}`}
                              className={cn(
                                "h-10 w-24 px-2 text-right tabular-nums",
                                inc?.received && "border-green-600 bg-green-50 text-green-900",
                              )}
                              value={inc ? inc.amount : ""}
                              onChange={(e) => setCell(c.id, k, { amount: Number(e.target.value) || 0 })}
                            />
                            {inc && (
                              <label className="mt-1 flex cursor-pointer items-center justify-end gap-1 text-xs text-muted-foreground">
                                <input
                                  type="checkbox"
                                  className="size-4 accent-green-600"
                                  checked={inc.received}
                                  onChange={() => setCell(c.id, k, { received: !inc.received })}
                                />
                                {t.received}
                              </label>
                            )}
                          </td>
                        );
                      })}
                      <td className="px-3 py-2 text-right font-semibold tabular-nums">{eur(rowTotal)}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-border bg-muted/60 font-semibold">
                  <td className="sticky left-0 z-10 bg-muted px-3 py-3">{t.monthTotal}</td>
                  {keys.map((k, i) => (
                    <td key={k} className={cn("px-2 py-3 text-right tabular-nums", i === 0 && "bg-cyan-100")}>
                      {eur(monthTotals(incomes, k).total)}
                    </td>
                  ))}
                  <td className="px-3 py-3 text-right tabular-nums">{eur(yearTotal)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      {/* Per persoon */}
      {people.length > 1 && (
        <section className="space-y-3">
          <h3 className="text-lg font-semibold tracking-tight">{t.perPerson}</h3>
          <ul className="divide-y divide-border rounded-xl bg-card ring-1 ring-border">
            {people.map((p) => {
              const x = monthTotals(p.data.incomes ?? [], nowKey);
              return (
                <li
                  key={p.id}
                  className={cn("flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3", p.id === activeId && "bg-muted/60")}
                >
                  <span className="text-base font-semibold">{label(p.name)}</span>
                  <span className="text-base tabular-nums">
                    <span className="text-green-700">{eur(x.received)}</span>
                    <span className="text-muted-foreground"> + </span>
                    <span className="text-amber-700">{eur(x.pending)}</span>
                    <span className="text-muted-foreground"> = </span>
                    <strong>{eur(x.total)}</strong>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </ColorPanel>
  );
}

function Summary({ label, value, className }: { label: string; value: string; className: string }) {
  return (
    <div className={cn("rounded-xl bg-card p-4 ring-2", className)}>
      <p className="text-base text-muted-foreground">{label}</p>
      <p className="text-2xl font-semibold tabular-nums">{value}</p>
    </div>
  );
}
