import type { Lang } from "./i18n";

type T = Record<Lang, string>;

export interface Category {
  id: string;
  label: T;
  /** Deel van het bedrag (en de IVA) dat aftrekbaar is */
  pct: number;
  hint: T;
}

export const CATEGORIES: Category[] = [
  {
    id: "quota",
    label: { nl: "Cuota autónomos (Seguridad Social)", es: "Cuota de autónomos (Seguridad Social)" },
    pct: 1,
    hint: {
      nl: "Het bedrag dat de Seguridad Social heeft afgeschreven. Geen IVA, laat die leeg.",
      es: "El importe que ha cobrado la Seguridad Social. Sin IVA, déjalo vacío.",
    },
  },
  {
    id: "gestor",
    label: { nl: "Gestor / boekhouder", es: "Gestor / asesor" },
    pct: 1,
    hint: { nl: "Volledig aftrekbaar.", es: "Deducible al 100%." },
  },
  {
    id: "software",
    label: { nl: "Software & abonnementen", es: "Software y suscripciones" },
    pct: 1,
    hint: { nl: "Tools die je voor je werk gebruikt.", es: "Herramientas que usas para trabajar." },
  },
  {
    id: "hardware",
    label: { nl: "Laptop, telefoon, apparatuur", es: "Portátil, móvil, equipos" },
    pct: 1,
    hint: {
      nl: "Boven ±€300 eigenlijk afschrijven; nu vereenvoudigd.",
      es: "Por encima de ±300 € se amortiza; aquí simplificado.",
    },
  },
  {
    id: "telefoon",
    label: { nl: "Telefoon & internet", es: "Teléfono e internet" },
    pct: 0.5,
    hint: { nl: "Gemengd gebruik: we rekenen 50%.", es: "Uso mixto: contamos el 50%." },
  },
  {
    id: "thuis",
    label: {
      nl: "Thuiskantoor (licht, gas, water, internet thuis)",
      es: "Oficina en casa (luz, gas, agua, internet)",
    },
    pct: 0.3,
    hint: {
      nl: "30% van het deel van je woning dat kantoor is. Vul het bedrag × jouw m²-aandeel in.",
      es: "30% de la parte de la vivienda afecta a la actividad. Introduce el importe × tu % de m².",
    },
  },
  {
    id: "huur",
    label: { nl: "Huur bedrijfsruimte / coworking", es: "Alquiler de local / coworking" },
    pct: 1,
    hint: { nl: "Volledig aftrekbaar.", es: "Deducible al 100%." },
  },
  {
    id: "verzekering",
    label: { nl: "Verzekeringen (zakelijk, ziektekosten)", es: "Seguros (negocio, salud)" },
    pct: 1,
    hint: { nl: "Ziektekosten max. €500 p.p. per jaar.", es: "Seguro de salud: máx. 500 € por persona y año." },
  },
  {
    id: "bank",
    label: { nl: "Bankkosten", es: "Comisiones bancarias" },
    pct: 1,
    hint: {
      nl: "Zakelijke rekening, transactiekosten. Meestal zonder IVA.",
      es: "Cuenta profesional, comisiones. Normalmente sin IVA.",
    },
  },
  {
    id: "opleiding",
    label: { nl: "Opleiding & boeken", es: "Formación y libros" },
    pct: 1,
    hint: { nl: "Moet met je werk te maken hebben.", es: "Debe estar relacionado con tu actividad." },
  },
  {
    id: "reis",
    label: { nl: "Reis- en verblijfkosten", es: "Viajes y alojamiento" },
    pct: 1,
    hint: { nl: "Zakelijke reizen; betaal elektronisch.", es: "Viajes de trabajo; paga con tarjeta." },
  },
  {
    id: "eten",
    label: { nl: "Maaltijden onderweg", es: "Dietas (comidas)" },
    pct: 1,
    hint: {
      nl: "Max. €26,67/dag in Spanje, elektronisch betaald.",
      es: "Máx. 26,67 €/día en España, pagado con tarjeta.",
    },
  },
  {
    id: "marketing",
    label: { nl: "Marketing & website", es: "Marketing y web" },
    pct: 1,
    hint: { nl: "Volledig aftrekbaar.", es: "Deducible al 100%." },
  },
  {
    id: "overig",
    label: { nl: "Overig zakelijk", es: "Otros gastos de la actividad" },
    pct: 1,
    hint: {
      nl: "Alleen als het echt voor je werk is en je een factuur hebt.",
      es: "Solo si es realmente para tu actividad y tienes factura.",
    },
  },
];

export const categoryById = (id: string) => CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[CATEGORIES.length - 1];
