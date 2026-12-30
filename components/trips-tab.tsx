"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ColorPanel } from "@/components/color-panel";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/native-select";
import { useFormatters, useLang } from "@/lib/i18n";
import { uid } from "@/lib/id";
import { eur } from "@/lib/tax";
import type { Trip } from "@/lib/types";

/** Hele maanden tot de vertrekdatum (minimaal 1); null als de datum voorbij is. */
function monthsUntil(date: string, today: Date): number | null {
  const d = new Date(`${date}T00:00:00`);
  if (Number.isNaN(d.getTime()) || d < today) return null;
  return Math.max(
    1,
    Math.ceil((d.getTime() - today.getTime()) / 86_400_000 / 30.4375),
  );
}

const perMonth = (t: Trip, today: Date) => {
  const m = monthsUntil(t.date, today);
  return m === null ? 0 : Math.max(0, t.budget - t.saved) / m;
};

export function TripsTab({
  trips,
  onChange,
}: {
  trips: Trip[];
  onChange: (list: Trip[]) => void;
}) {
  const { t } = useLang();
  const { longDate } = useFormatters();
  const [where, setWhere] = useState("");
  const [date, setDate] = useState("");
  const [budget, setBudget] = useState("");
  const [saved, setSaved] = useState("");

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const total = trips.reduce((s, x) => s + perMonth(x, today), 0);
  const update = (id: string, patch: Partial<Trip>) =>
    onChange(trips.map((x) => (x.id === id ? { ...x, ...patch } : x)));

  return (
    <ColorPanel tone="income" title={t.tripsTitle}>
      <div className="rounded-xl bg-muted p-4">
        <p className="text-base text-muted-foreground">{t.tripTotalPerMonth}</p>
        <p className="text-3xl font-semibold tabular-nums">{eur(total)}</p>
      </div>

      <section className="space-y-3">
        <h3 className="text-lg font-semibold tracking-tight">{t.tripAdd}</h3>
        <form
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            onChange([
              ...trips,
              {
                id: uid(),
                destination: where.trim(),
                date,
                budget: Number(budget) || 0,
                saved: Number(saved) || 0,
              },
            ]);
            setWhere("");
            setDate("");
            setBudget("");
            setSaved("");
          }}
        >
          <Field label={t.tripWhere}>
            <Input
              required
              value={where}
              onChange={(e) => setWhere(e.target.value)}
            />
          </Field>
          <Field label={t.tripDate}>
            <Input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>
          <Field label={t.tripBudget}>
            <Input
              type="number"
              min="0"
              step="0.01"
              required
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
            />
          </Field>
          <Field label={t.tripSaved}>
            <Input
              type="number"
              min="0"
              step="0.01"
              value={saved}
              onChange={(e) => setSaved(e.target.value)}
            />
          </Field>
          <div className="sm:col-span-2">
            <Button type="submit">{t.add}</Button>
          </div>
        </form>
      </section>

      <section className="space-y-3">
        {trips.length === 0 ? (
          <p className="text-base text-muted-foreground">{t.tripsNone}</p>
        ) : (
          <ul className="space-y-3">
            {[...trips]
              .sort((a, b) => a.date.localeCompare(b.date))
              .map((x) => {
                const months = monthsUntil(x.date, today);
                const left = Math.max(0, x.budget - x.saved);
                return (
                  <li
                    key={x.id}
                    className="space-y-3 rounded-xl bg-card p-4 ring-1 ring-border"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-lg font-semibold">
                        ✈️ {x.destination}
                      </p>
                      <button
                        type="button"
                        className="shrink-0 rounded-md px-2 py-1 text-sm text-muted-foreground hover:text-destructive"
                        onClick={() =>
                          onChange(trips.filter((y) => y.id !== x.id))
                        }
                      >
                        ✕ {t.remove}
                      </button>
                    </div>
                    <div className="flex flex-wrap items-end gap-4">
                      <label className="flex flex-col gap-1 text-sm text-muted-foreground">
                        {t.tripDate}
                        <Input
                          className="w-44"
                          type="date"
                          value={x.date}
                          onChange={(e) =>
                            update(x.id, { date: e.target.value })
                          }
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-sm text-muted-foreground">
                        {t.tripBudget}
                        <Input
                          className="w-40 text-xl font-semibold tabular-nums text-foreground"
                          type="number"
                          min="0"
                          step="0.01"
                          value={x.budget}
                          onChange={(e) =>
                            update(x.id, {
                              budget: Number(e.target.value) || 0,
                            })
                          }
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-sm text-muted-foreground">
                        {t.tripSaved}
                        <Input
                          className="w-40 text-xl font-semibold tabular-nums text-foreground"
                          type="number"
                          min="0"
                          step="0.01"
                          value={x.saved}
                          onChange={(e) =>
                            update(x.id, { saved: Number(e.target.value) || 0 })
                          }
                        />
                      </label>
                    </div>
                    <div className="rounded-lg bg-muted p-3 text-base">
                      {months === null ? (
                        <p className="text-muted-foreground">{t.tripPast}</p>
                      ) : left === 0 ? (
                        <p className="font-medium">{t.tripDone}</p>
                      ) : (
                        <p>
                          {t.tripPerMonth}:{" "}
                          <strong className="text-xl">
                            {eur(left / months)}
                          </strong>
                          <span className="text-muted-foreground">
                            {" "}
                            · {longDate.format(
                              new Date(`${x.date}T00:00:00`),
                            )}{" "}
                            · {t.tripMonthsLeft(months)}
                          </span>
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
          </ul>
        )}
      </section>
    </ColorPanel>
  );
}
