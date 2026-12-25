import { describe, expect, it } from "vitest";
import { groupSessionSeries, sessionSeriesFor, indexSessionSeries } from "./sessionSeries";
import { summarizePatientFinance } from "./patientFinance";

const series = (prefix: string, dates: string[], marker = "Pgto por sessão") => dates.map((date, i) => ({
  id: `${prefix}-${i + 1}`, scheduled_at: `${date}T11:00:00Z`, patient: { id: "patient" },
  notes: `Plano 4 sessões (${i + 1}/4) — ${marker}`, price: 110, payment_status: "pending", status: "scheduled",
}));

describe("cross-month treatment plan billing", () => {
  it("identifies all four recurring sessions without including a paid standalone session or changing monthly finances", () => {
    const plan = series("plan", ["2026-12-23", "2027-01-06", "2027-01-13", "2027-01-20"], "Pgto por sessão [f59b98ae]")
      .map((row, i) => ({ ...row, price: 100, status: i === 0 ? "completed" : "scheduled" }));
    const fresh = { ...plan[0], price: 95 };
    const standalone = { ...plan[0], id: "standalone", notes: null, price: 100, payment_status: "paid" };
    const index = indexSessionSeries(plan, [standalone, fresh]);
    expect(index.has(standalone.id)).toBe(false);
    expect(index.get(fresh.id)?.map((row) => row.id)).toEqual(plan.map((row) => row.id));
    expect(index.get(fresh.id)?.reduce((sum, row) => sum + row.price, 0)).toBe(395);
    expect(index.get(fresh.id)?.every((row) => row.notes?.includes("Pgto por sessão"))).toBe(true);
    expect(summarizePatientFinance([standalone, fresh] as any)).toMatchObject({ paid: 100, pending: 95, total: 195, forecast: 0 });
  });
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