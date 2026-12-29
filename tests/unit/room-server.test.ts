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
