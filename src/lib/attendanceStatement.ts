import { groupSessionSeries } from "./sessionSeries";
import { summarizePatientFinance, type PatientFinanceSession } from "./patientFinance";

export function buildAttendanceStatement(sessions: PatientFinanceSession[]) {
  const rows = sessions.filter((s) => !s.is_expense).sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));
  const series = groupSessionSeries(rows);
  const grouped = new Set(series.flat().map((s) => s.id));
  const groups = series.map((list, i) => ({ title: `Plano de atendimento ${i + 1}`, rows: list }));
  const singles = rows.filter((s) => !grouped.has(s.id));
  if (singles.length) groups.push({ title: "Sessões avulsas", rows: singles });
  const valid = rows.filter((s) => s.status !== "cancelled");
  const pending = valid.filter((s) => s.payment_status === "pending").reduce((sum, s) => sum + Number(s.price ?? 0), 0);
  const finance = summarizePatientFinance(rows);
  return { rows, groups, finance, pending, total: finance.paid + pending };
}
