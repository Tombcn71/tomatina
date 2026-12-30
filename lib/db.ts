import postgres from "postgres";

type Sql = ReturnType<typeof postgres>;
const g = globalThis as unknown as { __sql?: Sql; __ready?: Promise<void> };

/** Eén verbinding per serverinstantie. Geeft null als er geen DATABASE_URL is (dan werkt de app lokaal in de browser). */
export function getSql(): Sql | null {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  if (!g.__sql) {
    const u = new URL(url);
    u.searchParams.delete("channel_binding"); // niet nodig en niet ondersteund door de driver
    g.__sql = postgres(u.toString(), { ssl: "require", max: 3, idle_timeout: 20 });
  }
  return g.__sql;
}

export async function ready(sql: Sql) {
  g.__ready ??= sql`
    create table if not exists people (
      id text primary key,
      name text not null default '',
      data jsonb not null,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    )`.then(() => undefined);
  await g.__ready;
}
