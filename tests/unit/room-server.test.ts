import { afterEach, describe, expect, it, vi } from "vitest";
import { authenticate, channelsFor, transport } from "@/lib/room/server";
import { hashToken, memoryStore, newToken } from "@/lib/room/store";
import { channelName } from "@/lib/room/supabase-store";
import type { Member, RoomState } from "@/lib/room/types";

afterEach(() => vi.unstubAllEnvs());

describe("authenticate", () => {
  it("accepts only a member's own bearer token, stored hashed, in that room", async () => {
    await memoryStore.create({ id: "auth-a" } as RoomState);
    await memoryStore.create({ id: "auth-b" } as RoomState);
    const token = newToken();
    await memoryStore.saveMember("auth-a", "p1", hashToken(token));
    expect(hashToken(token)).not.toContain(token);
    const req = (header?: string) => new Request("http://test.local", { headers: header ? { authorization: header } : {} });
    expect(await authenticate(memoryStore, "auth-a", req(`Bearer ${token}`))).toBe("p1");
    expect(await authenticate(memoryStore, "auth-b", req(`Bearer ${token}`))).toBeNull();
    expect(await authenticate(memoryStore, "auth-a", req("Bearer wrong"))).toBeNull();
    expect(await authenticate(memoryStore, "auth-a", req())).toBeNull();
  });
});

describe("channelsFor", () => {
  const state = { id: "r1", epoch: 2 } as RoomState;
  const player = { id: "p1", role: "player" } as Member;
  const configure = (value: string) => ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "ROOM_CHANNEL_SECRET"].forEach((k) => vi.stubEnv(k, value));

  it("gives the DM channel to the DM only", () => {
    configure("test-value");
    const dm = channelName("r1", 2, "dm");
    expect(transport()).toBe("supabase");
    expect(channelsFor(state, player)).toEqual([channelName("r1", 2, "public"), channelName("r1", 2, "member:p1")]);
    expect(channelsFor(state, { ...player, id: "d1", role: "dm" })).toContain(dm);
  });

  it("has no channels when rooms run in memory", () => {
    configure("");
    expect(transport()).toBe("sse");
    expect(channelsFor(state, player)).toBeNull();
  });
});
