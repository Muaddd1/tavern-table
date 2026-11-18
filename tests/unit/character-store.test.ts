import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getCharacter, listCharacters, saveCharacter } from "@/lib/characters/store";
import { kael } from "../fixtures/characters";

let data: Map<string, string>;
beforeEach(() => {
  data = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  });
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe("guest character store", () => {
  it("saves a new character and lists the most recently updated first", () => {
    vi.useFakeTimers();
    vi.setSystemTime(1000);
    const a = saveCharacter(kael, "a");
    vi.setSystemTime(2000);
    saveCharacter({ ...kael, name: "Bryn" }, "b");
    expect(a).toEqual({ id: "a", saved: true });
    expect(listCharacters().map((c) => c.id)).toEqual(["b", "a"]);
    expect(getCharacter("a")).toMatchObject({ id: "a", updatedAt: 1000, versions: [] });
    expect(getCharacter("missing")).toBeNull();
  });
});
