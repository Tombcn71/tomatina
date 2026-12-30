import { cn } from "@/lib/utils";

/** Vaste kleuren, zodat een onderwerp overal in de app dezelfde kleur heeft. */
export const TONES = {
  invoice: {
    panel: "bg-card ring-2 ring-blue-600",
    stat: "bg-card ring-2 ring-blue-600",
    dot: "bg-blue-600",
  },
  cost: {
    panel: "bg-card ring-2 ring-green-600",
    stat: "bg-card ring-2 ring-green-600",
    dot: "bg-green-600",
  },
  profit: { panel: "", stat: "bg-card ring-2 ring-slate-900 dark:ring-white", dot: "bg-slate-900" },
  income: {
    panel: "bg-card ring-2 ring-cyan-600",
    stat: "bg-card ring-2 ring-cyan-600",
    dot: "bg-cyan-600",
  },
  debt: {
    panel: "bg-card ring-2 ring-rose-600",
    stat: "bg-card ring-2 ring-rose-600",
    dot: "bg-rose-600",
  },
  tax: { panel: "", stat: "bg-card ring-2 ring-violet-600", dot: "bg-violet-600" },
} as const;

export type Tone = keyof typeof TONES;

export function ColorPanel({ tone, title, children }: { tone: Tone; title: string; children: React.ReactNode }) {
  return (
    <div className={cn("space-y-6 rounded-2xl p-5 ring-1 sm:p-6", TONES[tone].panel)}>
      <h2 className="flex items-center gap-3 text-2xl font-semibold tracking-tight">
        <span className={cn("size-3 rounded-full", TONES[tone].dot)} />
        {title}
      </h2>
      {children}
    </div>
  );
}
