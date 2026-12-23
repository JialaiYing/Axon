import type { SupabaseClient } from "@supabase/supabase-js";

type Row = Record<string, unknown> & { user_id: string; updated_at: string };

/** In-memory stand-in for the few Supabase calls the sync engine makes. */
export class FakeServer {
  tables = new Map<string, Row[]>();
  upserts: string[] = [];

  rows(table: string): Row[] {
    if (!this.tables.has(table)) this.tables.set(table, []);
    return this.tables.get(table)!;
  }

  get client(): SupabaseClient {
    return { from: (table: string) => this.query(table) } as unknown as SupabaseClient;
  }

  private query(table: string) {
    const filters: ((row: Row) => boolean)[] = [];
    let deleting = false;
    const matches = (row: Row) => filters.every((filter) => filter(row));
    const result = () => {
      if (deleting) {
        this.tables.set(table, this.rows(table).filter((row) => !matches(row)));
        return { data: null, error: null };
      }
      return { data: structuredClone(this.rows(table).filter(matches)), error: null };
    };
    const query = {
      select: () => query,
      delete: () => {
        deleting = true;
        return query;
      },
      eq: (column: string, value: unknown) => {
        filters.push((row) => row[column] === value);
        return query;
      },
      in: (column: string, values: unknown[]) => {
        filters.push((row) => values.includes(row[column]));
        return query;
      },
      maybeSingle: async () => {
        const { data, error } = result();
        return { data: data?.[0] ?? null, error };
      },
      upsert: async (input: Row | Row[], { onConflict }: { onConflict: string }) => {
        this.upserts.push(table);
        const keys = onConflict.split(",");
        for (const row of structuredClone([input].flat())) {
          const rest = this.rows(table).filter((old) => keys.some((key) => old[key] !== row[key]));
          this.tables.set(table, [...rest, row]);
        }
        return { error: null };
      },
      then: (resolve: (value: unknown) => void) => resolve(result()),
    };
    return query;
  }
}

const saved = new Map<string, Record<string, string>>();
let current = "";

/** Swaps localStorage to another device's. Unmount components first. */
export function switchDevice(name: string) {
  if (current) saved.set(current, { ...snapshot() });
  localStorage.clear();
  for (const [key, value] of Object.entries(saved.get(name) ?? {})) localStorage.setItem(key, value);
  current = name;
}

export function resetDevices() {
  saved.clear();
  current = "";
  localStorage.clear();
}

function snapshot(): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)!;
    out[key] = localStorage.getItem(key)!;
  }
  return out;
}

export function stored<T>(key: string): T {
  return JSON.parse(localStorage.getItem(key) ?? "null") as T;
}

export function store(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value));
}
