"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import { readLocalStorage, writeLocalStorage } from "@/hooks/use-local-storage";
import { SYNC_COLLECTIONS, type SyncCollection } from "@/lib/sync/collections";
import {
  clearTombstonesForTable,
  readLastRemoteIds,
  readTombstonesForTable,
  writeLastRemoteIds,
} from "@/lib/sync/tombstones";

export type SyncStatus = "idle" | "syncing" | "synced" | "offline" | "error";

interface EntityRow {
  id: string;
  user_id: string;
  payload: Record<string, unknown>;
  updated_at: string;
}

interface SingletonRow {
  user_id: string;
  payload: Record<string, unknown>;
  updated_at: string;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function entityUpdatedAt(entity: Record<string, unknown>): number {
  const raw = entity.updatedAt ?? entity.createdAt;
  if (typeof raw !== "string") return 0;
  const t = Date.parse(raw);
  return Number.isNaN(t) ? 0 : t;
}

function mergeByUpdatedAt(
  local: Record<string, unknown>[],
  remote: Record<string, unknown>[]
): Record<string, unknown>[] {
  const map = new Map<string, Record<string, unknown>>();
  for (const item of local) {
    if (typeof item.id === "string") map.set(item.id, item);
  }
  for (const item of remote) {
    if (typeof item.id !== "string") continue;
    const existing = map.get(item.id);
    if (!existing || entityUpdatedAt(item) >= entityUpdatedAt(existing)) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values());
}

/** Same contents, ignoring key order (jsonb reorders keys) and `updatedAt`. */
function sameContent(a: Record<string, unknown>, b: Record<string, unknown>): boolean {
  const stable = (value: Record<string, unknown>) =>
    JSON.stringify(
      Object.entries(value)
        .filter(([key, v]) => key !== "updatedAt" && v !== undefined)
        .sort(([x], [y]) => (x < y ? -1 : 1))
    );
  return stable(a) === stable(b);
}

function readArray(collection: SyncCollection): Record<string, unknown>[] {
  const raw = readLocalStorage<unknown>(collection.key, collection.fallback);
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (item): item is Record<string, unknown> =>
      Boolean(item) && typeof item === "object" && typeof (item as { id?: unknown }).id === "string"
  );
}

function readSingleton(collection: SyncCollection): Record<string, unknown> {
  return asRecord(readLocalStorage(collection.key, collection.fallback)) ?? {};
}

/** Supabase cuts a response off at 1,000 rows by default, without saying so. */
const PAGE_SIZE = 1000;

/** Every row the user has. Pages by id, so rows changing in between can't be skipped. */
async function fetchAllRows(
  supabase: SupabaseClient,
  userId: string,
  table: string,
  columns: string
): Promise<EntityRow[]> {
  const rows: EntityRow[] = [];
  for (;;) {
    let query = supabase.from(table).select(columns).eq("user_id", userId);
    if (rows.length > 0) query = query.gt("id", rows[rows.length - 1]!.id);
    const { data, error } = await query.order("id").limit(PAGE_SIZE);
    if (error) throw error;
    const page = (data ?? []) as unknown as EntityRow[];
    rows.push(...page);
    if (page.length < PAGE_SIZE) return rows;
  }
}

async function pushArray(
  supabase: SupabaseClient,
  userId: string,
  collection: SyncCollection
): Promise<void> {
  const serverUpdatedAt = new Map<string, number>();
  if (readArray(collection).length > 0) {
    const rows = await fetchAllRows(supabase, userId, collection.table, "id, updated_at");
    for (const row of rows) serverUpdatedAt.set(row.id, Date.parse(row.updated_at) || 0);
  }

  // Leave out rows another device has changed since; the next pull brings them
  // here. Rows without a timestamp can't be compared, so they still go up.
  const items = readArray(collection).filter((item) => {
    if (collection.appendOnly) return !serverUpdatedAt.has(String(item.id));
    const localTs = entityUpdatedAt(item);
    return localTs === 0 || localTs >= (serverUpdatedAt.get(String(item.id)) ?? 0);
  });
  const tombstones = readTombstonesForTable(collection.table);
  const tombstoneIds = Object.keys(tombstones);

  if (items.length > 0) {
    const rows: EntityRow[] = items.map((item) => ({
      id: String(item.id),
      user_id: userId,
      payload: item,
      updated_at: new Date(entityUpdatedAt(item) || Date.now()).toISOString(),
    }));

    const chunkSize = 50;
    for (let i = 0; i < rows.length; i += chunkSize) {
      const chunk = rows.slice(i, i + chunkSize);
      const { error } = await supabase
        .from(collection.table)
        .upsert(chunk, {
          onConflict: "user_id,id",
          ignoreDuplicates: Boolean(collection.appendOnly),
        });
      if (error) throw error;
    }
  }

  // Explicit tombstones only — never delete remote ids merely because this
  // browser's local list is shorter.
  if (tombstoneIds.length > 0) {
    const chunkSize = 50;
    for (let i = 0; i < tombstoneIds.length; i += chunkSize) {
      const chunk = tombstoneIds.slice(i, i + chunkSize);
      const { error } = await supabase
        .from(collection.table)
        .delete()
        .eq("user_id", userId)
        .in("id", chunk);
      if (error) throw error;
    }
    clearTombstonesForTable(collection.table, tombstoneIds);
  }
}

