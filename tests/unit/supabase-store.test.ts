import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { channelName, supabaseConfigured } from "@/lib/room/supabase-store";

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
