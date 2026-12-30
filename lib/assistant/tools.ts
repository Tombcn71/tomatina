import type { AppData } from "@/lib/types";
import { CATEGORIES } from "@/lib/categories";
import { uid } from "@/lib/storage";

/**
 * Tools van de assistent. `applyTool` is een pure functie op AppData:
 * nu draait hij in de browser (localStorage), later kan dezelfde code op de server tegen Postgres.
 */

const round = (n: number) => Math.round(n * 100) / 100;
const isDate = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
const isMonth = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}$/.test(s);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const str = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 120) : "");

export const TOOLS = [
  {
    name: "add_invoice",
    description:
      "Voeg een uitgegeven factura (factuur) toe. 'base' is het bedrag zonder IVA. Verlegde IVA (EU-klant) = ivaPct 0 en retentionPct 0. Spaanse empresa = ivaPct 21, retentionPct 7.",
    input_schema: {
      type: "object",
      properties: {
        date: { type: "string", description: "yyyy-mm-dd" },
        client: { type: "string" },
        base: { type: "number" },
        ivaPct: { type: "number", enum: [0, 4, 10, 21] },
        retentionPct: { type: "number", enum: [0, 7, 15] },
      },
      required: ["date", "client", "base", "ivaPct", "retentionPct"],
      additionalProperties: false,
    },
  },
  {
    name: "add_expense",
    description:
      "Voeg een kost (gasto) toe. Cuota autónomos gebruikt category 'quota' en ivaAmount 0. 'amount' is zonder IVA.",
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
    description:
      "Zet het bedrag dat een opdrachtgever in een maand betaalt (en of het al ontvangen is). Maakt de opdrachtgever aan als die nog niet bestaat.",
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
    name: "set_payment_done",
    description:
      "Markeer een belastingbetaling of -aangifte uit de lijst 'payments' (veld id) als gedaan of weer als niet gedaan.",
    input_schema: {
      type: "object",
      properties: { id: { type: "string" }, done: { type: "boolean" } },
      required: ["id", "done"],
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
        title: { type: "string", description: "Korte titel, bv. 'Aplazamiento modelo 130 4T 2026'" },
        debt: { type: "string", description: "Welke schuld: modelo/concepto + periodo" },
        amount: { type: "number" },
        installments: { type: "integer", minimum: 1, maximum: 120, description: "Voorgesteld aantal termijnen" },
        firstPaymentDate: { type: "string", description: "yyyy-mm-dd" },
        reason: { type: "string", description: "Motivering, kort en feitelijk, in het Spaans, klaar om te plakken" },
        documents: { type: "array", items: { type: "string" }, description: "Bijlagen/gegevens die de gebruiker klaar moet hebben" },
        steps: { type: "array", items: { type: "string" }, description: "Stappen in de sede, in volgorde" },
        sedeUrl: { type: "string", description: "Officiële https-link (gob.es of seg-social.es) naar de procedure" },
      },
      required: ["authority", "title", "debt", "amount", "reason", "documents", "steps"],
      additionalProperties: false,
    },
  },
  {
    name: "delete_item",
    description: "Verwijder een item dat de gebruiker fout heeft ingevoerd, via het id uit de gegevens.",
    input_schema: {
      type: "object",
      properties: {
        kind: { type: "string", enum: ["invoice", "expense", "debt", "income"] },
        id: { type: "string" },
      },
      required: ["kind", "id"],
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

export function applyTool(data: AppData, name: string, raw: unknown): ToolResult {
  const i = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;

  switch (name) {
    case "add_invoice": {
      const base = num(i.base);
      const iva = num(i.ivaPct);
      const ret = num(i.retentionPct);
      const client = str(i.client);
      if (!isDate(i.date) || base === null || base <= 0 || iva === null || ret === null || !client)
        return fail(data, "Ongeldige factuur: controleer datum, klant en bedrag.");
      const invoice = { id: uid(), date: i.date, client, base: round(base), ivaPct: iva, retentionPct: ret };
      return { data: { ...data, invoices: [...data.invoices, invoice] }, ok: true, message: `Factuur toegevoegd (id ${invoice.id}).` };
    }
    case "add_expense": {
      const amount = num(i.amount);
      const iva = num(i.ivaAmount) ?? 0;
      const desc = str(i.description);
      const cat = CATEGORIES.find((c) => c.id === i.category);
      if (!isDate(i.date) || amount === null || amount <= 0 || !desc || !cat)
        return fail(data, "Ongeldige kost: controleer datum, omschrijving, categorie en bedrag.");
      const expense = { id: uid(), date: i.date, description: desc, category: cat.id, amount: round(amount), ivaAmount: round(iva) };
      return { data: { ...data, expenses: [...data.expenses, expense] }, ok: true, message: `Kost toegevoegd (id ${expense.id}).` };
    }
    case "set_income": {
      const amount = num(i.amount);
      const name_ = str(i.client);
      if (!isMonth(i.month) || amount === null || amount < 0 || !name_ || typeof i.received !== "boolean")
        return fail(data, "Ongeldige inkomsten: controleer opdrachtgever, maand en bedrag.");
      const clients = [...data.clients];
      let c = clients.find((x) => x.name.toLowerCase() === name_.toLowerCase());
      if (!c) {
        c = { id: uid(), name: name_ };
        clients.push(c);
      }
      const clientId = c.id;
      const existing = data.incomes.find((x) => x.clientId === clientId && x.month === i.month);
      const incomes = existing
        ? data.incomes.map((x) => (x === existing ? { ...x, amount: round(amount), received: i.received as boolean } : x))
        : [...data.incomes, { id: uid(), clientId, month: i.month, amount: round(amount), received: i.received as boolean }];
      return { data: { ...data, clients, incomes }, ok: true, message: `Inkomsten van ${c.name} voor ${i.month} gezet.` };
    }
    case "add_debt": {
      const total = num(i.total);
      const monthly = num(i.monthly) ?? 0;
      const day = num(i.day) ?? 1;
      const creditor = str(i.creditor);
      if (total === null || total <= 0 || !creditor || typeof i.hasPlan !== "boolean" || day < 1 || day > 31)
        return fail(data, "Ongeldige schuld: controleer schuldeiser en bedrag.");
      const debt = { id: uid(), creditor, total: round(total), hasPlan: i.hasPlan, monthly: i.hasPlan ? round(monthly) : 0, day: Math.round(day) };
      return { data: { ...data, debts: [...data.debts, debt] }, ok: true, message: `Schuld toegevoegd (id ${debt.id}).` };
    }
    case "set_payment_done": {
      const id = str(i.id);
      if (!id || typeof i.done !== "boolean") return fail(data, "Ongeldig id.");
      const rest = data.paid.filter((x) => x !== id);
      return { data: { ...data, paid: i.done ? [...rest, id] : rest }, ok: true, message: i.done ? "Gemarkeerd als gedaan." : "Gemarkeerd als niet gedaan." };
    }
    case "delete_item": {
      const id = str(i.id);
      const kinds = {
        invoice: "invoices",
        expense: "expenses",
        debt: "debts",
        income: "incomes",
      } as const;
      const key = kinds[i.kind as keyof typeof kinds];
      if (!key || !id) return fail(data, "Ongeldig type of id.");
      const list = data[key] as { id: string }[];
      if (!list.some((x) => x.id === id)) return fail(data, "Niet gevonden.");
      return { data: { ...data, [key]: list.filter((x) => x.id !== id) }, ok: true, message: "Verwijderd." };
    }
    case "prepare_application": {
      if (!str(i.title) || !str(i.debt) || !Array.isArray(i.steps))
        return fail(data, "Dossier onvolledig: titel, schuld en stappen zijn nodig.");
      return { data, ok: true, message: "Dossier is getoond aan de gebruiker. Dit is nog niet ingediend." };
    }
    default:
      return fail(data, `Onbekende tool: ${name}`);
  }
}
