import * as React from "react";
import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { readCityRows } from "@/lib/city/store";
import { FakeServer, resetDevices } from "@/test/devices";
import { SyncProvider } from "./sync-provider";

const mocks = vi.hoisted(() => ({ user: { id: "me" }, client: null as unknown }));
vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({ user: mocks.user, configured: true }),
}));
vi.mock("@/lib/supabase/client", () => ({ getSupabaseBrowserClient: () => mocks.client }));

let server: FakeServer;

beforeEach(() => {
  resetDevices();
  server = new FakeServer();
  mocks.client = server.client;
  server.rows("pomodoro_sessions").push({
    id: "old",
    user_id: "me",
    updated_at: "2025-01-01T12:00:00.000Z",
    payload: {
      id: "old",
      type: "work",
      completed: true,
      durationMinutes: 25,
      date: "2025-01-01T12:00:00.000Z",
    },
  });
});

afterEach(cleanup);

it("builds from the account's past work after the first download, and saves it", async () => {
  render(<SyncProvider>{null}</SyncProvider>);
  await waitFor(() => expect(server.rows("city_buildings")).toHaveLength(2));
  expect(readCityRows().map((row) => row.id)).toEqual(["focus:old", "start"]);
});

it("imports nothing when the download fails", async () => {
  const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.client = {
    from: (table: string) => {
      if (table === "city_buildings") throw new Error("missing table");
      return server.client.from(table);
    },
  };
  render(<SyncProvider>{null}</SyncProvider>);
  await waitFor(() => expect(quiet).toHaveBeenCalled());
  expect(readCityRows()).toEqual([]);
  quiet.mockRestore();
});

it("clears out flashcards left in the browser", () => {
  window.localStorage.setItem("axon:flashcards:sets", "[{}]");
  window.localStorage.setItem("axon:flashcards:folders", "[{}]");
  render(<SyncProvider>{null}</SyncProvider>);
  expect(Object.keys(window.localStorage).filter((key) => key.includes("flashcards"))).toEqual([]);
});
