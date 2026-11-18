import { describe, expect, it } from "vitest";
import { abilityMod, deriveSheet, explain, explained, formatDamage, totalLevel } from "@/lib/rules/sheet";
import { fixtures, kael } from "../fixtures/characters";

describe("abilityMod", () => {
  it("follows the 5e table, rounding down for odd and low scores", () => {
    const table: [number, number][] = [[1, -5], [2, -4], [3, -4], [8, -1], [9, -1], [10, 0], [11, 0], [12, 1], [15, 2], [20, 5], [30, 10]];
    for (const [score, mod] of table) expect(abilityMod(score), `score ${score}`).toBe(mod);
  });
});

describe("tooltip and damage formatting", () => {
  it("explained() sums its parts and explain() signs every term", () => {
    const e = explained([{ label: "Strength", value: 4 }, { label: "proficiency", value: 2 }, { label: "Heavy armor", value: -1 }]);
    expect(e.value).toBe(5);
    expect(explain(e)).toBe("+5 = +4 Strength + +2 proficiency + -1 Heavy armor");
    expect(explain(explained([{ label: "Dexterity", value: -2 }]))).toBe("-2 = -2 Dexterity");
    expect(explained([]).value).toBe(0);
  });

  it("formatDamage() hides a zero bonus and signs the rest", () => {
    expect(formatDamage("2d6", 0)).toBe("2d6");
    expect(formatDamage("1d8", 3)).toBe("1d8+3");
    expect(formatDamage("1d4", -1)).toBe("1d4-1");
  });
});

describe("totalLevel", () => {
  it("adds every class, and proficiency follows the total, not one class", () => {
    const multi = fixtures.find((f) => f.name === "Paladin 5 / Sorcerer 3")!.character;
    expect(totalLevel(multi)).toBe(8);
    expect(deriveSheet(multi).proficiency.value).toBe(3);
    expect(totalLevel(kael)).toBe(4);
    expect(totalLevel({ ...kael, classes: [] })).toBe(0);
  });
});
