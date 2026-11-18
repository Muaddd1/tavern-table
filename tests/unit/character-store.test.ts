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

describe("version history", () => {
  it("keeps the previous copy only when the character actually changed", () => {
    saveCharacter(kael, "k");
    saveCharacter(kael, "k");
    expect(getCharacter("k")!.versions).toHaveLength(0);
    saveCharacter({ ...kael, name: "Kael II" }, "k");
    const saved = getCharacter("k")!;
    expect(saved.character.name).toBe("Kael II");
    expect(saved.versions.map((v) => v.character.name)).toEqual(["Kael Ashford"]);
  });

  it("caps the history at 30 versions, newest first", () => {
    for (let i = 0; i <= 40; i++) saveCharacter({ ...kael, name: `v${i}` }, "k");
    const { versions } = getCharacter("k")!;
    expect(versions).toHaveLength(30);
    expect(versions[0].character.name).toBe("v39");
    expect(versions[29].character.name).toBe("v10");
  });
});
