import { describe, expect, it } from "vitest";
import { abilityMod } from "@/lib/rules/sheet";

describe("abilityMod", () => {
  it("follows the 5e table, rounding down for odd and low scores", () => {
    const table: [number, number][] = [[1, -5], [2, -4], [3, -4], [8, -1], [9, -1], [10, 0], [11, 0], [12, 1], [15, 2], [20, 5], [30, 10]];
    for (const [score, mod] of table) expect(abilityMod(score), `score ${score}`).toBe(mod);
  });
});
