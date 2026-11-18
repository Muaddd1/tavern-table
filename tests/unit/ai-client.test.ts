import { afterEach, describe, expect, it, vi } from "vitest";

async function load(env: Record<string, string>) {
  vi.resetModules();
  for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
  return import("@/lib/ai/client");
}
afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); });

describe("AI spending limits", () => {
  it("stops a user at the daily cap without touching others", async () => {
    const { spend } = await load({ AI_DAILY_PER_USER: "2", AI_DAILY_TOTAL: "100" });
    expect(spend("ann")).toEqual({ ok: true, used: 1, limit: 2 });
    expect(spend("ann")).toEqual({ ok: true, used: 2, limit: 2 });
    expect(spend("ann")).toMatchObject({ ok: false, used: 2, error: expect.stringMatching(/today's AI messages/) });
    expect(spend("bob")).toMatchObject({ ok: true, used: 1 });
  });

  it("stops everyone when the site budget runs out, and a refused call costs nothing", async () => {
    const { spend } = await load({ AI_DAILY_PER_USER: "5", AI_DAILY_TOTAL: "2" });
    spend("ann");
    spend("bob");
    expect(spend("cat")).toMatchObject({ ok: false, used: 0, error: expect.stringMatching(/site has used/) });
    expect(spend("cat")).toMatchObject({ ok: false, used: 0 });
  });

  it("resets the counters on the next UTC day", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-18T23:59:00Z"));
    const { spend } = await load({ AI_DAILY_PER_USER: "1", AI_DAILY_TOTAL: "100" });
    spend("ann");
    expect(spend("ann").ok).toBe(false);
    vi.setSystemTime(new Date("2026-11-19T00:01:00Z"));
    expect(spend("ann")).toEqual({ ok: true, used: 1, limit: 1 });
  });
});

describe("AI config helpers", () => {
  it("is off without a key and uses the default model unless overridden", async () => {
    const ai = await load({ ANTHROPIC_API_KEY: "", ANTHROPIC_MODEL: "" });
    expect(ai.aiConfigured()).toBe(false);
    expect(ai.MODEL()).toBe("claude-opus-5-5");
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubEnv("ANTHROPIC_MODEL", "claude-sonnet-5-5");
    expect(ai.aiConfigured()).toBe(true);
    expect(ai.MODEL()).toBe("claude-sonnet-5-5");
  });

  it("keys callers by the first forwarded IP, else local", async () => {
    const { callerKey } = await load({});
    expect(callerKey(new Request("http://x", { headers: { "x-forwarded-for": " 203.0.113.7 , 10.0.0.1" } }))).toBe("203.0.113.7");
    expect(callerKey(new Request("http://x"))).toBe("local");
  });
});