async function pullArray(
  supabase: SupabaseClient,
  userId: string,
  collection: SyncCollection
): Promise<void> {
  const rows = await fetchAllRows(supabase, userId, collection.table, "id, payload, updated_at");

  const remote = rows.map((row) => {
    const payload: Record<string, unknown> = asRecord(row.payload) ?? { id: row.id };
    if (typeof payload.id !== "string") payload.id = row.id;
    if (!payload.updatedAt && row.updated_at) payload.updatedAt = row.updated_at;
    return payload;
  });

  if (collection.appendOnly) {
    const merged = new Map(readArray(collection).map((item) => [item.id, item]));
    for (const item of remote) merged.set(item.id, item);
    writeLocalStorage(collection.key, () => [...merged.values()], collection.fallback as never);
    return;
  }

  const remoteIdList = remote.map((item) => String(item.id));
  const remoteIdSet = new Set(remoteIdList);
  const previouslyKnown = readLastRemoteIds(collection.table);
  const deletedRemotely = [...previouslyKnown].filter((id) => !remoteIdSet.has(id));

  const local = readArray(collection).filter((item) => !deletedRemotely.includes(String(item.id)));
  let merged = mergeByUpdatedAt(local, remote);

  // Always honor local hard-deletes. Never resurrect a tombstoned id just
  // because the remote row still exists / looks "newer" (that race brought
  // deleted objectives back on the next pull). Keep the tombstone until
  // push deletes the remote row; then clear it below when the id is gone.
  const tombstones = readTombstonesForTable(collection.table);
  merged = merged.filter((item) => !tombstones[String(item.id)]);

  const resolvedTombstoneIds = Object.keys(tombstones).filter((id) => !remoteIdSet.has(id));
  if (resolvedTombstoneIds.length > 0) {
    clearTombstonesForTable(collection.table, resolvedTombstoneIds);
  }

  writeLocalStorage(collection.key, () => merged, collection.fallback as never);
  writeLastRemoteIds(collection.table, remoteIdList);
}

async function fetchSingleton(
  supabase: SupabaseClient,
  userId: string,
  collection: SyncCollection
): Promise<Record<string, unknown> | null> {
  const { data, error } = await supabase
    .from(collection.table)
    .select("payload, updated_at")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return { ...asRecord(data.payload), updatedAt: data.updated_at };
}

async function pushSingleton(
  supabase: SupabaseClient,
  userId: string,
  collection: SyncCollection
): Promise<void> {
  const remote = await fetchSingleton(supabase, userId, collection);
  // Read after the request so anything earned while it was in flight counts.
  const local = readSingleton(collection);

  let payload = local;
  if (remote) {
    if (collection.merge) {
      payload = { ...collection.merge(local, remote) };
      if (sameContent(payload, remote)) return;
    } else if (entityUpdatedAt(local) <= entityUpdatedAt(remote)) {
      return;
    }
  }

  const updatedAt =
    typeof payload.updatedAt === "string" ? payload.updatedAt : new Date().toISOString();
  const row: SingletonRow = {
    user_id: userId,
    payload: { ...payload, updatedAt },
    updated_at: updatedAt,
  };
  const { error } = await supabase.from(collection.table).upsert(row, { onConflict: "user_id" });
  if (error) throw error;
}

async function pullSingleton(
  supabase: SupabaseClient,
  userId: string,
  collection: SyncCollection
): Promise<void> {
  const remote = await fetchSingleton(supabase, userId, collection);
  if (!remote) return;

  const local = readSingleton(collection);
  let next = remote;
  if (collection.merge) {
    next = { ...collection.merge(local, remote) };
    if (sameContent(next, local)) return;
  } else if (entityUpdatedAt(remote) <= entityUpdatedAt(local)) {
    return;
  }
  writeLocalStorage(collection.key, () => next, collection.fallback as never);
}

/**
 * Full bidirectional sync for every collection. Pulls first, so a device that
 * has been away catches up before it sends anything.
 */
export async function syncAll(supabase: SupabaseClient, userId: string): Promise<void> {
  for (const collection of SYNC_COLLECTIONS) {
    if (collection.kind === "array") {
      await pullArray(supabase, userId, collection);
      await pushArray(supabase, userId, collection);
    } else {
      await pullSingleton(supabase, userId, collection);
      await pushSingleton(supabase, userId, collection);
    }
  }
}

/** Push-only pass used after local writes. */
export async function pushAll(supabase: SupabaseClient, userId: string): Promise<void> {
  for (const collection of SYNC_COLLECTIONS) {
    if (collection.kind === "array") {
      await pushArray(supabase, userId, collection);
    } else {
      await pushSingleton(supabase, userId, collection);
    }
  }
}

/** Pull-only pass used on a timer / focus regain. */
export async function pullAll(supabase: SupabaseClient, userId: string): Promise<void> {
  for (const collection of SYNC_COLLECTIONS) {
    if (collection.kind === "array") {
      await pullArray(supabase, userId, collection);
    } else {
      await pullSingleton(supabase, userId, collection);
    }
  }
}
