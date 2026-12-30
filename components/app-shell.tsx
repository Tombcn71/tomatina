"use client";

import { useEffect, useMemo, useState } from "react";
import { Welcome } from "@/components/welcome";
import { AssistantChat } from "@/components/assistant-chat";
import { IncomesTab } from "@/components/incomes-tab";
import { DebtsTab } from "@/components/debts-tab";
import { DeadlineCalendar } from "@/components/deadline-calendar";
import { ExpensesTab } from "@/components/expenses-tab";
import { HomeTab } from "@/components/home-tab";
import { IntakeForm } from "@/components/intake-form";
import { YearSettlement } from "@/components/year-settlement";
import { TripsTab } from "@/components/trips-tab";
import { InvoiceUpload } from "@/components/invoice-upload";
import { InvoicesTab } from "@/components/invoices-tab";
import {
  FormsChecklist,
  NowSummary,
  PaymentTimeline,
} from "@/components/overview";
import { uid, useAppData } from "@/lib/storage";
import type { Expense, Invoice } from "@/lib/types";
import { calculate } from "@/lib/tax";
import { useLang } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type Section = "autonomo" | "ingresos" | "deudas" | "hogar" | "vacaciones";
type SubTab = "overzicht" | "facturen" | "kosten" | "kalender" | "intake";

/** Alleen om de schermen te tonen zolang iemand het intakeformulier nog niet heeft opgeslagen. */
const PLACEHOLDER_PROFILE = {
  startDate: "",
  monthlyQuota: 0,
  retentionPct: 7,
  clientTypes: ["es" as const],
  scope: "year" as const,
};

const PEOPLE_TABS = [
  { name: "Martina", emoji: "🌻" },
  { name: "Tom", emoji: "🚀" },
];

const SECTION_COLOR: Record<Section, string> = {
  autonomo: "border-t-violet-600",
  ingresos: "border-t-cyan-600",
  deudas: "border-t-rose-600",
  hogar: "border-t-green-600",
  vacaciones: "border-t-amber-500",
};

