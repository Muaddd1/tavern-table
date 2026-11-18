import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { deleteCharacter, duplicateCharacter, getCharacter, listCharacters, readShareHash, restoreVersion, saveCharacter, shareLink, updateMeta } from "@/lib/characters/store";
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

describe("library actions", () => {
  it("restores an old version and keeps the replaced one in history", () => {
    saveCharacter(kael, "k");
    saveCharacter({ ...kael, name: "Renamed" }, "k");
    const at = getCharacter("k")!.versions[0].at;
    restoreVersion("k", at);
    const c = getCharacter("k")!;
    expect(c.character.name).toBe("Kael Ashford");
    expect(c.versions[0].character.name).toBe("Renamed");
    restoreVersion("k", -1);
    expect(getCharacter("k")!.character.name).toBe("Kael Ashford");
  });

  it("duplicates under a new id with (copy) in the name", () => {
    saveCharacter(kael, "k");
    const id = duplicateCharacter("k")!;
    expect(id).not.toBe("k");
    expect(getCharacter(id)!.character.name).toBe("Kael Ashford (copy)");
    expect(duplicateCharacter("missing")).toBeNull();
  });

  it("files, archives and deletes only the chosen character", () => {
    saveCharacter(kael, "a");
    saveCharacter(kael, "b");
    updateMeta("a", { folder: "Campaign", archived: true });
    expect(getCharacter("a")).toMatchObject({ folder: "Campaign", archived: true });
    expect(getCharacter("b")!.folder).toBeUndefined();
    expect(deleteCharacter("a")).toBe(true);
    expect(listCharacters().map((c) => c.id)).toEqual(["b"]);
  });
});

describe("when browser storage misbehaves", () => {
  it("reports saved: false when storage is full, without throwing", () => {
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => { throw new DOMException("full", "QuotaExceededError"); } });
    expect(saveCharacter(kael, "k")).toEqual({ id: "k", saved: false });
  });

  it("treats corrupt or blocked storage as an empty library", () => {
    data.set("tavern.characters.v1", "{not json");
    expect(listCharacters()).toEqual([]);
    vi.stubGlobal("localStorage", { getItem: () => { throw new Error("blocked"); }, setItem: () => {} });
    expect(listCharacters()).toEqual([]);
    expect(getCharacter("k")).toBeNull();
  });
});

describe("share links", () => {
  it("round-trips a character through a URL-safe hash, leaving the portrait out", () => {
    const c = { ...kael, name: "Kaël ✦ Ashford", details: { backstory: "Once a gladiator.", portrait: "data:image/png;base64," + "A".repeat(5000) } };
    const link = shareLink(c, "https://example.test");
    const [base, hash] = link.split("#");
    expect(base).toBe("https://example.test/characters/share");
    expect(hash).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(link.length).toBeLessThan(5000);
    const back = readShareHash(`#${hash}`)!;
    expect(back.name).toBe("Kaël ✦ Ashford");
    expect(back.details).toEqual({ backstory: "Once a gladiator." });
    expect(back.classes).toEqual(kael.classes);
  });

  it("returns null for a damaged hash", () => {
    expect(readShareHash("#%%%")).toBeNull();
    expect(readShareHash("#" + btoa("not json"))).toBeNull();
  });
});
