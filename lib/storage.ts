"use client";

import { useEffect, useState } from "react";
import type { AppData, Person, Profile } from "./types";

const KEY = "autonomo-data-v2";
const OLD_KEY = "autonomo-data-v1";
const EMPTY: AppData = { profile: null, clients: [], incomes: [], debts: [], invoices: [], expenses: [], paid: [] };

export const uid = () => Math.random().toString(36).slice(2, 10);

interface Store {
  people: Person[];
  activeId: string;
}

/** Eerste versie bewaarde inkomsten met datum + klantnaam; omzetten naar opdrachtgever + maand. */
function migrateIncomes(d: AppData): AppData {
  type Old = { id: string; date?: string; client?: string; clientId?: string; month?: string; amount: number; received: boolean };
  const clients = [...(d.clients ?? [])];
  const incomes = ((d.incomes ?? []) as unknown as Old[]).map((i) => {
    if (i.clientId && i.month) return i as unknown as AppData["incomes"][number];
    const name = (i.client ?? "").trim() || "—";
    let c = clients.find((x) => x.name.toLowerCase() === name.toLowerCase());
    if (!c) {
      c = { id: uid(), name };
      clients.push(c);
    }
    return { id: i.id, clientId: c.id, month: (i.date ?? "").slice(0, 7), amount: i.amount, received: i.received };
  });
  return { ...d, clients, incomes };
}

/** Oude profielen (euClients-boolean) omzetten naar clientTypes. */
function migrateProfile(p: (Profile & { euClients?: boolean }) | null): Profile | null {
  if (!p || p.clientTypes) return p;
  const clientTypes: Profile["clientTypes"] = p.euClients !== false ? ["eu"] : p.retentionPct ? ["es"] : ["part"];
  return { startDate: p.startDate, monthlyQuota: p.monthlyQuota, retentionPct: p.retentionPct || 7, clientTypes };
}

function load(): Store {
  const first = { id: uid(), name: "", data: EMPTY };
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as Store;
      s.people = s.people.map((p) => ({ ...p, data: migrateIncomes({ ...EMPTY, ...p.data, profile: migrateProfile(p.data.profile) }) }));
      if (s.people.length) return s;
    }
    const old = localStorage.getItem(OLD_KEY);
    if (old) {
      const d = { ...EMPTY, ...JSON.parse(old) };
      d.profile = migrateProfile(d.profile);
      first.data = d;
    }
  } catch {}
  return { people: [first], activeId: first.id };
}

export function useAppData() {
  const [store, setStore] = useState<Store | null>(null);

  useEffect(() => setStore(load()), []);

  useEffect(() => {
    if (!store) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(store));
    } catch {}
  }, [store]);

  const active = store?.people.find((p) => p.id === store.activeId) ?? store?.people[0];

  return {
    loaded: store !== null,
    people: store?.people ?? [],
    active,
    data: active?.data ?? EMPTY,
    setData: (data: AppData) =>
      setStore((s) => s && { ...s, people: s.people.map((p) => (p.id === active?.id ? { ...p, data } : p)) }),
    switchTo: (id: string) => setStore((s) => s && { ...s, activeId: id }),
    addPerson: (name: string) => {
      const p = { id: uid(), name, data: EMPTY };
      setStore((s) => s && { people: [...s.people, p], activeId: p.id });
    },
    renamePerson: (name: string) =>
      setStore((s) => s && { ...s, people: s.people.map((p) => (p.id === active?.id ? { ...p, name } : p)) }),
  };
}