export function AppShell() {
  const {
    data,
    setData,
    loaded,
    status,
    saveError,
    refresh,
    flush,
    reload,
    logout: dbLogout,
    people,
    active,
    switchTo,
    addPerson,
    renamePerson,
  } = useAppData();
  const { t } = useLang();
  // Oude standaardnaam "Ik" of leeg: toon de naam in de gekozen taal
  const label = (n: string) => (!n || n === "Ik" ? t.defaultName : n);
  const [section, setSection] = useState<Section>("autonomo");
  const [tab, setTab] = useState<SubTab>("overzicht");
  const today = useMemo(() => {
    const t = new Date();
    t.setHours(0, 0, 0, 0);
    return t;
  }, []);
  const summary = useMemo(() => calculate(data, today), [data, today]);
  const noProfile = loaded && !!active && !active.data.profile;
  const activeKey = active?.id;
  useEffect(() => {
    if (noProfile) {
      setSection("autonomo");
      setTab("intake");
    }
  }, [noProfile, activeKey]);

  if (status === "login" || status === "misconfigured")
    return <Welcome onUnlocked={refresh} />;
  if (!loaded || !active) return null;

  const selectPerson = (name: string) => {
    const found = people.find(
      (p) => p.name.toLowerCase() === name.toLowerCase(),
    );
    if (found) switchTo(found.id);
    else addPerson(name);
    setSection("autonomo");
    setTab("overzicht");
  };

  const saveIntake = (
    profile: NonNullable<typeof data.profile>,
    name: string,
  ) => {
    setData({ ...data, profile });
    if (name !== label(active.name)) renamePerson(name);
  };

  const logout = () => {
    void dbLogout();
  };

  const switcher = (
    <div className="flex flex-wrap items-center gap-3">
      <div
        role="tablist"
        aria-label="Persona"
        className="flex w-full rounded-full bg-muted p-1.5 ring-1 ring-border sm:w-fit"
      >
        {PEOPLE_TABS.map((p) => {
          const on = label(active.name).toLowerCase() === p.name.toLowerCase();
          return (
            <button
              key={p.name}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => selectPerson(p.name)}
              className={cn(
                "flex flex-1 items-center justify-center gap-2 rounded-full px-6 py-3 text-lg font-semibold transition-colors sm:flex-none sm:px-10",
                on
                  ? "bg-primary text-primary-foreground shadow"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <span aria-hidden>{p.emoji}</span>
              {p.name}
            </button>
          );
        })}
      </div>
      <button
        type="button"
        onClick={logout}
        className="rounded-full px-4 py-3 text-base font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        {t.logout}
      </button>
    </div>
  );

  /** Nieuwe facturen/kosten opslaan; uitgegeven facturen komen ook in het jaaroverzicht van Ingresos. */
  const addUploaded = (inv: Invoice[], exp: Expense[]) => {
    const clients = [...data.clients];
    const incomes = [...data.incomes];
    const touched = new Set<string>();
    for (const i of inv) {
      let c = clients.find(
        (x) => x.name.toLowerCase() === i.client.toLowerCase(),
      );
      if (!c) {
        c = { id: uid(), name: i.client };
        clients.push(c);
      }
      const month = i.date.slice(0, 7);
      const cobro =
        Math.round(
          (i.base * (1 + i.ivaPct / 100) - (i.base * i.retentionPct) / 100) *
            100,
        ) / 100;
      const cell = incomes.find(
        (x) => x.clientId === c.id && x.month === month,
      );
      if (!cell) {
        incomes.push({
          id: uid(),
          clientId: c.id,
          month,
          amount: cobro,
          received: false,
        });
        touched.add(`${c.id}|${month}`);
      } else if (touched.has(`${c.id}|${month}`)) {
        cell.amount = Math.round((cell.amount + cobro) * 100) / 100;
      }
    }
    setData({
      ...data,
      invoices: [...data.invoices, ...inv],
      expenses: [...data.expenses, ...exp],
      clients,
      incomes,
    });
  };

  const togglePaid = (id: string) =>
    setData({
      ...data,
      paid: data.paid.includes(id)
        ? data.paid.filter((x) => x !== id)
        : [...data.paid, id],
    });

  const sections: { id: Section; label: string }[] = [
    { id: "autonomo", label: t.sectionAutonomo },
    { id: "ingresos", label: t.sectionIncome },
    { id: "deudas", label: t.sectionDebts },
    { id: "hogar", label: t.tabHome },
    { id: "vacaciones", label: t.tabTrips },
  ];
  const subtabs: { id: SubTab; label: string }[] = [
    { id: "overzicht", label: t.tabOverview },
    { id: "facturen", label: t.tabInvoices },
    { id: "kosten", label: t.tabCosts },
    { id: "kalender", label: t.tabCalendar },
    { id: "intake", label: t.tabIntake },
  ];

  return (
    <div className="space-y-6">
      {switcher}
      {saveError && (
        <p className="rounded-xl bg-rose-100 px-4 py-3 text-base font-medium text-rose-900">
          {t.saveFailed}
        </p>
      )}
      {!data.profile && (
        <p className="text-lg text-muted-foreground">{t.welcome}</p>
      )}

      <div>
        {/* Map-tabbladen */}
        <div
          role="tablist"
          className="flex items-end gap-1 overflow-x-auto px-1"
        >
          {sections.map((sec) => {
            const on = section === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setSection(sec.id)}
                className={cn(
                  "relative -mb-0.5 shrink-0 rounded-t-2xl border-2 px-4 pb-3 text-base font-semibold whitespace-nowrap transition-colors sm:px-6 sm:text-xl",
                  on
                    ? cn(
                        "z-10 border-border border-b-card bg-card pt-4 text-foreground border-t-[6px]",
                        SECTION_COLOR[sec.id],
                      )
                    : "border-transparent border-b-border bg-muted pt-3.5 text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                )}
              >
                {sec.label}
              </button>
            );
          })}
        </div>

        {/* Het blad van de map */}
        <div className="rounded-2xl rounded-tl-none border-2 border-border bg-card p-4 sm:p-6">
          {section === "autonomo" && (
            <div className="space-y-6">
              <div
                role="tablist"
                className="-mx-1 flex gap-6 overflow-x-auto border-b-2 border-border px-1"
              >
                {subtabs.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    role="tab"
                    aria-selected={tab === st.id}
                    onClick={() => setTab(st.id)}
                    className={cn(
                      "-mb-0.5 shrink-0 border-b-4 pb-3 text-lg font-semibold transition-colors",
                      tab === st.id
                        ? "border-violet-600 text-foreground"
                        : "border-transparent text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              {tab === "overzicht" && (
                <div className="space-y-6">
                  <NowSummary
                    summary={summary}
                    paid={data.paid}
                    today={today}
                  />
                  <YearSettlement summary={summary} paid={data.paid} />
                  <PaymentTimeline
                    summary={summary}
                    paid={data.paid}
                    today={today}
                    onTogglePaid={togglePaid}
                  />
                  <FormsChecklist
                    summary={summary}
                    filed={data.paid}
                    onToggle={togglePaid}
                  />
                </div>
              )}
              {tab === "facturen" && (
                <div className="space-y-6">
                  <InvoiceUpload
                    key={active.id}
                    invoices={data.invoices}
                    expenses={data.expenses}
                    onAdd={addUploaded}
                  />
                  <InvoicesTab
                    key={active.id}
                    invoices={data.invoices}
                    profile={data.profile ?? PLACEHOLDER_PROFILE}
                    onChange={(invoices) => setData({ ...data, invoices })}
                  />
                </div>
              )}
              {tab === "kosten" && (
                <ExpensesTab
                  expenses={data.expenses}
                  onChange={(expenses) => setData({ ...data, expenses })}
                />
              )}
              {tab === "kalender" && (
                <DeadlineCalendar
                  year={today.getFullYear() + (today.getMonth() === 11 ? 1 : 0)}
                />
              )}
              {tab === "intake" && (
                <IntakeForm
                  key={active.id}
                  initial={data.profile}
                  name={label(active.name)}
                  onSave={saveIntake}
                />
              )}
            </div>
          )}

          {section === "ingresos" && (
            <IncomesTab
              clients={data.clients}
              incomes={data.incomes}
              people={people}
              activeId={active.id}
              onChange={(clients, incomes) =>
                setData({ ...data, clients, incomes })
              }
            />
          )}
          {section === "deudas" && (
            <DebtsTab
              debts={data.debts}
              onChange={(debts) => setData({ ...data, debts })}
            />
          )}
          {section === "hogar" && (
            <HomeTab
              costs={data.homeCosts}
              onChange={(homeCosts) => setData({ ...data, homeCosts })}
            />
          )}
          {section === "vacaciones" && (
            <TripsTab
              trips={data.trips}
              onChange={(trips) => setData({ ...data, trips })}
            />
          )}
        </div>
      </div>
      <AssistantChat
        key={active.id}
        personId={active.id}
        flush={flush}
        reload={reload}
      />
    </div>
  );
}
