import { describe, it, expect } from "vitest";
import {
  formatDuration,
  getQuotaForecast,
  getQuotaPeriodMs,
} from "@/app/(dashboard)/dashboard/usage/components/ProviderLimits/utils.js";

const MIN = 60000;
const DAY = 1440 * MIN;
const now = Date.parse("2026-01-10T00:00:00Z");

// Quota rows carry % remaining; 69% used of a 7d window, 5d 5h 24m elapsed.
const elapsed = 5 * DAY + 5 * 60 * MIN + 24 * MIN;
const weekly = {
  name: "weekly (7d)",
  used: 69,
  total: 100,
  remaining: 31,
  resetAt: new Date(now + 7 * DAY - elapsed).toISOString(),
};

describe("quota forecast", () => {
  it("derives the window length from the row name or windowStart", () => {
    expect(getQuotaPeriodMs({ name: "session (5h)" })).toBe(5 * 60 * MIN);
    expect(getQuotaPeriodMs({ name: "Weekly" })).toBe(7 * DAY);
    expect(getQuotaPeriodMs({ name: "Balance (USD)" })).toBeNull();
    expect(
      getQuotaPeriodMs({ name: "x", windowStart: "2026-01-01T00:00:00Z", resetAt: "2026-01-02T00:00:00Z" }),
    ).toBe(DAY);
  });

  it("computes the linear forecast", () => {
    const f = getQuotaForecast(weekly, now);
    expect(f.used).toBe(69);
    expect(f.remaining).toBe(31);
    expect(f.expected).toBeCloseTo(74.64, 2);
    expect(f.status).toBe("slow");
    expect(f.ratePerDay).toBeCloseTo(13.21, 2);
    expect(f.projected).toBeCloseTo(92.44, 2);
    expect(formatDuration(f.fullAtMs)).toBe("7d 13h 44m");
    expect(f.fullBeforeReset).toBe(false);
  });

  it("classifies ON TRACK and TOO FAST with a 5pp band", () => {
    expect(getQuotaForecast({ ...weekly, remaining: 26 }, now).status).toBe("on-track");
    expect(getQuotaForecast({ ...weekly, remaining: 20 }, now).status).toBe("fast");
  });

  it("handles zero usage, missing reset and unknown windows", () => {
    const zero = getQuotaForecast({ ...weekly, remaining: 100 }, now);
    expect(zero.ratePerDay).toBe(0);
    expect(zero.fullAtMs).toBeNull();
    expect(zero.projected).toBe(0);
    expect(getQuotaForecast({ ...weekly, resetAt: null }, now)).toBeNull();
    expect(getQuotaForecast({ ...weekly, name: "credits" }, now)).toBeNull();
    expect(getQuotaForecast({ ...weekly, unlimited: true }, now)).toBeNull();
  });
});
