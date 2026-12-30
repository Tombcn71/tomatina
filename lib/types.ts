export interface Profile {
  startDate: string; // yyyy-mm-dd
  monthlyQuota: number; // cuota autónomos per maand
  retentionPct: number; // 7 of 15 — IRPF die Spaanse bedrijven inhouden
  clientTypes: ClientType[];
}

export type ClientType = "eu" | "es" | "part";


export interface Invoice {
  id: string;
  date: string;
  client: string;
  base: number; // excl. IVA
  ivaPct: number; // 21, 10, 4, 0
  retentionPct: number;
}

export interface Expense {
  id: string;
  date: string;
  description: string;
  category: string;
  amount: number; // excl. IVA
  ivaAmount: number;
}

export interface Debt {
  id: string;
  creditor: string; // instantie / schuldeiser
  total: number; // resterend schuldbedrag
  hasPlan: boolean; // betalingsregeling?
  monthly: number; // bedrag per maand
  day: number; // betaaldag van de maand (1-31)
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
  invoices: Invoice[];
  expenses: Expense[];
  paid: string[]; // ids van betalingen die al voldaan zijn
}

export interface Person {
  id: string;
  name: string;
  data: AppData;
}
