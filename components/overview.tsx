"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { eur, FOCUS, type Payment, type Summary } from "@/lib/tax";
import { cn } from "@/lib/utils";
import { TONES, type Tone } from "@/components/color-panel";
import { useFormatters, useLang, type Dict } from "@/lib/i18n";


const isOpen = (p: Payment, paid: string[]) => !p.fileOnly && p.amount > 0 && !paid.includes(p.id);
const daysUntil = (d: Date, today: Date) => Math.round((d.getTime() - today.getTime()) / 86_400_000);

function Stat({
  label,
  value,
  sub,
  highlight,
  tone,
}: {
  label: string;
  value: string;
  sub: string;
  highlight?: boolean;
  tone?: Tone;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl p-4",
        tone ? TONES[tone].stat : highlight ? "bg-primary text-primary-foreground" : "bg-muted",
      )}
    >
      <p className="text-base font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums">{value}</p>
      <p className="text-sm text-muted-foreground">{sub}</p>
    </div>
  );
}

function Op({ children }: { children: React.ReactNode }) {
  return <span className="text-center text-xl font-medium leading-none text-muted-foreground">{children}</span>;
}

function DueLine({ date, today, label }: { date: Date; today: Date; label?: string }) {
  const { t } = useLang();
  const { longDate } = useFormatters();
  const days = daysUntil(date, today);
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-white/15 px-3 py-1.5">
      <span className="text-base">
        {label ?? t.dueBy} <strong className="capitalize">{longDate.format(date)}</strong>
      </span>
      <span
        className={cn(
          "rounded-full px-3 py-1 text-sm font-semibold",
          days < 0 ? "bg-red-500" : days <= 14 ? "bg-amber-400 text-amber-950" : "bg-white text-slate-900",
        )}
      >
        {days < 0 ? t.daysLate(-days) : days === 0 ? t.today : t.daysLeft(days)}
      </span>
    </div>
  );
}

export function NowSummary({ summary, paid, today }: { summary: Summary; paid: string[]; today: Date }) {
  const { t: tr } = useLang();
  const { shortDate } = useFormatters();
  const year = FOCUS.year;
  const t = summary.years[year] ?? { income: 0, ivaOut: 0, costs: 0, retentions: 0 };
  const q = summary.quarter;
  const ivaResult = q.ivaOut - q.ivaIn;
  const profit = t.income - t.costs;
  const tax20 = Math.max(0, profit) * 0.2;
  const open = summary.payments.filter((p) => isOpen(p, paid));
  const taxOpen = open;
  const taxDate = taxOpen[0]?.due;
  const taxNext = taxOpen.filter((p) => p.due.getTime() === taxDate?.getTime());
  const taxNextTotal = taxNext.reduce((s, p) => s + p.amount, 0);
  const taxAll = taxOpen.reduce((s, p) => s + p.amount, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-2xl font-semibold tracking-tight">
          {taxDate ? tr.mandatoryUntil(shortDate.format(taxDate)) : tr.mandatory}
        </h2>
        <span className="rounded-full bg-secondary px-3 py-1 text-sm font-semibold text-secondary-foreground">
          {summary.scope === "year" ? tr.wholeYear(FOCUS.year) : `Q4 ${FOCUS.year}`}
        </span>
      </div>
      <div className="grid gap-4">
        <div className="rounded-2xl bg-violet-600 px-5 py-4 text-white shadow-sm">
          <p className="text-base font-medium text-white/85">{tr.tax}</p>
          {taxDate ? (
            <>
              <p className="mt-1 text-4xl font-semibold tracking-tight tabular-nums">{eur(taxNextTotal)}</p>
              <p className="mt-1 text-base text-white/90">
                {taxNext.map((p) => `${tr.model[p.model]} ${eur(p.amount)}`).join(" + ")}
              </p>
              <DueLine date={taxDate} today={today} />
              {taxAll > taxNextTotal && (
                <p className="mt-2 text-base text-white/85">
                  {tr.laterStill} <strong className="text-white">{eur(taxAll - taxNextTotal)}</strong> {tr.laterDates}
                </p>
              )}
            </>
          ) : (
            <p className="mt-2 text-3xl font-bold">{tr.nothingOpen}</p>
          )}
        </div>
      </div>

      <div className="rounded-2xl bg-card p-5 ring-1 ring-border sm:p-6">
        <h2 className="text-xl font-semibold tracking-tight">{tr.yourYear(year)}</h2>
        <div className="mt-4 grid items-center gap-3 sm:grid-cols-[1fr_auto_1fr_auto_1fr]">
          <Stat label={tr.invoiced} value={eur(t.income)} sub={tr.withoutIva} tone="invoice" />
          <Op>−</Op>
          <Stat label={tr.costs} value={eur(t.costs)} sub={tr.inclQuota} tone="cost" />
          <Op>=</Op>
          <Stat label={tr.profit} value={eur(profit)} sub={tr.beforeTax} tone="profit" />
        </div>
        <div className="mt-3 grid items-center gap-3 sm:grid-cols-[1fr_auto_1fr_auto_1fr]">
          <Stat label={tr.profit} value={eur(profit)} sub={tr.fromAbove} tone="profit" />
          <Op>×</Op>
          <Stat label={tr.taxRate} value="20%" sub={tr.advance130} />
          <Op>=</Op>
          <Stat
            label={tr.taxToPay}
            value={eur(Math.max(0, tax20 - t.retentions))}
            sub={t.retentions > 0 ? tr.minusWithheld(eur(tax20), eur(t.retentions)) : tr.overYear(year)}
            tone="tax"
          />
        </div>
      </div>

      {(q.ivaOut > 0 || q.ivaIn > 0) && (
        <div className="rounded-2xl bg-card p-5 ring-1 ring-border sm:p-6">
          <h2 className="text-xl font-semibold tracking-tight">{tr.ivaTitle}</h2>
          <div className="mt-4 grid items-center gap-3 sm:grid-cols-[1fr_auto_1fr_auto_1fr]">
            <Stat label={tr.ivaCharged} value={eur(q.ivaOut)} sub={tr.ivaChargedSub} tone="invoice" />
            <Op>−</Op>
            <Stat label={tr.ivaPaid} value={eur(q.ivaIn)} sub={tr.ivaPaidSub} tone="cost" />
            <Op>=</Op>
            <Stat
              label={ivaResult < 0 ? tr.ivaToRefund : tr.ivaToPay}
              value={eur(Math.abs(ivaResult))}
              sub={tr.ivaResultSub}
              tone="tax"
            />
          </div>
        </div>
      )}
    </div>
  );
}

