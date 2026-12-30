"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Field, NativeSelect } from "@/components/native-select";
import type { ClientType, Profile } from "@/lib/types";
import { useLang } from "@/lib/i18n";

export function IntakeForm({
  initial,
  name,
  onSave,
}: {
  initial: Profile | null;
  name: string;
  onSave: (p: Profile, name: string) => void;
}) {
  const { t } = useLang();
  const [personName, setPersonName] = useState(name);
  const [startDate, setStartDate] = useState(initial?.startDate ?? "");
  const [types, setTypes] = useState<ClientType[]>(initial?.clientTypes ?? ["es"]);
  const [ret, setRet] = useState(String(initial?.retentionPct || 7));

  const toggle = (t: ClientType) => setTypes((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]));

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.intake}</CardTitle>
        <CardDescription>{t.intakeDesc}</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="grid gap-4 sm:grid-cols-3"
          onSubmit={(e) => {
            e.preventDefault();
            onSave(
              { startDate, monthlyQuota: initial?.monthlyQuota ?? 0, retentionPct: Number(ret), clientTypes: types },
              personName.trim() || name,
            );
          }}
        >
          <Field label={t.name}>
            <Input required value={personName} onChange={(e) => setPersonName(e.target.value)} />
          </Field>
          <Field label={t.startDate}>
            <Input type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </Field>

          <fieldset className="space-y-2 text-sm sm:col-span-3">
            <legend className="mb-1.5 font-medium">{t.whoInvoice}</legend>
            {(Object.keys(t.clientTypes) as ClientType[]).map((ct) => (
              <label key={ct} className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  className="size-4 accent-primary"
                  checked={types.includes(ct)}
                  onChange={() => toggle(ct)}
                />
                {t.clientTypes[ct]}
              </label>
            ))}
          </fieldset>

          {types.includes("es") && (
            <Field
              label={t.retQuestion}
              hint={t.retHint}
            >
              <NativeSelect value={ret} onChange={(e) => setRet(e.target.value)}>
                <option value="7">{t.ret7}</option>
                <option value="15">15%</option>
              </NativeSelect>
            </Field>
          )}

          <div className="sm:col-span-3">
            <Button type="submit" disabled={types.length === 0}>
              {t.save}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
