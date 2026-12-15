import { supabase } from "@/integrations/supabase/client";
import { patientFinanceColumns, type PatientFinanceSession } from "./patientFinance";

export async function loadPatientAttendanceHistory(userId: string, patientId: string) {
  const rows: PatientFinanceSession[] = [];
  for (let offset = 0; ; ) {
    const { data, error } = await supabase.from("sessions").select(patientFinanceColumns)
      .eq("user_id", userId).eq("patient_id", patientId)
      .order("scheduled_at").order("id").range(offset, offset + 499);
    if (error) throw error;
    if (!data?.length) break;
    rows.push(...data as unknown as PatientFinanceSession[]);
    offset += data.length;
  }
  return rows;
}