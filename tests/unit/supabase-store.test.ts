import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { channelName, supabaseConfigured, supabaseStore } from "@/lib/room/supabase-store";
import type { RoomEvent, RoomState } from "@/lib/room/types";

beforeEach(() => vi.stubEnv("ROOM_CHANNEL_SECRET", "test-secret"));
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("channelName", () => {
  it("is a stable, unguessable 40-hex name per room, epoch and audience", () => {
    const a = channelName("room1", 1, "public");
    expect(a).toMatch(/^room-[0-9a-f]{40}$/);
    expect(channelName("room1", 1, "public")).toBe(a);
    expect(a).not.toContain("room1");
  });

  it("changes with the epoch (so a kick cuts old subscriptions), audience and secret", () => {
    const a = channelName("room1", 1, "public");
    expect(channelName("room1", 2, "public")).not.toBe(a);
    expect(channelName("room1", 1, "dm")).not.toBe(a);
    expect(channelName("room1", 1, "member:m1")).not.toBe(channelName("room1", 1, "member:m2"));
    vi.stubEnv("ROOM_CHANNEL_SECRET", "other-secret");
    expect(channelName("room1", 1, "public")).not.toBe(a);
  });
});

describe("supabaseConfigured", () => {
  it("needs the URL, service key and channel secret together", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://x.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    expect(supabaseConfigured()).toBe(false);
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-key");
    expect(supabaseConfigured()).toBe(true);
    vi.stubEnv("ROOM_CHANNEL_SECRET", "");
    expect(supabaseConfigured()).toBe(false);
  });
});

const state = { id: "room1", epoch: 3 } as RoomState;
const ev = (audience: RoomEvent["audience"]): RoomEvent => ({ seq: 1, type: "x", audience, payload: {}, at: 0 });

describe("publish", () => {
  it("sends each event to its audience's channels in one broadcast call", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://x.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-key");
    const f = vi.fn<typeof fetch>(async () => new Response("{}"));
    vi.stubGlobal("fetch", f);
    await supabaseStore.publish(state, [ev({ kind: "all" }), ev({ kind: "dm" }), ev({ kind: "members", ids: ["m1", "m2"] })]);
    expect(f).toHaveBeenCalledTimes(1);
    const [url, init] = f.mock.calls[0];
    expect(url).toBe("https://x.supabase.co/realtime/v1/api/broadcast");
    expect(init?.headers).toMatchObject({ apikey: "test-key", Authorization: "Bearer test-key" });
    const topics = (JSON.parse(String(init?.body)).messages as { topic: string }[]).map((m) => m.topic);
    expect(topics).toEqual([
      channelName("room1", 3, "public"), channelName("room1", 3, "dm"), channelName("room1", 3, "member:m1"), channelName("room1", 3, "member:m2"),
    ]);
  });
});

describe("publish edge cases", () => {
  it("skips the network when there is nothing to send", async () => {
    const f = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", f);
    await supabaseStore.publish(state, []);
    await supabaseStore.publish(state, [ev({ kind: "members", ids: [] })]);
    expect(f).not.toHaveBeenCalled();
  });

  it("never throws when the broadcast fails (clients catch up from the next snapshot)", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://x.supabase.co");
    vi.stubGlobal("fetch", vi.fn<typeof fetch>(async () => { throw new TypeError("offline"); }));
    await expect(supabaseStore.publish(state, [ev({ kind: "all" })])).resolves.toBeUndefined();
  });
});
