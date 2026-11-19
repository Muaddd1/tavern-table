import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let data: Map<string, string>;
async function load(stored?: string) {
  vi.resetModules();
  data = new Map(stored === undefined ? [] : [["tavern.settings.v1", stored]]);
  vi.stubGlobal("window", {});
  vi.stubGlobal("localStorage", { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) });
  return import("@/lib/settings");
}
beforeEach(() => vi.unstubAllGlobals());
afterEach(() => vi.unstubAllGlobals());

describe("settings loading", () => {
  it("uses defaults with nothing stored", async () => {
    const { getSettings } = await load();
    expect(getSettings()).toEqual({ fastRolls: false, quality: "auto", volume: { music: 0.5, ambience: 0.6, dice: 0.7, voice: 0.8 }, diceSkin: "bone", narration: false });
  });

  it("merges stored choices over the defaults", async () => {
    const { getSettings } = await load(JSON.stringify({ diceSkin: "obsidian", narration: true }));
    expect(getSettings()).toMatchObject({ diceSkin: "obsidian", narration: true, quality: "auto", fastRolls: false });
  });

  it("falls back to defaults when the stored value is corrupt", async () => {
    const { getSettings } = await load("{oops");
    expect(getSettings().diceSkin).toBe("bone");
  });
});

describe("updateSettings", () => {
  it("saves the change and keeps the other settings", async () => {
    const { getSettings, updateSettings } = await load();
    updateSettings({ fastRolls: true });
    expect(getSettings().fastRolls).toBe(true);
    expect(JSON.parse(data.get("tavern.settings.v1")!)).toMatchObject({ fastRolls: true, diceSkin: "bone" });
  });

  it("still applies for this visit when storage refuses the write", async () => {
    const { getSettings, updateSettings } = await load();
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => { throw new DOMException("full", "QuotaExceededError"); } });
    expect(() => updateSettings({ narration: true })).not.toThrow();
    expect(getSettings().narration).toBe(true);
  });
});
