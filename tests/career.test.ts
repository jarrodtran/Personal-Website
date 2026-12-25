import { describe, expect, it } from "vitest";
import { resume } from "@/content/resume";
import { careerSpan } from "@/lib/career";

const now = new Date(2026, 11, 25);

describe("career line", () => {
  it("places every stop on one axis, sized by its dates", () => {
    const { stops, years } = careerSpan(resume.roles, now);
    expect(stops).toHaveLength(resume.roles.length);
    expect(stops.at(-1)?.left).toBe(0);
    expect(stops[0].left + stops[0].width).toBeCloseTo(100, 0);
    for (const { name, left, width } of stops) {
      expect(width, name).toBeGreaterThan(0);
      expect(left + width, name).toBeLessThanOrEqual(100.1);
    }
    const lefts = years.map(({ left }) => left);
    expect(lefts).toEqual([...lefts].sort((a, b) => a - b));
  });

  it("rejects a date it cannot read instead of drawing it wrong", () => {
    const [role] = resume.roles;
    expect(() =>
      careerSpan([{ ...role, dates: "Summer 2020 to Present" }], now),
    ).toThrow(/Not a résumé month/);
  });
});
