import { jsPDF } from "jspdf";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import logo from "@/assets/logo-psireal.png";
import { buildAttendanceStatement } from "./attendanceStatement";
import type { PatientFinanceSession } from "./patientFinance";

const money = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const labels: Record<string, string> = { scheduled: "Agendada", confirmed: "Confirmada", completed: "Realizada", cancelled: "Cancelada", no_show: "Falta", rescheduled: "Remarcada" };

export async function createAttendanceStatementPdf(name: string, sessions: PatientFinanceSession[]) {
  const statement = buildAttendanceStatement(sessions);
  const image = new Image();
  image.src = logo;
  await image.decode();
  const doc = new jsPDF();
  doc.setProperties({ title: `Extrato de atendimento - ${name}`, author: "PsiReal" });
  let y = 20;
  const text = (value: string, x: number, size = 10, bold = false) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.text(value, x, y);
  };
  const header = () => {
    doc.addImage(image, "PNG", 16, 12, 12, 12);
    y = 21; text("PsiReal | Extrato de atendimento", 32, 15, true);
    y = 31;
    doc.setFontSize(11);
    const names = doc.splitTextToSize(name, 176) as string[];
    doc.text(names, 16, y);
    y += names.length * 5 + 3;
    text(`Todo o histórico · Emitido em ${format(new Date(), "dd/MM/yyyy 'às' HH:mm")}`, 16, 9);
    y += 9;
  };
  const space = (needed: number) => { if (y + needed > 278) { doc.addPage(); header(); } };
  const tableHeader = () => {
    text("Data / dia", 16, 9, true); text("Atendimento", 67, 9, true);
    text("Pagamento", 106, 9, true); text("Valor", 173, 9, true);
    y += 3; doc.line(16, y, 194, y); y += 6;
  };
  header();
  text(`Total: ${money(statement.total)}   |   Pago: ${money(statement.finance.paid)}`, 16, 11, true);
  y += 7; text(`Pendente (inclui futuras): ${money(statement.pending)}`, 16, 11, true);
  y += 6; text(`Em aberto: ${money(statement.finance.pending)} · Previsto avulso futuro: ${money(statement.finance.forecast)}`, 16, 9);
  y += 6; text(`${statement.rows.length} sessões · Canceladas não entram nos totais.`, 16, 9);
  y += 10;
  if (!statement.rows.length) { text("Nenhuma sessão cadastrada.", 16); }
  for (const group of statement.groups) {
    space(40);
    const valid = group.rows.filter((s) => s.status !== "cancelled");
    const paid = valid.filter((s) => s.payment_status === "paid").reduce((sum, s) => sum + Number(s.price ?? 0), 0);
    const pending = valid.filter((s) => s.payment_status === "pending").reduce((sum, s) => sum + Number(s.price ?? 0), 0);
    text(`${group.title} · ${group.rows.length} sessões`, 16, 11, true);
    y += 6; text(`Pago: ${money(paid)} · Pendente: ${money(pending)} · Total: ${money(paid + pending)}`, 16, 9);
    y += 7; tableHeader();
    for (const s of group.rows) {
      if (y + 17 > 278) { doc.addPage(); header(); text(`${group.title} (continuação)`, 16, 11, true); y += 8; tableHeader(); }
      text(format(new Date(s.scheduled_at), "dd/MM/yyyy · EEE", { locale: ptBR }), 16, 9);
      text(labels[s.status] ?? s.status, 67, 9);
      text(s.status === "cancelled" ? "Cancelada" : s.payment_status === "paid" ? "Pago" : "Pendente", 106, 9);
      doc.text(money(Number(s.price ?? 0)), 194, y, { align: "right" });
      y += 5;
      const detail = [s.notes?.match(/\(\d+\/\d+\)/)?.[0], s.payment_method ? ({ pix: "PIX", card: "Cartão", cash: "Dinheiro" }[s.payment_method] ?? s.payment_method) : null, s.paid_at ? `Pago em ${format(new Date(s.paid_at), "dd/MM/yyyy")}` : s.payment_due_date ? `Vencimento: ${s.payment_due_date.split("-").reverse().join("/")}` : null].filter(Boolean).join(" · ");
      if (detail) text(detail, 16, 8);
      y += 8;
    }
    y += 5;
  }
  for (let i = 1; i <= doc.getNumberOfPages(); i++) {
    doc.setPage(i); y = 287;
    text("PsiReal · Extrato de atendimento", 16, 8);
    doc.text(`${i} / ${doc.getNumberOfPages()}`, 194, y, { align: "right" });
  }
  return doc.output("blob");
}
