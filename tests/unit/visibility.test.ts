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
