import { describe, expect, it } from "vitest";
import { buildRange, formatClock, parseClock, resolveWindow } from "../src/lib/time.js";
import { isWeekendPricing } from "../src/domain/pricing.js";

describe("time helpers", () => {
  it("parses and formats clocks", () => {
    expect(parseClock("12:00 AM")).toBe(0);
    expect(parseClock("12:30 PM")).toBe(12 * 60 + 30);
    expect(parseClock("11:00 PM")).toBe(23 * 60);
    expect(formatClock(0)).toBe("12:00 AM");
    expect(formatClock(13 * 60 + 5)).toBe("1:05 PM");
  });

  it("treats a 12:00 AM exit as end of the same day", () => {
    const window = resolveWindow("9:00 AM", "12:00 AM");
    expect(window.exitNextDay).toBe(false);
  });

  it("marks overnight windows as next-day exits", () => {
    expect(resolveWindow("11:00 PM", "8:00 AM").exitNextDay).toBe(true);
  });

  it("builds ranges whose end is after the start", () => {
    const { startAt, endAt } = buildRange("2026-05-01", "11:00 PM", "8:00 AM", true);
    expect(endAt.getTime() - startAt.getTime()).toBe(9 * 3600_000);
  });
});

describe("weekend pricing", () => {
  const friday = "2026-10-09";
  const thursday = "2026-10-08";
  const saturday = "2026-10-10";
  const monday = "2026-10-05";

  it("classifies the weekend window", () => {
    expect(isWeekendPricing("morning", friday)).toBe(true);
    expect(isWeekendPricing("night", thursday)).toBe(true);
    expect(isWeekendPricing("morning", thursday)).toBe(false);
    expect(isWeekendPricing("morning", saturday)).toBe(true);
    expect(isWeekendPricing("night", saturday)).toBe(false);
    expect(isWeekendPricing("morning", monday)).toBe(false);
  });
});
