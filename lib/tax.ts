import { categoryById } from "./categories";
import { workday } from "./deadlines";
import type { AppData, Expense } from "./types";

export interface Payment {
  id: string;
  model: "303" | "130" | "100" | "RETA" | "390" | "349";
  /** Alleen indienen, geen betaling */
  fileOnly?: boolean;
  /** Wordt automatisch afgeschreven */
  auto?: boolean;
  period: string;
  due: Date;
  amount: number;
  /** Lopend kwartaal/jaar: bedrag kan nog oplopen */
  running: boolean;
  note?: { code: "ivaCarry" | "ivaRefund" | "rentaRefund" | "rentaSplit"; amount?: number };
  /** Maand (voor cuota), wordt in de UI in de juiste taal getoond */
  month?: Date;
}

const parse = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const quarterOf = (d: Date) => Math.floor(d.getMonth() / 3) + 1;

/** "2T 2026" voor een datum yyyy-mm-dd (leeg als de datum ongeldig is). */
export function quarterLabel(date: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return "";
  const d = parse(date);
  return `${quarterOf(d)}T ${d.getFullYear()}`;
}
const round = (n: number) => Math.round(n * 100) / 100;

function quarterDue(year: number, q: number): Date {
  if (q === 4) return workday(new Date(year + 1, 0, 30));
  return workday(new Date(year, q * 3, 20));
}

/** De app rekent nu alleen het kwartaal waarvoor we aangifte doen. */
export const FOCUS = { year: 2026, quarter: 4 };

const deductible = (e: Expense) => (e.category === "quota" ? 1 : categoryById(e.category).pct);

/** Geschatte IRPF (staat + gemiddelde regio) over belastbaar inkomen, minus heffingvrij minimum. */
export function irpf(taxable: number): number {
  const brackets: [number, number][] = [
    [12450, 0.19],
    [20200, 0.24],
    [35200, 0.3],
    [60000, 0.37],
    [300000, 0.45],
    [Infinity, 0.47],
  ];
  const calc = (x: number) => {
    let tax = 0;
    let prev = 0;
    for (const [limit, rate] of brackets) {
      if (x <= prev) break;
      tax += (Math.min(x, limit) - prev) * rate;
      prev = limit;
    }
    return tax;
  };
  return Math.max(0, calc(taxable) - calc(5550));
}

interface QuarterTotals {
  income: number;
  ivaOut: number;
  retentions: number;
  costs: number;
  ivaIn: number;
}

export interface Summary {
  /** q4 = alleen het 4e kwartaal tonen, year = alle kwartalen van het jaar */
  scope: "q4" | "year";
  /** Totalen van het gekozen kwartaal (FOCUS) */
  quarter: QuarterTotals;
  payments: Payment[];
  years: Record<number, QuarterTotals & { profit: number }>;
  /** Totalen per kwartaal, sleutel "jaar-kwartaal" (bv. "2026-2") */
  quarters: Record<string, QuarterTotals>;
}

