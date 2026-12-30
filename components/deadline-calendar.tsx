"use client";

import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getDeadlines, MODELS, type Deadline } from "@/lib/deadlines";
import { useFormatters, useLang } from "@/lib/i18n";

type Filter = "alles" | "aangifte" | "betaling";


function daysUntil(date: Date, today: Date) {
  return Math.ceil((date.getTime() - today.getTime()) / 86_400_000);
}


export function DeadlineCalendar({ year }: { year: number }) {
  const { t, lang } = useLang();
  const { calDate: fmt, monthYear: monthFmt } = useFormatters();
  const KIND_LABEL: Record<Deadline["kind"], string> = { aangifte: t.file, betaling: t.pay, beide: t.fileAndPay };
  const [filter, setFilter] = useState<Filter>("alles");
  const [showReta, setShowReta] = useState(false);
  const today = useMemo(() => {
    const t = new Date();
    t.setHours(0, 0, 0, 0);
    return t;
  }, []);

  const deadlines = useMemo(() => {
    return [...getDeadlines(year - 1, lang), ...getDeadlines(year, lang)]
      .filter((x) => x.end >= today || x.end.getFullYear() === year)
      .filter((x) => showReta || x.models[0] !== "RETA")
      .filter((x) => {
        if (filter === "alles") return true;
        if (filter === "aangifte") return x.kind !== "betaling";
        return x.kind !== "aangifte";
      });
  }, [year, filter, showReta, today, lang]);

  const next = deadlines.find((x) => x.end >= today && x.models[0] !== "RETA");

  const byMonth = new Map<string, Deadline[]>();
  for (const x of deadlines) {
    const key = monthFmt.format(x.end);
    byMonth.set(key, [...(byMonth.get(key) ?? []), x]);
  }

  return (
    <div className="space-y-8">
      {next && (
        <Card className="border-primary">
          <CardHeader>
            <CardDescription>{t.nextDeadline}</CardDescription>
            <CardTitle className="text-2xl">{next.title}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-lg font-medium">
              {t.dueByCap} {fmt.format(next.end)} — {t.daysLeft(daysUntil(next.end, today))}
            </p>
            <p className="text-muted-foreground">{next.description}</p>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
          <TabsList>
            <TabsTrigger value="alles">{t.all}</TabsTrigger>
            <TabsTrigger value="aangifte">{t.file}</TabsTrigger>
            <TabsTrigger value="betaling">{t.pay}</TabsTrigger>
          </TabsList>
        </Tabs>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="size-4 accent-primary"
            checked={showReta}
            onChange={(e) => setShowReta(e.target.checked)}
          />
          {t.showQuota}
        </label>
      </div>

      {[...byMonth.entries()].map(([month, items]) => (
        <section key={month} className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{month}</h2>
          {items.map((x) => {
            const past = x.end < today;
            const open = !past && x.start <= today;
            return (
              <Card key={x.id} className={past ? "opacity-50" : undefined}>
                <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-start">
                  <div className="w-36 shrink-0">
                    <div className="font-semibold">{fmt.format(x.end)}</div>
                    {x.start.getTime() !== x.end.getTime() && (
                      <div className="text-xs text-muted-foreground">{t.from} {fmt.format(x.start)}</div>
                    )}
                  </div>
                  <div className="flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{x.title}</span>
                      {open && <Badge>{t.openNow}</Badge>}
                      {past && <Badge variant="secondary">{t.expired}</Badge>}
                    </div>
                    <p className="text-sm text-muted-foreground">{x.description}</p>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant={x.kind === "aangifte" ? "outline" : "destructive"}>{KIND_LABEL[x.kind]}</Badge>
                      {x.models.map((m) => (
                        <Badge key={m} variant="secondary">
                          {m === "RETA" ? m : `Modelo ${m}`}
                        </Badge>
                      ))}
                      {x.optional && <Badge variant="outline">{t.onlyIfApplicable}</Badge>}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </section>
      ))}

      <Card>
        <CardHeader>
          <CardTitle>{t.whichForm}</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
            {Object.entries(MODELS[lang]).map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="font-medium">{k === "RETA" ? k : `Modelo ${k}`}</dt>
                <dd className="text-muted-foreground">{v}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}
