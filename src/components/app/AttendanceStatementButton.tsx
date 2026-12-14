import { useEffect, useState } from "react";
import { Download, FileDown, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { patientFinanceColumns, type PatientFinanceSession } from "@/lib/patientFinance";
import { createAttendanceStatementPdf } from "@/lib/attendanceStatementPdf";

export function AttendanceStatementButton({ patientId, patientName }: { patientId: string; patientName: string }) {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<Blob | null>(null);
  useEffect(() => { setFile(null); }, [patientId]);
  const filename = `extrato-atendimento-${patientName.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").toLowerCase()}.pdf`;
  const generate = async () => {
    if (!user || busy) return;
    setBusy(true);
    try {
      const rows: PatientFinanceSession[] = [];
      for (let offset = 0; ; offset += 500) {
        const { data, error } = await supabase.from("sessions").select(patientFinanceColumns)
          .eq("user_id", user.id).eq("patient_id", patientId).order("scheduled_at").order("id").range(offset, offset + 499);
        if (error) throw error;
        rows.push(...(data ?? []) as unknown as PatientFinanceSession[]);
        if ((data?.length ?? 0) < 500) break;
      }
      setFile(await createAttendanceStatementPdf(patientName, rows));
      toast.success("Extrato pronto para baixar.");
    } catch { toast.error("Não foi possível gerar o extrato. Tente novamente."); }
    finally { setBusy(false); }
  };
  const download = () => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
    setFile(null);
  };
  return <Button variant="accent" size="sm" className="max-w-full gap-2" disabled={busy || !user} onClick={file ? download : generate}>
    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : file ? <Download className="h-4 w-4" /> : <FileDown className="h-4 w-4" />}
    {busy ? "Gerando extrato…" : file ? "Baixar PDF" : "Gerar extrato PDF"}
  </Button>;
}
