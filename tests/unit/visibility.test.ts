import { describe, expect, it } from "vitest";
import { visibleTo } from "@/lib/room/redact";
import type { RoomState, Token } from "@/lib/room/types";

const token = (id: string, x: number, extra: Partial<Token> = {}): Token => ({ id, name: id, x, y: 0, size: 1, conditions: [], color: "#fff", ...extra });
const hero = token("hero", 0, { memberId: "p1" });
const seen = (tokens: Token[], map: object = {}, viewer = "p1") =>
  visibleTo({ tokens, map: { fog: false, dark: false, revealed: [], walls: [], ...map } } as unknown as RoomState, viewer).map((t) => t.id);

describe("visibleTo", () => {
  it("never shows a hidden monster, but always shows party members", () => {
    const ally = token("ally", 9, { memberId: "p2", hidden: true });
    expect(seen([hero, ally, token("spy", 1, { hidden: true }), token("orc", 2)])).toEqual(["hero", "ally", "orc"]);
  });
});

describe("visibleTo with fog", () => {
  it("shows a monster only once its own square is revealed", () => {
    const orc = token("orc", 3);
    expect(seen([hero, orc], { fog: true })).toEqual(["hero"]);
    expect(seen([hero, orc], { fog: true, revealed: ["2,0"] })).toEqual(["hero"]);
    expect(seen([hero, orc], { fog: true, revealed: ["3,0"] })).toEqual(["hero", "orc"]);
  });
});

describe("visibleTo with walls", () => {
  const walls = [{ a: { x: 2, y: -5 }, b: { x: 2, y: 5 } }];
  const orc = token("orc", 4);

  it("hides a monster behind a wall from that player only", () => {
    const scout = token("scout", 6, { memberId: "p2" });
    expect(seen([hero, scout, orc], { walls })).not.toContain("orc");
    expect(seen([hero, scout, orc], { walls }, "p2")).toContain("orc");
  });

  it("lends the party's eyes to a player without a token", () => {
    expect(seen([hero, orc], { walls }, "watcher")).toEqual(["hero"]);
    expect(seen([hero, orc], {}, "watcher")).toEqual(["hero", "orc"]);
  });
});

describe("visibleTo in the dark", () => {
  const orc = token("orc", 6); // 30 ft away

  it("needs a light that reaches the monster", () => {
    expect(seen([hero, orc], { dark: true })).toEqual(["hero"]);
    expect(seen([{ ...hero, light: 25 }, orc], { dark: true })).toEqual(["hero"]);
    expect(seen([{ ...hero, light: 30 }, orc], { dark: true })).toEqual(["hero", "orc"]);
  });

  it("or darkvision that reaches it", () => {
    expect(seen([{ ...hero, darkvision: 25 }, orc], { dark: true })).toEqual(["hero"]);
    expect(seen([{ ...hero, darkvision: 60 }, orc], { dark: true })).toEqual(["hero", "orc"]);
  });
});
