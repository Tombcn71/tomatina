import { CATEGORIES } from "@/lib/categories";
import { uid } from "@/lib/id";
import { calculate } from "@/lib/tax";
import type { AppData, Profile } from "@/lib/types";

/**
 * Gereedschap van de assistent. `applyTool` is een pure functie op de gegevens van één persoon.
 * De server draait hem op de rij in de database (lezen én wijzigen) en slaat het resultaat direct op.
 */

const round = (n: number) => Math.round(n * 100) / 100;
const isDate = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
const isMonth = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}$/.test(s);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const str = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 120) : "");

export const TOOLS = [
  {
    name: "get_data",
    description:
      "Lees de actuele gegevens uit de database van deze persoon. Gebruik dit ALTIJD eerst voor je iets zegt over bedragen, facturen of betalingen, en voor je iets wijzigt of verwijdert (je hebt de id's nodig). section: profile, invoices, expenses, clients (opdrachtgevers), homecosts (vaste maandkosten van het huis), trips (vakanties: wat apart gezet moet worden per maand reken je zelf uit), incomes (inkomsten per klant/maand), debts, payments (belasting: wat, wanneer, hoeveel, gedaan) of summary (totalen per jaar). from/to zijn optionele filters (yyyy-mm-dd, of yyyy-mm bij incomes).",
    input_schema: {
      type: "object",
      properties: {
        section: { type: "string", enum: ["profile", "invoices", "expenses", "clients", "incomes", "debts", "homecosts", "trips", "payments", "summary"] },
        from: { type: "string" },
        to: { type: "string" },
      },
      required: ["section"],
      additionalProperties: false,
    },
  },
  {
    name: "add_invoice",
    description:
      "Voeg een uitgegeven factura toe. 'base' is het bedrag zonder IVA. Verlegde IVA (EU-klant) = ivaPct 0 en retentionPct 0. Spaanse empresa = ivaPct 21, retentionPct 7.",
    input_schema: {
      type: "object",
      properties: {
        date: { type: "string", description: "yyyy-mm-dd" },
        client: { type: "string" },
        base: { type: "number" },
        ivaPct: { type: "number", enum: [0, 4, 10, 21] },
        retentionPct: { type: "number" },
      },
      required: ["date", "client", "base", "ivaPct", "retentionPct"],
      additionalProperties: false,
    },
  },
  {
    name: "add_expense",
    description: "Voeg een kost (gasto) toe. Cuota autónomos: category 'quota' en ivaAmount 0. 'amount' is zonder IVA.",
    input_schema: {
      type: "object",
      properties: {
        date: { type: "string", description: "yyyy-mm-dd" },
        description: { type: "string" },
        category: { type: "string", enum: CATEGORIES.map((c) => c.id) },
        amount: { type: "number" },
        ivaAmount: { type: "number" },
      },
      required: ["date", "description", "category", "amount", "ivaAmount"],
      additionalProperties: false,
    },
  },
  {
    name: "set_income",
    description: "Zet het bedrag dat een opdrachtgever in een maand betaalt, en of het al ontvangen is. Maakt de opdrachtgever aan als die nog niet bestaat.",
    input_schema: {
      type: "object",
      properties: {
        client: { type: "string" },
        month: { type: "string", description: "yyyy-mm" },
        amount: { type: "number" },
        received: { type: "boolean" },
      },
      required: ["client", "month", "amount", "received"],
      additionalProperties: false,
    },
  },
  {
    name: "add_debt",
    description: "Voeg een schuld (deuda) toe. Zonder betalingsregeling: hasPlan false, monthly 0, day 1.",
    input_schema: {
      type: "object",
      properties: {
        creditor: { type: "string" },
        total: { type: "number" },
        hasPlan: { type: "boolean" },
        monthly: { type: "number" },
        day: { type: "integer", minimum: 1, maximum: 31 },
      },
      required: ["creditor", "total", "hasPlan", "monthly", "day"],
      additionalProperties: false,
    },
  },
  {
    name: "add_home_cost",
    description: "Voeg een vaste maandelijkse kost van het huis toe (huur, stroom, internet...), met de dag van de maand waarop het wordt afgeschreven.",
    input_schema: {
      type: "object",
      properties: {
        name: { type: "string" },
        monthly: { type: "number" },
        day: { type: "integer", minimum: 1, maximum: 31 },
      },
      required: ["name", "monthly", "day"],
      additionalProperties: false,
    },
  },
  {
    name: "add_trip",
    description: "Voeg een vakantie toe waarvoor gespaard wordt: bestemming, vertrekdatum (yyyy-mm-dd), totaal budget en wat al apart staat (0 als niets).",
    input_schema: {
      type: "object",
      properties: {
        destination: { type: "string" },
        date: { type: "string" },
        budget: { type: "number" },
        saved: { type: "number" },
      },
      required: ["destination", "date", "budget", "saved"],
      additionalProperties: false,
    },
  },
  {
    name: "update_item",
    description:
      "Wijzig een bestaand item (id uit get_data). Geef in 'changes' alleen de velden die veranderen. Velden per soort — invoice: date, client, base, ivaPct, retentionPct. expense: date, description, category, amount, ivaAmount. debt: creditor, total, hasPlan, monthly, day. homecost: name, monthly, day. trip: destination, date, budget, saved. income: amount, received.",
    input_schema: {
      type: "object",
      properties: {
        kind: { type: "string", enum: ["invoice", "expense", "debt", "homecost", "trip", "income"] },
        id: { type: "string" },
        changes: {
          type: "object",
          properties: {
            date: { type: "string" },
            client: { type: "string" },
            base: { type: "number" },
            ivaPct: { type: "number" },
            retentionPct: { type: "number" },
            description: { type: "string" },
            category: { type: "string", enum: CATEGORIES.map((c) => c.id) },
            amount: { type: "number" },
            ivaAmount: { type: "number" },
            creditor: { type: "string" },
            total: { type: "number" },
            hasPlan: { type: "boolean" },
            monthly: { type: "number" },
            day: { type: "integer" },
            received: { type: "boolean" },
          },
          additionalProperties: false,
        },
      },
      required: ["kind", "id", "changes"],
      additionalProperties: false,
    },
  },
  {
    name: "update_profile",
    description:
      "Wijzig het profiel: startDate (yyyy-mm-dd), scope ('q4' = alleen 4e kwartaal 2026, 'year' = het hele jaar), clientTypes (lijst van 'eu', 'es', 'part') en retentionPct (elk percentage 0-100, bijvoorbeeld 7, 15 of 10.5). Geef alleen wat verandert.",
    input_schema: {
      type: "object",
      properties: {
        startDate: { type: "string" },
        scope: { type: "string", enum: ["q4", "year"] },
        clientTypes: { type: "array", items: { type: "string", enum: ["eu", "es", "part"] } },
        retentionPct: { type: "number" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "set_payment_done",
    description: "Markeer een belastingbetaling of -aangifte uit 'payments' (veld id) als gedaan of weer als niet gedaan.",
    input_schema: {
      type: "object",
      properties: { id: { type: "string" }, done: { type: "boolean" } },
      required: ["id", "done"],
      additionalProperties: false,
    },
  },
  {
    name: "delete_item",
    description: "Verwijder een item via het id uit get_data. Vraag de gebruiker eerst om bevestiging als het niet duidelijk is welk item hij bedoelt.",
    input_schema: {
      type: "object",
      properties: {
        kind: { type: "string", enum: ["invoice", "expense", "debt", "homecost", "trip", "income"] },
        id: { type: "string" },
      },
      required: ["kind", "id"],
      additionalProperties: false,
    },
  },
  {
    name: "prepare_application",
    description:
      "Bereid een aanvraag voor (bv. aplazamiento/fraccionamiento bij AEAT of TGSS) als ingevuld dossier dat de gebruiker in de sede kan overnemen. Dient NIET in. Gebruik alleen na het verzamelen van de ontbrekende gegevens. Zet nooit NIF/NIE of bankgegevens in het dossier.",
    input_schema: {
      type: "object",
      properties: {
        authority: { type: "string", enum: ["AEAT", "TGSS", "OTHER"] },
        title: { type: "string" },
        debt: { type: "string", description: "Welke schuld: modelo/concepto + periodo" },
        amount: { type: "number" },
        installments: { type: "integer", minimum: 1, maximum: 120 },
        firstPaymentDate: { type: "string", description: "yyyy-mm-dd" },
        reason: { type: "string", description: "Motivering, kort en feitelijk, in het Spaans, klaar om te plakken" },
        documents: { type: "array", items: { type: "string" } },
        steps: { type: "array", items: { type: "string" }, description: "Stappen in de sede, in volgorde" },
        sedeUrl: { type: "string", description: "Officiële https-link (gob.es of seg-social.es)" },
      },
      required: ["authority", "title", "debt", "amount", "reason", "documents", "steps"],
      additionalProperties: false,
    },
  },
] as const;

export interface ToolResult {
  data: AppData;
  ok: boolean;
  message: string;
}

const fail = (data: AppData, message: string): ToolResult => ({ data, ok: false, message });
const ok = (data: AppData, message: string): ToolResult => ({ data, ok: true, message });
const kinds = { invoice: "invoices", expense: "expenses", debt: "debts", homecost: "homeCosts", trip: "trips", income: "incomes" } as const;

const day = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function read(data: AppData, input: Record<string, unknown>, today: Date): ToolResult {
  const from = typeof input.from === "string" ? input.from : "";
  const to = typeof input.to === "string" ? input.to : "";
  const within = (v: string) => (!from || v >= from) && (!to || v <= to);
  let out: unknown;
  switch (input.section) {
    case "profile":
      out = data.profile ?? "Nog geen profiel ingevuld.";
      break;
    case "invoices":
      out = data.invoices.filter((i) => within(i.date)).sort((a, b) => a.date.localeCompare(b.date));
      break;
    case "expenses":
      out = data.expenses.filter((e) => within(e.date)).sort((a, b) => a.date.localeCompare(b.date));
      break;
    case "clients":
      out = data.clients;
      break;
    case "incomes":
      out = data.incomes.filter((i) => within(i.month)).map((i) => ({ ...i, client: data.clients.find((c) => c.id === i.clientId)?.name }));
      break;
    case "debts":
      out = data.debts;
      break;
    case "trips":
      out = data.trips ?? [];
      break;
    case "homecosts":
      out = data.homeCosts ?? [];
      break;
    case "payments": {
      const s = calculate(data, today);
      out = s.payments.map((p) => ({ id: p.id, model: p.model, period: p.period, due: day(p.due), amount: p.amount, fileOnly: !!p.fileOnly, done: data.paid.includes(p.id) }));
      break;
    }
    case "summary": {
      const s = calculate(data, today);
      out = { vandaag: day(today), scope: s.scope, jaren: s.years, gekozenPeriode: s.quarter };
      break;
    }
    default:
      return fail(data, "Onbekende sectie.");
  }
  const text = JSON.stringify(out);
  return ok(data, text.length > 30000 ? `${text.slice(0, 30000)} …(ingekort: gebruik from/to)` : text);
}

export function applyTool(data: AppData, name: string, raw: unknown, today: Date): ToolResult {
  const i = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;

  switch (name) {
    case "get_data":
      return read(data, i, today);

    case "add_invoice": {
      const base = num(i.base);
      const iva = num(i.ivaPct);
      const ret = num(i.retentionPct);
      const client = str(i.client);
      if (!isDate(i.date) || base === null || base <= 0 || iva === null || ret === null || !client)
        return fail(data, "Ongeldige factuur: controleer datum, klant en bedrag.");
      const invoice = { id: uid(), date: i.date, client, base: round(base), ivaPct: iva, retentionPct: ret };
      return ok({ ...data, invoices: [...data.invoices, invoice] }, `Factuur toegevoegd (id ${invoice.id}).`);
    }
    case "add_expense": {
      const amount = num(i.amount);
      const iva = num(i.ivaAmount) ?? 0;
      const desc = str(i.description);
      const cat = CATEGORIES.find((c) => c.id === i.category);
      if (!isDate(i.date) || amount === null || amount <= 0 || !desc || !cat)
        return fail(data, "Ongeldige kost: controleer datum, omschrijving, categorie en bedrag.");
      const expense = { id: uid(), date: i.date, description: desc, category: cat.id, amount: round(amount), ivaAmount: round(iva) };
      return ok({ ...data, expenses: [...data.expenses, expense] }, `Kost toegevoegd (id ${expense.id}).`);
    }
    case "set_income": {
      const amount = num(i.amount);
      const clientName = str(i.client);
      if (!isMonth(i.month) || amount === null || amount < 0 || !clientName || typeof i.received !== "boolean")
        return fail(data, "Ongeldige inkomsten: controleer opdrachtgever, maand en bedrag.");
      const clients = [...data.clients];
      let c = clients.find((x) => x.name.toLowerCase() === clientName.toLowerCase());
      if (!c) {
        c = { id: uid(), name: clientName };
        clients.push(c);
      }
      const clientId = c.id;
      const existing = data.incomes.find((x) => x.clientId === clientId && x.month === i.month);
      const incomes = existing
        ? data.incomes.map((x) => (x === existing ? { ...x, amount: round(amount), received: i.received as boolean } : x))
        : [...data.incomes, { id: uid(), clientId, month: i.month, amount: round(amount), received: i.received as boolean }];
      return ok({ ...data, clients, incomes }, `Inkomsten van ${c.name} voor ${i.month} gezet.`);
    }
    case "add_debt": {
      const total = num(i.total);
      const monthly = num(i.monthly) ?? 0;
      const d = num(i.day) ?? 1;
      const creditor = str(i.creditor);
      if (total === null || total <= 0 || !creditor || typeof i.hasPlan !== "boolean" || d < 1 || d > 31)
        return fail(data, "Ongeldige schuld: controleer schuldeiser en bedrag.");
      const debt = { id: uid(), creditor, total: round(total), hasPlan: i.hasPlan, monthly: i.hasPlan ? round(monthly) : 0, day: Math.round(d) };
      return ok({ ...data, debts: [...data.debts, debt] }, `Schuld toegevoegd (id ${debt.id}).`);
    }
    case "add_home_cost": {
      const monthly = num(i.monthly);
      const d = num(i.day);
      const name = str(i.name);
      if (monthly === null || monthly < 0 || !name || d === null || d < 1 || d > 31) return fail(data, "Ongeldige kost: controleer naam, bedrag en dag.");
      const c = { id: uid(), name, monthly: round(monthly), day: Math.round(d) };
      return ok({ ...data, homeCosts: [...(data.homeCosts ?? []), c] }, `Kost van het huis toegevoegd (id ${c.id}).`);
    }
    case "add_trip": {
      const budget = num(i.budget);
      const saved = num(i.saved) ?? 0;
      const destination = str(i.destination);
      if (budget === null || budget < 0 || saved < 0 || !destination || !isDate(i.date)) return fail(data, "Ongeldige vakantie: controleer bestemming, datum en bedrag.");
      const trip = { id: uid(), destination, date: i.date, budget: round(budget), saved: round(saved) };
      return ok({ ...data, trips: [...(data.trips ?? []), trip] }, `Vakantie toegevoegd (id ${trip.id}).`);
    }
    case "update_item": {
      const key = kinds[i.kind as keyof typeof kinds];
      const id = str(i.id);
      const ch = (i.changes && typeof i.changes === "object" ? i.changes : {}) as Record<string, unknown>;
      if (!key || !id) return fail(data, "Ongeldig type of id.");
      const list = (data[key] ?? []) as unknown as Record<string, unknown>[];
      const item = list.find((x) => x.id === id);
      if (!item) return fail(data, "Niet gevonden.");
      const allowed: Record<string, Record<string, "date" | "month" | "text" | "num" | "bool">> = {
        invoices: { date: "date", client: "text", base: "num", ivaPct: "num", retentionPct: "num" },
        expenses: { date: "date", description: "text", category: "text", amount: "num", ivaAmount: "num" },
        debts: { creditor: "text", total: "num", hasPlan: "bool", monthly: "num", day: "num" },
        homeCosts: { name: "text", monthly: "num", day: "num" },
        trips: { destination: "text", date: "date", budget: "num", saved: "num" },
        incomes: { amount: "num", received: "bool" },
      };
      const next = { ...item };
      for (const [field, type] of Object.entries(allowed[key])) {
        if (!(field in ch)) continue;
        const v = ch[field];
        if (type === "date" && !isDate(v)) return fail(data, `Ongeldige datum voor ${field}.`);
        if (type === "text" && !str(v)) return fail(data, `Ongeldige tekst voor ${field}.`);
        if (type === "num" && (num(v) === null || (num(v) as number) < 0)) return fail(data, `Ongeldig getal voor ${field}.`);
        if (type === "bool" && typeof v !== "boolean") return fail(data, `Ongeldige waarde voor ${field}.`);
        if (field === "category" && !CATEGORIES.some((c) => c.id === v)) return fail(data, "Onbekende categorie.");
        next[field] = type === "text" ? str(v) : type === "num" ? round(v as number) : v;
      }
      return ok({ ...data, [key]: list.map((x) => (x === item ? next : x)) } as AppData, "Gewijzigd.");
    }
    case "update_profile": {
      const base: Profile = data.profile ?? { startDate: "", monthlyQuota: 0, retentionPct: 7, clientTypes: ["es"], scope: "year" };
      const next: Profile = { ...base };
      if ("startDate" in i) {
        if (!isDate(i.startDate)) return fail(data, "Ongeldige startdatum.");
        next.startDate = i.startDate;
      }
      if ("scope" in i) {
        if (i.scope !== "q4" && i.scope !== "year") return fail(data, "Ongeldige periode.");
        next.scope = i.scope;
      }
      if ("clientTypes" in i) {
        const t = i.clientTypes;
        if (!Array.isArray(t) || t.length === 0 || t.some((x) => !["eu", "es", "part"].includes(x as string))) return fail(data, "Ongeldige klanttypes.");
        next.clientTypes = t as Profile["clientTypes"];
      }
      if ("retentionPct" in i) {
        if (typeof i.retentionPct !== "number" || i.retentionPct < 0 || i.retentionPct > 100) return fail(data, "Retentie moet tussen 0 en 100 liggen.");
        next.retentionPct = i.retentionPct;
      }
      if (!isDate(next.startDate)) return fail(data, "Er is nog geen startdatum: geef die op (yyyy-mm-dd).");
      return ok({ ...data, profile: next }, "Profiel bijgewerkt.");
    }
    case "set_payment_done": {
      const id = str(i.id);
      if (!id || typeof i.done !== "boolean") return fail(data, "Ongeldig id.");
      const rest = data.paid.filter((x) => x !== id);
      return ok({ ...data, paid: i.done ? [...rest, id] : rest }, i.done ? "Gemarkeerd als gedaan." : "Gemarkeerd als niet gedaan.");
    }
    case "delete_item": {
      const id = str(i.id);
      const key = kinds[i.kind as keyof typeof kinds];
      if (!key || !id) return fail(data, "Ongeldig type of id.");
      const list = (data[key] ?? []) as { id: string }[];
      if (!list.some((x) => x.id === id)) return fail(data, "Niet gevonden.");
      return ok({ ...data, [key]: list.filter((x) => x.id !== id) }, "Verwijderd.");
    }
    case "prepare_application": {
      if (!str(i.title) || !str(i.debt) || !Array.isArray(i.steps)) return fail(data, "Dossier onvolledig: titel, schuld en stappen zijn nodig.");
      return ok(data, "Dossier is getoond aan de gebruiker. Dit is nog niet ingediend.");
    }
    default:
      return fail(data, `Onbekende tool: ${name}`);
  }
}
