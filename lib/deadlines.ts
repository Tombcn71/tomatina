import type { Lang } from "./i18n";

export type Kind = "aangifte" | "betaling" | "beide";

export interface Deadline {
  id: string;
  start: Date;
  end: Date;
  title: string;
  models: string[];
  description: string;
  kind: Kind;
  /** Alleen relevant als dit op jou van toepassing is */
  optional?: boolean;
}

/** Valt de laatste dag in het weekend, dan schuift die door naar maandag. */
export function workday(d: Date): Date {
  const r = new Date(d);
  while (r.getDay() === 0 || r.getDay() === 6) r.setDate(r.getDate() + 1);
  return r;
}

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day);

function lastWorkdayOfMonth(y: number, m: number): Date {
  const r = new Date(y, m, 0);
  while (r.getDay() === 0 || r.getDay() === 6) r.setDate(r.getDate() - 1);
  return r;
}

const TEXT = {
  nl: {
    quarterly: (q: string, y: number) => `Kwartaalaangifte ${q} ${y}`,
    q4Desc:
      "IVA (303) en voorlopige IRPF (130) over oktober–december. Te betalen bedrag wordt direct geïnd. Domiciliëren kan tot ±25 januari.",
    qDesc: (months: string) =>
      `IVA (303) en voorlopige IRPF (130) over ${months}. Bij domiciliëring uiterlijk de 15e indienen.`,
    months: ["januari–maart", "april–juni", "juli–september"],
    t390: (y: number) => `Jaaroverzicht IVA ${y}`,
    d390: "Samenvatting van alle IVA-aangiftes van vorig jaar. Alleen informatief, geen betaling.",
    t190: (y: number) => `Jaaroverzicht inhoudingen ${y}`,
    d190: "Alleen als je personeel/freelancers betaalt met retentie (190) of een bedrijfsruimte huurt (180).",
    t347: (y: number) => `Derdenopgave ${y}`,
    d347: "Alleen als je met één klant of leverancier meer dan €3.005,06 (incl. IVA) omzet had die niet al via 349/retenties gemeld is.",
    tRenta: (y: number) => `Jaaraangifte inkomstenbelasting (Renta) ${y}`,
    dRenta:
      "De Renta over vorig jaar. Te betalen? Je mag splitsen: 60% nu, 40% in november. Domiciliëren kan tot ±25 juni.",
    tRenta2: (y: number) => `Tweede termijn Renta ${y} (40%)`,
    dRenta2: "Alleen als je in juni voor gesplitste betaling hebt gekozen. Wordt automatisch afgeschreven.",
    tReta: (m: string) => `Cuota autónomos ${m}`,
    dReta: "Maandelijkse sociale-zekerheidspremie, automatisch afgeschreven op de laatste werkdag.",
    locale: "nl-NL",
  },
  es: {
    quarterly: (q: string, y: number) => `Declaración trimestral ${q} ${y}`,
    q4Desc:
      "IVA (303) y pago fraccionado IRPF (130) de octubre–diciembre. El importe se cobra al presentar. Domiciliación hasta ±25 de enero.",
    qDesc: (months: string) =>
      `IVA (303) y pago fraccionado IRPF (130) de ${months}. Si domicilias, presenta antes del día 15.`,
    months: ["enero–marzo", "abril–junio", "julio–septiembre"],
    t390: (y: number) => `Resumen anual IVA ${y}`,
    d390: "Resumen de todas las declaraciones de IVA del año anterior. Solo informativo, sin pago.",
    t190: (y: number) => `Resumen anual de retenciones ${y}`,
    d190: "Solo si pagas a trabajadores/profesionales con retención (190) o alquilas un local (180).",
    t347: (y: number) => `Operaciones con terceros ${y}`,
    d347: "Solo si con un cliente o proveedor superaste 3.005,06 € (IVA incl.) no declarados ya en el 349 o en retenciones.",
    tRenta: (y: number) => `Declaración de la Renta ${y}`,
    dRenta:
      "La Renta del año anterior. ¿Sale a pagar? Puedes fraccionar: 60% ahora, 40% en noviembre. Domiciliación hasta ±25 de junio.",
    tRenta2: (y: number) => `Segundo plazo Renta ${y} (40%)`,
    dRenta2: "Solo si en junio elegiste fraccionar el pago. Se cobra automáticamente.",
    tReta: (m: string) => `Cuota de autónomos ${m}`,
    dReta: "Cuota mensual de la Seguridad Social, cobrada el último día hábil del mes.",
    locale: "es-ES",
  },
};

