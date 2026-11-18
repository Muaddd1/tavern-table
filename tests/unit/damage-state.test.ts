import { describe, expect, it } from "vitest";
import { adjustDamage } from "@/lib/rules/state";
import { deriveSheet } from "@/lib/rules/sheet";
import { kael } from "../fixtures/characters";

const sheet = { ...deriveSheet(kael), resistances: ["fire"] };

describe("adjustDamage", () => {
  it("halves resisted damage rounding down, doubles vulnerable, zeroes immune", () => {
    expect(adjustDamage(7, "fire", sheet)).toBe(3);
    expect(adjustDamage(7, "cold", sheet, [], ["cold"])).toBe(14);
    expect(adjustDamage(7, "poison", sheet, ["poison"])).toBe(0);
    expect(adjustDamage(7, "slashing", sheet)).toBe(7);
  });

  it("applies resistance before vulnerability, and immunity beats both", () => {
    expect(adjustDamage(7, "fire", sheet, [], ["fire"])).toBe(6);
    expect(adjustDamage(7, "fire", sheet, ["fire"], ["fire"])).toBe(0);
  });

  it("untyped damage ignores every list", () => {
    expect(adjustDamage(9, undefined, sheet, ["fire"], ["fire"])).toBe(9);
  });
});
