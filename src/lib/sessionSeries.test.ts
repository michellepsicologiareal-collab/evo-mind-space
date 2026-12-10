import { describe, expect, it } from "vitest";
import { groupSessionSeries, sessionSeriesFor } from "./sessionSeries";

const series = (prefix: string, dates: string[], marker = "Pgto por sessão") => dates.map((date, i) => ({
  id: `${prefix}-${i + 1}`, scheduled_at: `${date}T11:00:00Z`, patient: { id: "patient" },
  notes: `Plano 4 sessões (${i + 1}/4) — ${marker}`, price: 110, payment_status: "pending", status: "scheduled",
}));

describe("cross-month treatment plan billing", () => {
  it("includes two December and two January sessions in the same charge", () => {
    const rows = series("michele", ["2026-12-11", "2026-12-18", "2027-01-08", "2027-01-15"]);
    const target = sessionSeriesFor(rows, "michele-1");
    expect(target.map((row) => row.id)).toEqual(["michele-1", "michele-2", "michele-3", "michele-4"]);
    expect(target.reduce((sum, row) => sum + row.price, 0)).toBe(440);
    expect(sessionSeriesFor(rows, "michele-4")).toEqual(target);
  });
  it("does not merge another four-session legacy plan", () => {
    const prior = series("prior", ["2026-11-06", "2026-11-13", "2026-11-20", "2026-11-27"]);
    const current = series("current", ["2026-12-11", "2026-12-18", "2027-01-08", "2027-01-15"]);
    expect(groupSessionSeries([...prior, ...current])).toHaveLength(2);
    expect(sessionSeriesFor([...prior, ...current], "current-3")).toEqual(current);
  });
  it("keeps identified packages separate even when dates overlap", () => {
    const dates = ["2026-12-11", "2026-12-18", "2027-01-08", "2027-01-15"];
    const first = series("first", dates, "Pgto único [abcdef12]");
    const second = series("second", dates, "Pgto único [abcdef34]");
    expect(sessionSeriesFor([...first, ...second], "first-1")).toEqual(first);
  });
});