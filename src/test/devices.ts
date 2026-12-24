import type { SupabaseClient } from "@supabase/supabase-js";

type Row = Record<string, unknown> & { user_id: string; updated_at: string };

/** Like Supabase's default: longer answers are cut off without an error. */
const MAX_ROWS = 1000;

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
    let sortBy: string | null = null;
    let max = MAX_ROWS;
    const matches = (row: Row) => filters.every((filter) => filter(row));
    const result = () => {
      if (deleting) {
        this.tables.set(table, this.rows(table).filter((row) => !matches(row)));
        return { data: null, error: null };
      }
      const rows = this.rows(table).filter(matches);
      if (sortBy) {
        const column = sortBy;
        rows.sort((a, b) => (String(a[column]) < String(b[column]) ? -1 : 1));
      }
      return { data: structuredClone(rows.slice(0, max)), error: null };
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
      gt: (column: string, value: string) => {
        filters.push((row) => String(row[column]) > value);
        return query;
      },
      order: (column: string) => {
        sortBy = column;
        return query;
      },
      limit: (count: number) => {
        max = Math.min(count, MAX_ROWS);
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
      upsert: async (
        input: Row | Row[],
        { onConflict, ignoreDuplicates }: { onConflict: string; ignoreDuplicates?: boolean }
      ) => {
        this.upserts.push(table);
        const keys = onConflict.split(",");
        for (const row of structuredClone([input].flat())) {
          const exists = this.rows(table).some((old) => keys.every((key) => old[key] === row[key]));
          if (exists && ignoreDuplicates) continue;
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