export function calculate(data: AppData, today: Date): Summary {
  if (!data.profile) return { scope: "q4", quarter: { income: 0, ivaOut: 0, retentions: 0, costs: 0, ivaIn: 0 }, payments: [], years: {}, quarters: {} };
  const scope = data.profile.scope ?? "q4";
  const start = parse(data.profile.startDate);
  const expenses = data.expenses;

  const q: Record<string, QuarterTotals> = {};
  const get = (y: number, n: number) =>
    (q[`${y}-${n}`] ??= { income: 0, ivaOut: 0, retentions: 0, costs: 0, ivaIn: 0 });

  for (const inv of data.invoices) {
    const d = parse(inv.date);
    const t = get(d.getFullYear(), quarterOf(d));
    t.income += inv.base;
    t.ivaOut += (inv.base * inv.ivaPct) / 100;
    t.retentions += (inv.base * inv.retentionPct) / 100;
  }
  for (const e of expenses) {
    const d = parse(e.date);
    const t = get(d.getFullYear(), quarterOf(d));
    const pct = deductible(e);
    t.costs += e.amount * pct;
    t.ivaIn += e.ivaAmount * pct;
  }

  const payments: Payment[] = [];
  const years: Summary["years"] = {};
  const nowY = today.getFullYear();
  const nowQ = quarterOf(today);

  for (let y = start.getFullYear(); y <= nowY; y++) {
    let ivaCarry = 0;
    let cumProfit = 0;
    let cumRet = 0;
    let paid130 = 0;
    const tot = { income: 0, ivaOut: 0, retentions: 0, costs: 0, ivaIn: 0, profit: 0 };
    const firstQ = y === start.getFullYear() ? quarterOf(start) : 1;
    const lastQ = y === nowY ? nowQ : 4;

    for (let n = firstQ; n <= lastQ; n++) {
      const t = get(y, n);
      const running = y === nowY && n === nowQ;
      const due = quarterDue(y, n);

      const iva = t.ivaOut - t.ivaIn + ivaCarry;
      ivaCarry = iva < 0 ? iva : 0;
      payments.push({
        id: `303-${y}-${n}`,
        model: "303",
        period: `${n}T ${y}`,
        due,
        amount: round(Math.max(0, iva)),
        running,
        note: iva < 0 ? { code: n === 4 ? "ivaRefund" : "ivaCarry", amount: round(-iva) } : undefined,
      });

      cumProfit += t.income - t.costs;
      cumRet += t.retentions;
      const p130 = Math.max(0, 0.2 * cumProfit - cumRet - paid130);
      paid130 += p130;
      payments.push({
        id: `130-${y}-${n}`,
        model: "130",
        period: `${n}T ${y}`,
        due,
        amount: round(p130),
        running,
      });

      if (data.profile.clientTypes.includes("eu")) {
        payments.push({
          id: `349-${y}-${n}`,
          model: "349",
          period: `${n}T ${y}`,
          due,
          amount: 0,
          running,
          fileOnly: true,
        });
      }

      for (const k of Object.keys(tot) as (keyof QuarterTotals)[]) tot[k] += t[k];
    }

    tot.profit = tot.income - tot.costs;
    years[y] = tot;

    payments.push({
      id: `390-${y}`,
      model: "390",
      period: `${y}`,
      due: workday(new Date(y + 1, 0, 30)),
      amount: 0,
      running: y === nowY,
      fileOnly: true,
    });

    // Renta: 7% forfaitaire kosten (max €2.000) in estimación directa simplificada
    const net = tot.profit - Math.min(2000, Math.max(0, tot.profit) * 0.07);
    const renta = irpf(Math.max(0, net)) - paid130 - tot.retentions;
    payments.push({
      id: `100-${y}`,
      model: "100",
      period: `${y}`,
      due: workday(new Date(y + 1, 5, 30)),
      amount: round(Math.max(0, renta)),
      running: y === nowY,
      note: renta < 0 ? { code: "rentaRefund", amount: round(-renta) } : { code: "rentaSplit" },
    });
  }

  if (scope === "year") {
    // Hele jaar: alle kwartaalaangiftes, de jaaroverzichten (390) en de Renta van dit jaar. Geen cuota (handmatig).
    const inYear = (id: string) => id.endsWith(`-${FOCUS.year}`) || id.includes(`-${FOCUS.year}-`);
    const focused = payments.filter((p) => p.model !== "RETA" && inYear(p.id));
    focused.sort((a, b) => a.due.getTime() - b.due.getTime());
    const y = years[FOCUS.year] ?? { income: 0, ivaOut: 0, retentions: 0, costs: 0, ivaIn: 0 };
    return { scope, quarter: { income: y.income, ivaOut: y.ivaOut, retentions: y.retentions, costs: y.costs, ivaIn: y.ivaIn }, payments: focused, years, quarters: q };
  }

  // Alleen het gekozen kwartaal tonen (303, 130, 349), plus het jaaroverzicht 390 bij Q4.
  const focused = payments.filter((p) =>
    p.model === "390"
      ? FOCUS.quarter === 4 && p.id === `390-${FOCUS.year}`
      : p.model !== "100" && p.model !== "RETA" && p.id.endsWith(`-${FOCUS.year}-${FOCUS.quarter}`),
  );
  focused.sort((a, b) => a.due.getTime() - b.due.getTime());
  return { scope, quarter: get(FOCUS.year, FOCUS.quarter), payments: focused, years, quarters: q };
}

export const eur = (n: number) =>
  new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR" }).format(n);

/** Groepeert op kwartaal (1T eerst), binnen een kwartaal op datum. */
export function groupByQuarter<T extends { date: string }>(items: T[], amountOf: (i: T) => number) {
  const groups = new Map<string, { label: string; items: T[]; total: number }>();
  for (const i of [...items].sort((a, b) => a.date.localeCompare(b.date))) {
    const label = quarterLabel(i.date) || "—";
    const g = groups.get(label) ?? { label, items: [], total: 0 };
    g.items.push(i);
    g.total += amountOf(i);
    groups.set(label, g);
  }
  return [...groups.values()].sort((a, b) => {
    const [qa, ya] = a.label.split("T ");
    const [qb, yb] = b.label.split("T ");
    return (ya ?? "").localeCompare(yb ?? "") || (qa ?? "").localeCompare(qb ?? "");
  });
}
