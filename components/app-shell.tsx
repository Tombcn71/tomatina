"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AssistantChat } from "@/components/assistant-chat";
import { IncomesTab }from "@/components/incomes-tab";
import { DebtsTab } from "@/components/debts-tab";
import { DeadlineCalendar } from "@/components/deadline-calendar";
import { Explainer } from "@/components/explainer";
import { ExpensesTab } from "@/components/expenses-tab";
import { IntakeForm } from "@/components/intake-form";
import { InvoicesTab } from "@/components/invoices-tab";
import { FormsChecklist, NowSummary, PaymentTimeline } from "@/components/overview";
import { useAppData } from "@/lib/storage";
import { calculate } from "@/lib/tax";
import { useLang } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type Section = "autonomo" | "ingresos" | "deudas" | "ayuda";
type SubTab = "overzicht" | "facturen" | "kosten" | "kalender" | "intake";

const SECTION_COLOR: Record<Section, string> = {
  autonomo: "border-t-violet-600",
  ingresos: "border-t-cyan-600",
  deudas: "border-t-rose-600",
  ayuda: "border-t-slate-500",
};

export function AppShell() {
  const { data, setData, loaded, people, active, switchTo, addPerson, renamePerson } = useAppData();
  const [newName, setNewName] = useState("");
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

  if (!loaded || !active) return null;

  const saveIntake = (profile: NonNullable<typeof data.profile>, name: string) => {
    setData({ ...data, profile });
    if (name !== label(active.name)) renamePerson(name);
  };

  const switcher = (
    <div className="flex flex-wrap items-center gap-2">
      {people.map((p) => (
        <Button
          key={p.id}
          variant={p.id === active.id ? "default" : "outline"}
          size="lg"
          className="h-11 rounded-full px-5 text-base"
          onClick={() => switchTo(p.id)}
        >
          {label(p.name)}
        </Button>
      ))}
      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!newName.trim()) return;
          addPerson(newName.trim());
          setNewName("");
          setSection("autonomo");
          setTab("overzicht");
        }}
      >
        <Input className="h-11 w-44 rounded-full px-4 text-base" placeholder={t.name} value={newName} onChange={(e) => setNewName(e.target.value)} />
        <Button type="submit" variant="ghost" size="lg" className="h-11 text-base">
          {t.addPerson}
        </Button>
      </form>
    </div>
  );

  if (!data.profile) {
    return (
      <div className="space-y-4">
        {switcher}
        <p className="text-lg text-muted-foreground">{t.welcome}</p>
        <IntakeForm key={active.id} initial={null} name={label(active.name)} onSave={saveIntake} />
      </div>
    );
  }

  const togglePaid = (id: string) =>
    setData({
      ...data,
      paid: data.paid.includes(id) ? data.paid.filter((x) => x !== id) : [...data.paid, id],
    });

  const sections: { id: Section; label: string }[] = [
    { id: "autonomo", label: t.sectionAutonomo },
    { id: "ingresos", label: t.sectionIncome },
    { id: "deudas", label: t.sectionDebts },
    { id: "ayuda", label: t.sectionHelp },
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

      <div>
        {/* Map-tabbladen */}
        <div role="tablist" className="grid grid-cols-4 items-end gap-1 px-1 sm:flex">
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
                  "relative -mb-0.5 truncate rounded-t-2xl border-2 px-2 pb-3 text-base font-semibold transition-colors sm:px-8 sm:text-xl",
                  on
                    ? cn("z-10 border-border border-b-card bg-card pt-4 text-foreground border-t-[6px]", SECTION_COLOR[sec.id])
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
              <div role="tablist" className="-mx-1 flex gap-6 overflow-x-auto border-b-2 border-border px-1">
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
                  <NowSummary summary={summary} paid={data.paid} today={today} />
                  <PaymentTimeline summary={summary} paid={data.paid} today={today} onTogglePaid={togglePaid} />
                  <FormsChecklist summary={summary} filed={data.paid} onToggle={togglePaid} />
                </div>
              )}
              {tab === "facturen" && (
                <InvoicesTab
                  key={active.id}
                  invoices={data.invoices}
                  profile={data.profile}
                  onChange={(invoices) => setData({ ...data, invoices })}
                />
              )}
              {tab === "kosten" && (
                <ExpensesTab expenses={data.expenses} onChange={(expenses) => setData({ ...data, expenses })} />
              )}
              {tab === "kalender" && (
                <DeadlineCalendar year={today.getFullYear() + (today.getMonth() === 11 ? 1 : 0)} />
              )}
              {tab === "intake" && (
                <IntakeForm key={active.id} initial={data.profile} name={label(active.name)} onSave={saveIntake} />
              )}
            </div>
          )}

          {section === "ingresos" && (
            <IncomesTab
              clients={data.clients}
              incomes={data.incomes}
              people={people}
              activeId={active.id}
              onChange={(clients, incomes) => setData({ ...data, clients, incomes })}
            />
          )}
          {section === "deudas" && <DebtsTab debts={data.debts} onChange={(debts) => setData({ ...data, debts })} />}
          {section === "ayuda" && <Explainer />}
        </div>
      </div>
      <AssistantChat key={active.id} data={data} onChange={setData} />
    </div>
  );
}
