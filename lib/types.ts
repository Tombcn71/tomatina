export interface Profile {
  startDate: string; // yyyy-mm-dd
  monthlyQuota: number; // cuota autónomos per maand
  retentionPct: number; // 7 of 15 — IRPF die Spaanse bedrijven inhouden
  clientTypes: ClientType[];
  /** q4 = alleen 4e kwartaal 2026 (standaard voor bestaande profielen); year = het hele jaar */
  scope?: "q4" | "year";
}

export type ClientType = "eu" | "es" | "part";


export interface Invoice {
  id: string;
  date: string;
  client: string;
  base: number; // excl. IVA
  ivaPct: number; // 21, 10, 4, 0
  retentionPct: number;
  /** Pad van het bewaarde bestand in Blob (privé) */
  file?: string;
}

export interface Expense {
  id: string;
  date: string;
  description: string;
  category: string;
  amount: number; // excl. IVA
  ivaAmount: number;
  /** Pad van het bewaarde bestand in Blob (privé) */
  file?: string;
}

export interface Debt {
  id: string;
  creditor: string; // instantie / schuldeiser
  total: number; // resterend schuldbedrag
  hasPlan: boolean; // betalingsregeling?
  monthly: number; // bedrag per maand
  day: number; // betaaldag van de maand (1-31)
}

/** Vaste maandelijkse kosten van het huis (huur, stroom, internet, ...). */
export interface HomeCost {
  id: string;
  name: string;
  monthly: number; // bedrag per maand
  day: number; // dag van de maand waarop het wordt afgeschreven (1-31)
}

/** Een vakantie waarvoor gespaard wordt. */
export interface Trip {
  id: string;
  destination: string;
  date: string; // yyyy-mm-dd, vertrekdatum
  budget: number; // totaal te besteden bedrag
  saved: number; // al apart gezet
}

export interface Client {
  id: string;
  name: string; // opdrachtgever
}

export interface Income {
  id: string;
  clientId: string;
  month: string; // yyyy-mm
  amount: number;
  received: boolean;
}

export interface AppData {
  profile: Profile | null;
  clients: Client[];
  incomes: Income[];
  debts: Debt[];
  homeCosts: HomeCost[];
  trips: Trip[];
  invoices: Invoice[];
  expenses: Expense[];
  paid: string[]; // ids van betalingen die al voldaan zijn
}

export interface Person {
  id: string;
  name: string;
  data: AppData;
}