export function getDeadlines(year: number, lang: Lang = "nl"): Deadline[] {
  const T = TEXT[lang];
  const list: Deadline[] = [];
  const prev = year - 1;

  list.push({
    id: `q4-${prev}`,
    start: d(year, 1, 1),
    end: workday(d(year, 1, 30)),
    title: T.quarterly("4T", prev),
    models: ["303", "130"],
    description: T.q4Desc,
    kind: "beide",
  });
  list.push({
    id: `390-${prev}`,
    start: d(year, 1, 1),
    end: workday(d(year, 1, 30)),
    title: T.t390(prev),
    models: ["390"],
    description: T.d390,
    kind: "aangifte",
  });
  list.push({
    id: `190-${prev}`,
    start: d(year, 1, 1),
    end: workday(d(year, 1, 31)),
    title: T.t190(prev),
    models: ["190", "180"],
    description: T.d190,
    kind: "aangifte",
    optional: true,
  });
  list.push({
    id: `347-${prev}`,
    start: d(year, 2, 1),
    end: workday(d(year, 2, 28)),
    title: T.t347(prev),
    models: ["347"],
    description: T.d347,
    kind: "aangifte",
    optional: true,
  });

  [
    { q: "1T", m: 4 },
    { q: "2T", m: 7 },
    { q: "3T", m: 10 },
  ].forEach(({ q, m }, i) => {
    list.push({
      id: `${q}-${year}`,
      start: d(year, m, 1),
      end: workday(d(year, m, 20)),
      title: T.quarterly(q, year),
      models: ["303", "130"],
      description: T.qDesc(T.months[i]),
      kind: "beide",
    });
  });

  list.push({
    id: `renta-${prev}`,
    start: d(year, 4, 8),
    end: workday(d(year, 6, 30)),
    title: T.tRenta(prev),
    models: ["100"],
    description: T.dRenta,
    kind: "beide",
  });
  list.push({
    id: `renta2-${prev}`,
    start: d(year, 11, 1),
    end: workday(d(year, 11, 5)),
    title: T.tRenta2(prev),
    models: ["100"],
    description: T.dRenta2,
    kind: "betaling",
    optional: true,
  });

  const monthFmt = new Intl.DateTimeFormat(T.locale, { month: "long" });
  for (let m = 1; m <= 12; m++) {
    const end = lastWorkdayOfMonth(year, m);
    list.push({
      id: `reta-${year}-${m}`,
      start: end,
      end,
      title: T.tReta(monthFmt.format(end)),
      models: ["RETA"],
      description: T.dReta,
      kind: "betaling",
    });
  }

  return list.sort((a, b) => a.end.getTime() - b.end.getTime());
}

export const MODELS: Record<Lang, Record<string, string>> = {
  nl: {
    "303": "IVA (btw) per kwartaal",
    "130": "Voorschot IRPF (inkomstenbelasting) per kwartaal",
    "390": "Jaaroverzicht IVA",
    "100": "Renta – jaaraangifte inkomstenbelasting",
    "111": "Ingehouden IRPF van personeel/freelancers (kwartaal, zelfde data als 303)",
    "115": "Ingehouden IRPF op huur bedrijfsruimte (kwartaal, zelfde data als 303)",
    "349": "Intracommunautaire leveringen/diensten (kwartaal, zelfde data als 303)",
    "347": "Jaaropgave derden > €3.005,06",
    RETA: "Maandelijkse cuota autónomos",
  },
  es: {
    "303": "IVA trimestral",
    "130": "Pago fraccionado IRPF trimestral",
    "390": "Resumen anual de IVA",
    "100": "Renta – declaración anual del IRPF",
    "111": "Retenciones a trabajadores/profesionales (trimestral, mismas fechas que el 303)",
    "115": "Retenciones por alquiler de local (trimestral, mismas fechas que el 303)",
    "349": "Operaciones intracomunitarias (trimestral, mismas fechas que el 303)",
    "347": "Operaciones con terceros > 3.005,06 €",
    RETA: "Cuota mensual de autónomos",
  },
};
