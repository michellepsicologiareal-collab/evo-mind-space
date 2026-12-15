import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { ClipboardList, Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { AttendanceStatementButton } from "./AttendanceStatementButton";
import { buildAttendanceStatement } from "@/lib/attendanceStatement";
import { loadPatientAttendanceHistory } from "@/lib/patientAttendanceHistory";

const money = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const statusLabels: Record<string, string> = { scheduled: "Agendada", confirmed: "Confirmada", completed: "Realizada", cancelled: "Cancelada", no_show: "Falta", rescheduled: "Remarcada" };

export function PatientAttendanceSummary({ patientId, patientName }: { patientId: string; patientName: string }) {
  const { user } = useAuth();
  const history = useQuery({
    queryKey: ["patient-attendance-history", user?.id, patientId],
    queryFn: () => loadPatientAttendanceHistory(user!.id, patientId),
    enabled: !!user,
  });
  if (history.isPending) return <div role="status" className="flex items-center gap-2 rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Carregando resumo e extrato…</div>;
  if (history.isError) return <div role="alert" className="rounded-2xl border border-border bg-card p-6"><p className="mb-3 text-sm">Não foi possível carregar o resumo das sessões e o extrato.</p><Button variant="outline" size="sm" onClick={() => history.refetch()}>Tentar novamente</Button></div>;
  const statement = buildAttendanceStatement(history.data);
  const valid = statement.rows.filter((row) => row.status !== "cancelled");
  const counts = [
    ["Total de sessões", statement.rows.length],
    ["Realizadas", statement.finance.completed],
    ["Sessões pagas", valid.filter((row) => row.payment_status === "paid").length],
    ["Sessões pendentes", valid.filter((row) => row.payment_status === "pending").length],
  ] as const;

  return <section aria-label="Resumo de sessões e extrato" className="space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h3 className="flex items-center gap-2 font-display text-lg font-semibold"><ClipboardList className="h-5 w-5 text-primary" /> Resumo de sessões</h3><p className="mt-1 text-sm text-muted-foreground">Todo o histórico de atendimento deste paciente.</p></div>
      <AttendanceStatementButton patientId={patientId} patientName={patientName} sessions={history.data} />
    </div>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {counts.map(([label, count]) => <div key={label} className="rounded-2xl border border-border bg-card p-4"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-2 text-2xl font-semibold tabular-nums">{count}</p></div>)}
    </div>
    <div className="rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="grid gap-4 sm:grid-cols-3">
        {[["Total do atendimento", statement.total], ["Total pago", statement.finance.paid], ["Total pendente", statement.pending]].map(([label, value]) => <div key={label}><p className="text-sm text-muted-foreground">{label}</p><p className="mt-1 text-xl font-semibold tabular-nums">{money(Number(value))}</p></div>)}
      </div>
      <p className="mt-4 border-t border-border pt-3 text-sm leading-relaxed text-muted-foreground">Em aberto: {money(statement.finance.pending)} · Previsto avulso futuro: {money(statement.finance.forecast)}. O total pendente inclui sessões futuras. Canceladas não entram nos valores.</p>
    </div>
    <div className="space-y-3">
      <h3 className="font-display text-lg font-semibold">Extrato de atendimento</h3>
      <p className="text-sm text-muted-foreground">Planos separados e sessões avulsas, com datas, valores e situação do pagamento.</p>
      {!statement.rows.length && <p className="rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground">As sessões e os planos aparecerão aqui assim que forem cadastrados.</p>}
      {statement.groups.map((group) => <details key={group.title} open className="overflow-hidden rounded-2xl border border-border bg-card">
        <summary className="cursor-pointer px-4 py-4 text-sm font-semibold sm:px-5">{group.title} · {group.rows.length} {group.rows.length === 1 ? "sessão" : "sessões"}</summary>
        <div className="divide-y divide-border border-t border-border">
          {group.rows.map((row) => <div key={row.id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-4 sm:px-5">
            <div className="min-w-0 space-y-1">
              <p className="text-sm font-medium">{format(new Date(row.scheduled_at), "dd/MM/yyyy · EEEE", { locale: ptBR })}</p>
              <p className="text-sm text-muted-foreground">{statusLabels[row.status] ?? row.status}{row.notes?.match(/\(\d+\/\d+\)/)?.[0] ? ` · Sessão ${row.notes.match(/\(\d+\/\d+\)/)![0]}` : ""}</p>
              <p className="text-xs leading-relaxed text-muted-foreground">{[row.paid_at ? `Pago em ${format(new Date(row.paid_at), "dd/MM/yyyy")}` : row.payment_due_date ? `Vencimento: ${row.payment_due_date.split("-").reverse().join("/")}` : null, row.payment_method ? { pix: "PIX", card: "Cartão", cash: "Dinheiro" }[row.payment_method] : null].filter(Boolean).join(" · ")}</p>
            </div>
            <div className="space-y-2 text-right"><p className="text-sm font-semibold tabular-nums">{money(Number(row.price ?? 0))}</p><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${row.status === "cancelled" ? "bg-muted text-muted-foreground" : row.payment_status === "paid" ? "bg-teal-50 text-teal-700 dark:bg-teal-950 dark:text-teal-300" : "bg-orange-50 text-orange-800 dark:bg-orange-950 dark:text-orange-300"}`}>{row.status === "cancelled" ? "Cancelada" : row.payment_status === "paid" ? "Pago" : "Pendente"}</span></div>
          </div>)}
        </div>
      </details>)}
    </div>
  </section>;
}