"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AppData, Person, Profile } from "./types";

const KEY = "autonomo-data-v2";
const OLD_KEY = "autonomo-data-v1";
const EMPTY: AppData = { profile: null, clients: [], incomes: [], debts: [], homeCosts: [], trips: [], invoices: [], expenses: [], paid: [] };

import { uid } from "./id";
export { uid };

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

const ACTIVE = "autonomo-active";

const normalize = (d: Partial<AppData>): AppData =>
  migrateIncomes({ ...EMPTY, ...d, profile: migrateProfile((d.profile ?? null) as Profile | null) });

/** Gegevens die nog in de browser staan (van vóór de database): worden eenmalig overgezet. */
function load(): Store {
  const first = { id: uid(), name: "", data: EMPTY };
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as Store;
      s.people = s.people.map((p) => ({ ...p, data: normalize(p.data) }));
      if (s.people.length) return s;
    }
    const old = localStorage.getItem(OLD_KEY);
    if (old) first.data = normalize(JSON.parse(old));
  } catch {}
  return { people: [first], activeId: first.id };
}

export type Status = "loading" | "login" | "ready" | "misconfigured";

export function useAppData() {
  const [store, setStore] = useState<Store | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [remote, setRemote] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const saved = useRef<Record<string, string>>({});
  const storeRef = useRef<Store | null>(null);
  useEffect(() => {
    storeRef.current = store;
  }, [store]);

  const init = useCallback(async () => {
    setStatus("loading");
    const fallBackToLocal = () => {
      setRemote(false);
      setStore(load());
      setStatus("ready");
    };
    try {
      const res = await fetch("/api/people", { cache: "no-store" });
      if (res.status === 401) return setStatus("login");
      if (res.status === 503) {
        const j = (await res.json().catch(() => ({}))) as { error?: string };
        return j.error === "misconfigured" ? setStatus("misconfigured") : fallBackToLocal();
      }
      if (!res.ok) return fallBackToLocal();
      const rows = (await res.json()) as { id: string; name: string; data: Partial<AppData> }[];
      const people: Person[] = rows.length
        ? rows.map((r) => ({ id: r.id, name: r.name, data: normalize(r.data) }))
        : [
            { id: uid(), name: "Martina", data: EMPTY },
            { id: uid(), name: "Tom", data: EMPTY },
          ]; // schoon beginnen: de database is de waarheid
      saved.current = rows.length ? Object.fromEntries(people.map((p) => [p.id, JSON.stringify(p)])) : {};
      const wanted = (() => {
        try {
          return localStorage.getItem(ACTIVE);
        } catch {
          return null;
        }
      })();
      const activeId = people.find((p) => p.id === wanted)?.id ?? people[0].id;
      setRemote(true);
      setStore({ people, activeId });
      setStatus("ready");
    } catch {
      fallBackToLocal();
    }
  }, []);

  useEffect(() => {
    void init();
  }, [init]);

  const persist = useCallback(async () => {
    const s = storeRef.current;
    if (!s) return;
    for (const p of s.people) {
      const json = JSON.stringify(p);
      if (saved.current[p.id] === json) continue;
      try {
        const res = await fetch(`/api/people/${p.id}`, {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ name: p.name, data: p.data }),
        });
        if (res.status === 401) return setStatus("login");
        if (!res.ok) throw new Error();
        saved.current[p.id] = json;
        setSaveError(false);
      } catch {
        setSaveError(true);
      }
    }
  }, []);

  useEffect(() => {
    if (!store || status !== "ready") return;
    if (!remote) {
      try {
        localStorage.setItem(KEY, JSON.stringify(store));
      } catch {}
      return;
    }
    try {
      localStorage.setItem(ACTIVE, store.activeId);
    } catch {}
    const timer = setTimeout(() => void persist(), 700);
    return () => clearTimeout(timer);
  }, [store, status, remote, persist]);

  /** Alles wat nog niet is opgeslagen nu wegschrijven (de assistent leest daarna uit de database). */
  async function persistNow() {
    await persist();
  }

  /** Gegevens opnieuw uit de database halen, bijvoorbeeld nadat de assistent iets heeft gewijzigd. */
  const reload = useCallback(async () => {
    const res = await fetch("/api/people", { cache: "no-store" }).catch(() => null);
    if (!res || !res.ok) return;
    const rows = (await res.json()) as { id: string; name: string; data: Partial<AppData> }[];
    const people: Person[] = rows.map((r) => ({ id: r.id, name: r.name, data: normalize(r.data) }));
    saved.current = Object.fromEntries(people.map((p) => [p.id, JSON.stringify(p)]));
    setStore((s) => (s && people.length ? { people, activeId: people.some((p) => p.id === s.activeId) ? s.activeId : people[0].id } : s));
  }, []);

  const logout = useCallback(async () => {
    await fetch("/api/auth", { method: "DELETE" }).catch(() => {});
    saved.current = {};
    setStore(null);
    setStatus("login");
  }, []);

  const active = store?.people.find((p) => p.id === store.activeId) ?? store?.people[0];

  return {
    loaded: status === "ready" && store !== null,
    status,
    saveError,
    refresh: init,
    flush: persistNow,
    reload,
    logout,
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
