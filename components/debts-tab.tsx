"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ColorPanel } from "@/components/color-panel";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/native-select";
import { useFormatters, useLang } from "@/lib/i18n";
import { uid } from "@/lib/storage";
import { eur } from "@/lib/tax";
import type { Debt } from "@/lib/types";

/** Eerstvolgende betaaldatum: deze maand als de dag nog niet voorbij is, anders volgende maand. */
function nextPaymentDate(day: number, today: Date): Date {
  const at = (y: number, m: number) => new Date(y, m, Math.min(day, new Date(y, m + 1, 0).getDate()));
  const thisMonth = at(today.getFullYear(), today.getMonth());
  return thisMonth >= today ? thisMonth : at(today.getFullYear(), today.getMonth() + 1);
}

export function DebtsTab({ debts, onChange }: { debts: Debt[]; onChange: (list: Debt[]) => void }) {
  const { t } = useLang();
  const { longDate } = useFormatters();
  const [creditor, setCreditor] = useState("");
  const [total, setTotal] = useState("");
  const [hasPlan, setHasPlan] = useState(false);
  const [monthly, setMonthly] = useState("");
  const [day, setDay] = useState("1");

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const totalDebt = debts.reduce((s, d) => s + d.total, 0);
  const totalMonthly = debts.filter((d) => d.hasPlan).reduce((s, d) => s + d.monthly, 0);
  const update = (id: string, patch: Partial<Debt>) => onChange(debts.map((d) => (d.id === id ? { ...d, ...patch } : d)));

  return (
    <ColorPanel tone="debt" title={t.debtsTitle}>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl bg-muted p-4">
          <p className="text-base text-muted-foreground">{t.debtsTotal}</p>
          <p className="text-3xl font-semibold tabular-nums">{eur(totalDebt)}</p>
        </div>
        <div className="rounded-xl bg-muted p-4">
          <p className="text-base text-muted-foreground">{t.debtsMonthly}</p>
          <p className="text-3xl font-semibold tabular-nums">{eur(totalMonthly)}</p>
        </div>
      </div>

      <section className="space-y-3">
        <h3 className="text-lg font-semibold tracking-tight">{t.addDebt}</h3>
        <form
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            onChange([
              ...debts,
              {
                id: uid(),
                creditor: creditor.trim(),
                total: Number(total),
                hasPlan,
                monthly: hasPlan ? Number(monthly) || 0 : 0,
                day: hasPlan ? Math.min(31, Math.max(1, Number(day) || 1)) : 1,
              },
            ]);
            setCreditor("");
            setTotal("");
            setHasPlan(false);
            setMonthly("");
            setDay("1");
          }}
        >
          <Field label={t.creditor}>
            <Input required value={creditor} onChange={(e) => setCreditor(e.target.value)} />
          </Field>
          <Field label={t.debtTotal}>
            <Input type="number" min="0" step="0.01" required value={total} onChange={(e) => setTotal(e.target.value)} />
          </Field>
          <label className="flex cursor-pointer items-center gap-3 text-base font-medium sm:col-span-2">
            <input
              type="checkbox"
              className="size-5 accent-primary"
              checked={hasPlan}
              onChange={(e) => setHasPlan(e.target.checked)}
            />
            {t.hasPlan}
          </label>
          {hasPlan && (
            <>
              <Field label={t.planMonthly}>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={monthly}
                  onChange={(e) => setMonthly(e.target.value)}
                />
              </Field>
              <Field label={t.planDay}>
                <Input type="number" min="1" max="31" required value={day} onChange={(e) => setDay(e.target.value)} />
              </Field>
            </>
          )}
          <div className="sm:col-span-2">
            <Button type="submit">{t.add}</Button>
          </div>
        </form>
      </section>

      <section className="space-y-3">
        {debts.length === 0 ? (
          <p className="text-base text-muted-foreground">{t.noDebts}</p>
        ) : (
          <ul className="space-y-3">
            {debts.map((d) => {
              const next = d.hasPlan && d.monthly > 0 ? nextPaymentDate(d.day, today) : null;
              const days = next ? Math.round((next.getTime() - today.getTime()) / 86_400_000) : 0;
              const months = d.hasPlan && d.monthly > 0 ? Math.ceil(d.total / d.monthly) : 0;
              return (
                <li key={d.id} className="space-y-3 rounded-xl bg-card p-4 ring-1 ring-border">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-lg font-semibold">{d.creditor}</p>
                    <button
                      type="button"
                      className="shrink-0 rounded-md px-2 py-1 text-sm text-muted-foreground hover:text-destructive"
                      onClick={() => onChange(debts.filter((x) => x.id !== d.id))}
                    >
                      ✕ {t.remove}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <label className="flex flex-col gap-1 text-sm text-muted-foreground">
                      {t.debtLeft}
                      <Input
                        className="w-44 text-xl font-semibold tabular-nums text-foreground"
                        type="number"
                        min="0"
                        step="0.01"
                        value={d.total}
                        onChange={(e) => update(d.id, { total: Number(e.target.value) || 0 })}
                      />
                    </label>
                  </div>

                  {d.hasPlan && d.monthly > 0 ? (
                    <div className="space-y-1 rounded-lg bg-muted p-3 text-base">
                      <p className="font-medium">{t.planLine(eur(d.monthly), d.day)}</p>
                      {next && (
                        <p className="text-muted-foreground">
                          {t.nextPayment}: <strong className="text-foreground">{longDate.format(next)}</strong> (
                          {t.inDays(days)}) · {t.monthsLeft(months)}
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="rounded-lg bg-muted p-3 text-base text-muted-foreground">{t.noPlan}</p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </ColorPanel>
  );
}
