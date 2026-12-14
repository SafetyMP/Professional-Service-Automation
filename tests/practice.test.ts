import { statSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { practice } from "@/app/case/plan/practice";
import register from "@/app/case/queue/register.json";

describe("technical explorer", () => {
  test.each(practice)("$title offers distinct examples with real sources and checks", (area) => {
    const before = structuredClone(register);
    const outputs = area.examples.map(([, rule]) => typeof rule === "function" ? rule() : rule);
    expect(area.examples.length).toBeGreaterThanOrEqual(2);
    expect(new Set(outputs).size).toBe(outputs.length);
    expect(area.code.length).toBeGreaterThan(0);
    expect(area.checks.length).toBeGreaterThan(0);
    for (const [, path] of [...area.code, ...area.checks]) {
      expect(path).not.toMatch(/(^\/|\.\.|#|:)/);
      expect(statSync(path).isFile()).toBe(true);
    }
    expect(register).toEqual(before);
  });

  test("schedule, contract and credit examples retain their independent boundaries", () => {
    const outcomes = practice.flatMap(area => area.examples.map(([, rule]) =>
      typeof rule === "function" ? rule() : rule));
    expect(outcomes).toEqual(expect.arrayContaining([
      "$12,100 scheduled · exceeds the contract by $100",
      "$8,000 billed · $2,500 unbilled · $3,500 margin",
      "$15,400 net issued · $1,000 above the corrected approval",
      "Earned 12802 cents",
    ]));
  });
});