function noteText(t: Dict, note: NonNullable<Payment["note"]>) {
  return t.note[note.code](note.amount !== undefined ? eur(note.amount) : "");
}

const MODEL_STYLE: Record<Payment["model"], string> = {
  "303": "bg-violet-600 text-white",
  "130": "bg-violet-600 text-white",
  "100": "bg-violet-600 text-white",
  RETA: "bg-green-600 text-white",
  "349": "bg-slate-600 text-white",
  "390": "bg-slate-600 text-white",
};

export function PaymentTimeline({
  summary,
  paid,
  onTogglePaid,
  today,
}: {
  summary: Summary;
  paid: string[];
  onTogglePaid: (id: string) => void;
  today: Date;
}) {
  const [showDone, setShowDone] = useState(false);
  const { t } = useLang();
  const { longDate, dayNum, monthShort, monthName } = useFormatters();

  const groups = new Map<number, Payment[]>();
  for (const p of summary.payments) groups.set(p.due.getTime(), [...(groups.get(p.due.getTime()) ?? []), p]);

  const entries = [...groups.entries()].map(([t, items]) => ({
    date: new Date(t),
    items,
    total: items.filter((p) => isOpen(p, paid)).reduce((s, p) => s + p.amount, 0),
    done: new Date(t) < today && items.every((p) => !isOpen(p, paid)),
  }));
  const visible = entries.filter((e) => showDone || !e.done);
  const hidden = entries.filter((e) => e.done).length;

  return (
    <section className="space-y-4">
      <h2 className="text-2xl font-semibold tracking-tight">{t.whatWhen}</h2>

      {visible.map(({ date, items, total, done }) => {
        const late = !done && date < today && total > 0;
        return (
          <div
            key={date.getTime()}
            className={cn(
              "flex flex-col gap-3 rounded-2xl bg-card p-4 ring-1 ring-border sm:flex-row sm:gap-5 sm:p-5",
              done && "opacity-50",
              late && "ring-2 ring-red-500",
            )}
          >
            <div className="flex w-full shrink-0 flex-row items-baseline justify-center gap-2 rounded-lg bg-secondary py-2 sm:w-16 sm:flex-col sm:items-center sm:gap-0 text-secondary-foreground">
              <span className="text-2xl font-semibold leading-none">{dayNum.format(date)}</span>
              <span className="text-sm font-medium uppercase">{monthShort.format(date)}</span>
              <span className="text-xs font-medium opacity-70">{date.getFullYear()}</span>
            </div>

            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-lg font-semibold capitalize">
                  {longDate.format(date)}
                  {late && <span className="ml-2 text-sm text-red-600">{t.late}</span>}
                </span>
                <span className="text-xl font-semibold tabular-nums">{eur(total)}</span>
              </div>

              <ul className="space-y-2">
                {items.map((p) => {
                  const isPaid = paid.includes(p.id);
                  const payable = !p.fileOnly && p.amount > 0;
                  return (
                    <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-base">
                      {payable ? (
                        <input
                          type="checkbox"
                          className="size-5 accent-primary"
                          checked={isPaid}
                          onChange={() => onTogglePaid(p.id)}
                          aria-label={t.paid}
                        />
                      ) : (
                        <span className="size-5" />
                      )}
                      <span className={cn("rounded-md px-2 py-0.5 text-sm font-semibold", MODEL_STYLE[p.model])}>
                        {p.model}
                      </span>
                      <span className="min-w-0 flex-1 font-medium">
                        {t.model[p.model]}{" "}
                        <span className="font-medium text-muted-foreground">
                          {p.month ? monthName.format(p.month) : p.period}
                        </span>
                        {p.running && (
                          <span className="ml-2 rounded-full bg-amber-400 px-2 py-0.5 text-sm font-medium text-amber-950">
                            {t.running}
                          </span>
                        )}
                        {p.auto && (
                          <span className="ml-2 rounded-full bg-green-600 px-2 py-0.5 text-sm font-medium text-white">
                            {t.automatic}
                          </span>
                        )}
                        {p.note && (
                          <span className="block text-sm text-muted-foreground">{noteText(t, p.note)}</span>
                        )}
                      </span>
                      <span
                        className={cn(
                          "text-right font-semibold tabular-nums",
                          isPaid && "text-muted-foreground line-through",
                          !payable && "font-normal text-muted-foreground",
                        )}
                      >
                        {p.fileOnly ? t.fileOnly : p.amount === 0 ? t.zeroFile : eur(p.amount)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        );
      })}

      {hidden > 0 && (
        <Button variant="outline" onClick={() => setShowDone((v) => !v)}>
          {showDone ? t.hideDone : t.showDone(hidden)}
        </Button>
      )}
    </section>
  );
}

export function FormsChecklist({
  summary,
  filed,
  onToggle,
}: {
  summary: Summary;
  filed: string[];
  onToggle: (id: string) => void;
}) {
  const { t } = useLang();
  const { shortDate } = useFormatters();
  const forms = summary.payments;
  if (forms.length === 0) return null;
  const due = forms[0].due;

  return (
    <section className="space-y-4 rounded-2xl bg-card p-5 ring-1 ring-border sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-2xl font-semibold tracking-tight">{t.formsTitle}</h2>
        <span className="text-base text-muted-foreground">
          {t.dueBy} {shortDate.format(due)}
        </span>
      </div>
      <ul className="divide-y divide-border">
        {forms.map((p) => {
          const id = `filed-${p.id}`;
          const done = filed.includes(id);
          const pays = !p.fileOnly && p.amount > 0;
          return (
            <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
              <input
                type="checkbox"
                className="size-5 accent-primary"
                checked={done}
                onChange={() => onToggle(id)}
                aria-label={t.formsFiled}
              />
              <span className={cn("rounded-md px-2.5 py-1 text-base font-semibold", MODEL_STYLE[p.model])}>
                {p.model}
              </span>
              <span className={cn("min-w-0 flex-1 text-lg font-medium", done && "text-muted-foreground line-through")}>
                {t.modelDesc[p.model]}
              </span>
              <span className={cn("text-lg font-semibold tabular-nums", !pays && "font-normal text-muted-foreground")}>
                {pays ? `${eur(p.amount)} ${t.formsPayNow}` : t.formsNoPay}
              </span>
            </li>
          );
        })}
      </ul>
      <a
        href="https://sede.agenciatributaria.gob.es"
        target="_blank"
        rel="noreferrer"
        className="inline-flex h-11 items-center rounded-lg bg-primary px-5 text-base font-medium text-primary-foreground hover:bg-primary/90"
      >
        {t.formsOpen} ↗
      </a>
      <p className="text-sm text-muted-foreground">{t.formsHint}</p>
    </section>
  );
}
