import { describe, expect, it } from "vitest";
import { buildAttendanceStatement } from "./attendanceStatement";
import type { PatientFinanceSession } from "./patientFinance";

const row = (id: string, date: string, index: number, extra: Partial<PatientFinanceSession> = {}): PatientFinanceSession => ({
  id, scheduled_at: date, notes: `Plano 4 sessões (${index}/4) — Pgto por sessão`, price: 110,
  status: "scheduled", payment_status: "pending", payment_method: null, payment_reference: null,
  receita_saude_status: null, paid_at: null, session_type: "clinical", billing_sent_at: null,
  payment_due_date: null, patient: { id: "patient", full_name: "Paciente teste" }, service: null, ...extra,
});
describe("attendance statement", () => {
  it("includes all four sessions across months without merging separate plans", () => {
    const dates = ["2026-12-18", "2026-12-25", "2027-01-08", "2027-01-15"];
    const rows = dates.map((date, i) => row(`a${i}`, date, i + 1));
    const next = dates.map((_, i) => row(`b${i}`, `2027-02-${String(i + 1).padStart(2, "0")}`, i + 1));
    const statement = buildAttendanceStatement([...rows, ...next]);
    expect(statement.groups.map((g) => g.rows.length)).toEqual([4, 4]);
    expect(statement.groups[0].rows.map((s) => s.scheduled_at)).toEqual(dates);
    expect(statement.total).toBe(880);
  });
  it("lists paid and pending sessions, excluding cancelled sessions and expenses from totals", () => {
    const statement = buildAttendanceStatement([
      row("paid", "2026-12-01", 1, { status: "completed", payment_status: "paid" }),
      row("pending", "2026-12-08", 2, { status: "completed" }),
      row("future", "2027-01-01", 3),
      row("cancelled", "2027-01-08", 4, { status: "cancelled" }),
      row("expense", "2027-01-09", 1, { is_expense: true }),
    ]);
    expect(statement.rows.map((s) => s.id)).toEqual(["paid", "pending", "future", "cancelled"]);
    expect(statement.finance).toMatchObject({ paid: 110, pending: 110, forecast: 110 });
    expect(statement.pending).toBe(220);
    expect(statement.total).toBe(330);
  });
});