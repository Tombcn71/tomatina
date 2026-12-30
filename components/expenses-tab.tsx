"use client";

import { FileLink } from "@/components/file-link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ColorPanel } from "@/components/color-panel";
import { Input } from "@/components/ui/input";
import { Field, NativeSelect } from "@/components/native-select";
import { CATEGORIES, categoryById } from "@/lib/categories";
import { uid } from "@/lib/storage";
import { useFormatters, useLang } from "@/lib/i18n";

const parseDate = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
import { eur, groupByQuarter } from "@/lib/tax";
import type { Expense } from "@/lib/types";

export function ExpensesTab({
  expenses,
  onChange,
}: {
  expenses: Expense[];
  onChange: (list: Expense[]) => void;
}) {
  const { t, lang } = useLang();
  const { listDate } = useFormatters();
  const [date, setDate] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0].id);
  const [amount, setAmount] = useState("");
  const [iva, setIva] = useState("");

  const cat = categoryById(category);
  const sorted = [...expenses].sort((a, b) => b.date.localeCompare(a.date));
  const groups = groupByQuarter(expenses, (i) => i.amount);
  const total = expenses.reduce((s, x) => s + x.amount, 0);
  const totalIva = expenses.reduce((s, x) => s + x.ivaAmount, 0);

  return (
    <ColorPanel tone="cost" title={t.costs}>
      <section className="space-y-3 border-t border-current/15 pt-5 first-of-type:border-0 first-of-type:pt-0">
        <h3 className="text-lg font-semibold tracking-tight">{t.addCost}</h3>
        <p className="text-base text-muted-foreground">{t.costHint}</p>
        <form
          className="grid gap-4 sm:grid-cols-5"
          onSubmit={(e) => {
            e.preventDefault();
            onChange([
              ...expenses,
              {
                id: uid(),
                date,
                description,
                category,
                amount: Number(amount),
                ivaAmount: Number(iva) || 0,
              },
            ]);
            setDescription("");
            setAmount("");
            setIva("");
          }}
        >
          <Field label={t.date}>
            <Input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>
          <Field label={t.description}>
            <Input
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </Field>
          <Field label={t.amountExcl}>
            <Input
              type="number"
              min="0"
              step="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </Field>
          <Field label={t.ivaOnInvoice}>
            <Input
              type="number"
              min="0"
              step="0.01"
              value={iva}
              onChange={(e) => setIva(e.target.value)}
            />
          </Field>
          <Field label={t.kind}>
            <NativeSelect
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label[lang]}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <p className="text-sm opacity-75 sm:col-span-5">
            {cat.pct < 1 ? t.deductiblePct(cat.pct * 100) : ""}
            {cat.hint[lang]}
          </p>
          <div className="sm:col-span-5">
            <Button type="submit">{t.add}</Button>
          </div>
        </form>
      </section>

      <section className="space-y-3 border-t border-current/15 pt-5 first-of-type:border-0 first-of-type:pt-0">
        <h3 className="text-lg font-semibold tracking-tight">{t.yourCosts}</h3>
        {sorted.length === 0 ? (
          <p className="text-base text-muted-foreground">{t.noCosts}</p>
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
                  {g.items.map((x) => (
                    <li
                      key={x.id}
                      className="flex items-start justify-between gap-3 rounded-xl bg-card p-4 ring-1 ring-border"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-base font-semibold">
                          {x.description}
                        </p>
                        {x.file && <FileLink path={x.file} />}
                        <p className="text-sm text-muted-foreground">
                          {categoryById(x.category).label[lang]}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {listDate.format(parseDate(x.date))}
                          {x.ivaAmount ? ` · IVA ${eur(x.ivaAmount)}` : ""}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <p className="text-lg font-semibold tabular-nums">
                          {eur(x.amount)}
                        </p>
                        <button
                          type="button"
                          className="rounded-md px-2 py-1 text-sm text-muted-foreground hover:text-destructive"
                          onClick={() =>
                            onChange(expenses.filter((e) => e.id !== x.id))
                          }
                        >
                          ✕ {t.remove}
                        </button>
                      </div>
                    </li>
                  ))}
                  <li className="flex justify-between rounded-xl bg-muted px-4 py-3 text-base font-semibold">
                    <span>{t.total}</span>
                    <span className="tabular-nums">{eur(g.total)}</span>
                  </li>
                </ul>
                <div className="hidden overflow-x-auto rounded-xl ring-1 ring-border sm:block">
                  <table className="w-full min-w-[600px] text-base">
                    <thead className="bg-muted/60 text-left text-sm font-medium text-muted-foreground">
                      <tr>
                        <th className="px-4 py-2.5 font-medium">{t.date}</th>
                        <th className="px-4 py-2.5 font-medium">
                          {t.description}
                        </th>
                        <th className="px-4 py-2.5 text-right font-medium">
                          {t.amount}
                        </th>
                        <th className="px-4 py-2.5 text-right font-medium">
                          IVA
                        </th>
                        <th className="w-10 px-2 py-2.5" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {g.items.map((x) => (
                        <tr
                          key={x.id}
                          className="group transition-colors hover:bg-muted/40"
                        >
                          <td className="whitespace-nowrap px-4 py-3.5 text-muted-foreground tabular-nums">
                            {listDate.format(parseDate(x.date))}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="font-medium">
                              {x.description}{" "}
                              {x.file && <FileLink path={x.file} />}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {categoryById(x.category).label[lang]}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-right font-medium tabular-nums">
                            {eur(x.amount)}
                          </td>
                          <td className="px-4 py-3.5 text-right tabular-nums text-muted-foreground">
                            {eur(x.ivaAmount)}
                          </td>
                          <td className="px-2 py-3 text-right">
                            <button
                              type="button"
                              aria-label={t.remove}
                              title={t.remove}
                              className="rounded-md px-2.5 py-1.5 text-muted-foreground opacity-40 transition hover:bg-destructive/10 hover:text-destructive focus:opacity-100 group-hover:opacity-100"
                              onClick={() =>
                                onChange(expenses.filter((e) => e.id !== x.id))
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
                          {t.total}
                        </td>
                        <td className="px-4 py-3.5 text-right tabular-nums">
                          {eur(g.total)}
                        </td>
                        <td className="px-4 py-3.5 text-right tabular-nums">
                          {eur(totalIva)}
                        </td>
                        <td />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            ))}
            <div className="flex justify-between rounded-xl bg-muted px-4 py-3 text-lg font-bold">
              <span>{t.total}</span>
              <span className="tabular-nums">{eur(total)}</span>
            </div>
          </div>
        )}
      </section>

      <details className="group border-t border-current/15 pt-5">
        <summary className="flex cursor-pointer list-none items-center gap-2 text-lg font-semibold [&::-webkit-details-marker]:hidden">
          <span className="inline-block transition-transform group-open:rotate-90">
            ▸
          </span>
          {t.whatDeductible}
        </summary>
        <ul className="mt-4 grid gap-4 text-base sm:grid-cols-2">
          {CATEGORIES.map((c) => (
            <li key={c.id}>
              <span className="font-medium">{c.label[lang]}</span>
              {c.pct < 1 && (
                <span className="opacity-75"> ({c.pct * 100}%)</span>
              )}
              <span className="block text-sm opacity-75">{c.hint[lang]}</span>
            </li>
          ))}
        </ul>
      </details>
    </ColorPanel>
  );
}
