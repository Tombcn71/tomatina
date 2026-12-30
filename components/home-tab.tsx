"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ColorPanel } from "@/components/color-panel";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/native-select";
import { useFormatters, useLang } from "@/lib/i18n";
import { uid } from "@/lib/id";
import { eur } from "@/lib/tax";
import type { HomeCost } from "@/lib/types";

/** Eerstvolgende afschrijfdatum: deze maand als de dag nog niet voorbij is, anders volgende maand. */
function nextDate(day: number, today: Date): Date {
  const at = (y: number, m: number) => new Date(y, m, Math.min(day, new Date(y, m + 1, 0).getDate()));
  const thisMonth = at(today.getFullYear(), today.getMonth());
  return thisMonth >= today ? thisMonth : at(today.getFullYear(), today.getMonth() + 1);
}

export function HomeTab({ costs, onChange }: { costs: HomeCost[]; onChange: (list: HomeCost[]) => void }) {
  const { t } = useLang();
  const { longDate } = useFormatters();
  const [name, setName] = useState("");
  const [monthly, setMonthly] = useState("");
  const [day, setDay] = useState("1");

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const total = costs.reduce((s, c) => s + c.monthly, 0);
  const clampDay = (v: string) => Math.min(31, Math.max(1, Math.round(Number(v)) || 1));
  const update = (id: string, patch: Partial<HomeCost>) => onChange(costs.map((c) => (c.id === id ? { ...c, ...patch } : c)));

  return (
    <ColorPanel tone="cost" title={t.homeTitle}>
      <div className="rounded-xl bg-muted p-4">
        <p className="text-base text-muted-foreground">{t.homeTotal}</p>
        <p className="text-3xl font-semibold tabular-nums">{eur(total)}</p>
      </div>

      <section className="space-y-3">
        <h3 className="text-lg font-semibold tracking-tight">{t.homeAdd}</h3>
        <form
          className="grid gap-4 sm:grid-cols-3"
          onSubmit={(e) => {
            e.preventDefault();
            onChange([...costs, { id: uid(), name: name.trim(), monthly: Number(monthly) || 0, day: clampDay(day) }]);
            setName("");
            setMonthly("");
            setDay("1");
          }}
        >
          <Field label={t.homeName}>
            <Input required value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label={t.homeMonthly}>
            <Input type="number" min="0" step="0.01" required value={monthly} onChange={(e) => setMonthly(e.target.value)} />
          </Field>
          <Field label={t.homeDay}>
            <Input type="number" min="1" max="31" required value={day} onChange={(e) => setDay(e.target.value)} />
          </Field>
          <div className="sm:col-span-3">
            <Button type="submit">{t.add}</Button>
          </div>
        </form>
      </section>

      <section className="space-y-3">
        {costs.length === 0 ? (
          <p className="text-base text-muted-foreground">{t.homeNone}</p>
        ) : (
          <ul className="space-y-3">
            {[...costs]
              .sort((a, b) => a.day - b.day)
              .map((c) => (
                <li key={c.id} className="space-y-3 rounded-xl bg-card p-4 ring-1 ring-border">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-lg font-semibold">{c.name}</p>
                    <button
                      type="button"
                      className="shrink-0 rounded-md px-2 py-1 text-sm text-muted-foreground hover:text-destructive"
                      onClick={() => onChange(costs.filter((x) => x.id !== c.id))}
                    >
                      ✕ {t.remove}
                    </button>
                  </div>
                  <div className="flex flex-wrap items-end gap-4">
                    <label className="flex flex-col gap-1 text-sm text-muted-foreground">
                      {t.homeMonthly}
                      <Input
                        className="w-44 text-xl font-semibold tabular-nums text-foreground"
                        type="number"
                        min="0"
                        step="0.01"
                        value={c.monthly}
                        onChange={(e) => update(c.id, { monthly: Number(e.target.value) || 0 })}
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-sm text-muted-foreground">
                      {t.homeDay}
                      <Input
                        className="w-28 text-xl font-semibold tabular-nums text-foreground"
                        type="number"
                        min="1"
                        max="31"
                        value={c.day}
                        onChange={(e) => update(c.id, { day: clampDay(e.target.value) })}
                      />
                    </label>
                  </div>
                  <p className="rounded-lg bg-muted p-3 text-base">
                    {t.homeLine(c.day)} · {t.homeNext}: <strong>{longDate.format(nextDate(c.day, today))}</strong>
                  </p>
                </li>
              ))}
          </ul>
        )}
      </section>
    </ColorPanel>
  );
}
