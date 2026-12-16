import { RefreshButton } from "@/components/app/RefreshButton";
import { HelpCard } from "@/components/app/HelpCard";
import { useEffect, useState, useMemo, useCallback, useRef } from "react";
import { useIncrementalList } from "@/hooks/useIncrementalList";
import { cachedQuery, invalidateCache } from "@/lib/dataCache";
import { notifySessionDataChanged, SESSION_DATA_CHANGED_EVENT } from "@/lib/dataEvents";
import { useAutoRefresh } from "@/hooks/useAutoRefresh";
import { z } from "zod";
import { toast } from "sonner";
import {
  Plus, ChevronLeft, ChevronRight, Loader2, Calendar as CalendarIcon,
  Check, X, RotateCcw, Trash2, Link2, CheckCircle2, GraduationCap,
  MessageCircle, Pencil, Filter, Users, ArrowUpDown, User, DollarSign, FileText, Rows3,
  Video, MapPin, CalendarDays, CalendarRange, CalendarCheck, RefreshCw, ChevronDown, Bell,
  ClipboardList, HeartPulse, Target, AlertCircle, Wallet, NotebookPen, Save, Minimize2, Maximize2, Eye, History, ListChecks, Undo2,
} from "lucide-react";
import { SessionReadView } from "@/components/app/SessionReadView";
import { HomeworkPlanForm, type HomeworkPlanFormTask } from "@/components/app/HomeworkPlanForm";
import { PatientSessionsQuickView } from "@/components/app/PatientSessionsQuickView";
import { AttendanceStatementButton } from "@/components/app/AttendanceStatementButton";
import { TccRecords } from "@/components/app/TccRecords";
import {
  PersonalEventDialog, PersonalEventCard, usePersonalEvents, eventsForDay,
  type PersonalEvent,
} from "@/components/app/PersonalEvents";

import { SessionPlanningForm, type SessionPlanningValue, planningValueFromDb } from "@/components/app/SessionPlanningForm";
import {
  addDays, addWeeks, addMonths, format, isSameDay, isSameMonth,
  startOfWeek, startOfMonth, endOfMonth, parse, getDaysInMonth,
  getDay, subMonths
} from "date-fns";
import { ptBR } from "date-fns/locale";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { compactToken } from "@/lib/publicSessionToken";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { useUnsavedGuard } from "@/hooks/useUnsavedGuard";
import { UnsavedGuardDialog } from "@/components/app/UnsavedGuardDialog";
import { EmotionChips } from "@/components/app/EmotionChips";
import { TherapistActivation } from "@/components/app/TherapistActivation";
import { ClinicalV2Block, EMOTIONS_V2 } from "@/components/app/ClinicalV2Block";
import { useIsMobile } from "@/hooks/use-mobile";
import { preserveScroll, keepScroll } from "@/lib/preserveScroll";
import { PageIntro } from "@/components/app/PageIntro";
import { useSearchParams, Link, useNavigate } from "react-router-dom";
import { logWhatsAppMessage } from "@/lib/whatsappLog";
import { normalizePhoneForWhatsApp } from "@/utils/phoneNormalize";
import { WhatsAppNumberPreview } from "@/components/app/WhatsAppNumberPreview";
import { computeAgendaSummary } from "@/utils/agendaSummary";
import { computeBillingStatus, isPlanNotes, planGroupIdOf, renumberPlanNotes, type BillingInput } from "@/lib/billing";
import { BillingBadge } from "@/components/app/BillingBadge";
import { CalendarSkeleton, ListSkeleton, MetricSkeleton } from "@/components/app/Skeletons";

// Retorno exato para a Agenda (data/visão/filtros atuais) ao fechar o Registro de Sessão.
const agendaReturnParam = () =>
  `&from=${encodeURIComponent(window.location.pathname + window.location.search)}`;


type Status = "scheduled" | "completed" | "no_show" | "rescheduled" | "cancelled" | "confirmed";
type PaymentStatus = "pending" | "paid";
type SessionType = "clinical" | "supervision";

interface Session {
  id: string;
  patient_id: string | null;
  scheduled_at: string;
  duration_minutes: number;
  status: Status;
  price: number | null;
  notes: string | null;
  confirmation_token: string | null;
  confirmation_sent_at?: string | null;
  session_type: SessionType;
  discussed_patient_id: string | null;
  is_expense: boolean;
  payment_status: PaymentStatus;
  payment_method?: string | null;
  payment_reference?: string | null;
  patient_name?: string | null;
  discussed_patient_name?: string | null;
  service_id?: string | null;
  billing_sent_at?: string | null;
  payment_due_date?: string | null;
  modality?: string;
  meeting_link?: string | null;
}

interface Patient {
  id: string;
  full_name: string;
  session_price: number | null;
  phone: string | null;
  has_financial_responsible: boolean;
  financial_responsible_name: string | null;
  financial_responsible_phone: string | null;
  confirmation_to_responsible: boolean;
  homework_token?: string | null;
  clinic_address?: string | null;
  category?: string | null;
}

/** Etiqueta colorida: Atendimento clínico (verde-água) ou Supervisão (laranja). */
function SessionKindTag({ supervision, className }: { supervision: boolean; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold leading-5 whitespace-nowrap",
        supervision
          ? "bg-tag-supervision-soft text-tag-supervision border-tag-supervision/25"
          : "bg-tag-clinical-soft text-tag-clinical border-tag-clinical/25",
        className,
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", supervision ? "bg-tag-supervision" : "bg-tag-clinical")} aria-hidden />
      {supervision ? "Supervisão" : "Atendimento clínico"}
    </span>
  );
}

const isSupervisionKind = (svcName?: string | null, category?: string | null) =>
  category === "supervisao" || /supervis/i.test(svcName ?? "");

const isGenericKindName = (name?: string | null) =>
  !name || /^(atendimento cl[ií]nico|supervis[aã]o)$/i.test(name.trim());

interface Service {
  id: string;
  name: string;
  price: number;
  is_active: boolean;
}

/** Referência estável para dias sem sessões (evita re-render por nova array). */
const EMPTY_SESSIONS: Session[] = [];

type DayTimelineItem = {
  kind: "session" | "event";
  at: number;
  allDay: boolean;
  session: Session | null;
  event: PersonalEvent | null;
};



const sessionSchema = z
  .object({
    session_type: z.enum(["clinical", "supervision"]).default("clinical"),
    patient_id: z.string().optional(),
    discussed_patient_id: z.string().optional(),
    date: z.string().min(1, "Selecione a data"),
    time: z.string().min(1, "Selecione o horário"),
    duration_minutes: z.number().int().positive().max(480),
    price: z.string().optional(),
    notes: z.string().max(2000).optional(),
    payment_method: z.enum(["none", "pix", "card", "cash"]).default("none"),
    payment_reference: z.string().max(500).optional(),
    // v2 clinical fields
    wellbeing_score: z.string().optional(),
    wellbeing_source: z.enum(["", "patient_self_report", "professional_estimate"]).default(""),
    patient_context: z.string().max(4000).optional(),
    clinical_observation: z.string().max(4000).optional(),
    emotions: z.array(z.string()).default([]),
    attention_flag: z.enum(["not_assessed", "none", "watch", "urgent"]).default("not_assessed"),
  })
  .refine(
    (d) => d.session_type === "supervision" || (d.patient_id && d.patient_id.length > 0),
    { path: ["patient_id"], message: "Selecione um paciente" }
  )
  .refine(
    (d) =>
      !(d.payment_method === "pix" || d.payment_method === "card") ||
      (d.payment_reference?.trim().length ?? 0) > 0,
    { path: ["payment_reference"], message: "Informe a referência do pagamento." }
  )
  .refine(
    (d) => !d.wellbeing_score || !!d.wellbeing_source,
    { path: ["wellbeing_source"], message: "Indique se é autorrelato do paciente ou estimativa profissional." }
  );

const statusLabel: Record<Status, string> = {
  scheduled: "Agendada", confirmed: "Confirmada", completed: "Realizada",
  no_show: "Falta", rescheduled: "Remarcada", cancelled: "Cancelada",
};
const statusClass: Record<Status, string> = {
  scheduled:   "bg-sky-50 text-sky-700 border-sky-200",
  confirmed:   "bg-emerald-50 text-emerald-700 border-emerald-200",
  completed:   "bg-teal-50 text-teal-700 border-teal-200",
  no_show:     "bg-destructive/15 text-destructive border-destructive/30",
  rescheduled: "bg-amber-100 text-amber-800 border-amber-200",
  cancelled:   "bg-muted text-muted-foreground border-muted line-through",
};
const statusTextClass: Record<Status, string> = {
  scheduled:   "text-sky-700",
  confirmed:   "text-emerald-700",
  completed:   "text-teal-700",
  no_show:     "text-destructive",
  rescheduled: "text-amber-700",
  cancelled:   "text-muted-foreground line-through",
};
const statusIcon: Record<Status, typeof Check> = {
  scheduled:   CalendarDays,
  confirmed:   CheckCircle2,
  completed:   Check,
  no_show:     AlertCircle,
  rescheduled: RotateCcw,
  cancelled:   X,
};

const paymentStatusLabel: Record<PaymentStatus, string> = { pending: "Pendente", paid: "Pago" };
const paymentStatusClass: Record<PaymentStatus, string> = {
  pending: "bg-amber-50 text-amber-800 border-amber-200",
  paid:    "bg-green-100 text-green-800 border-green-200",
};
const paymentStatusIcon: Record<PaymentStatus, typeof Check> = {
  pending: Wallet,
  paid:    CheckCircle2,
};
const PILL_BASE = "inline-flex items-center text-[11px] font-display font-semibold px-2.5 py-0.5 rounded-[40px] border";
const PILL_COMPACT = "inline-flex items-center text-[10px] font-display font-semibold px-1.5 py-0.5 rounded-[40px] border whitespace-nowrap";
const ICON_TAG = "inline-flex items-center justify-center h-5 w-5 rounded-full shrink-0";

// Menu "Status do dia": aplica o mesmo status a todas as sessões de um dia específico.
const DayBulkStatusMenu = ({ targets, onPick }: { targets: Session[]; onPick: (st: Status) => void }) => {
  if (targets.length === 0) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="h-8 px-2.5 rounded-[40px] border-primary/30 text-primary hover:bg-accent/10 hover:text-accent font-display font-semibold text-xs shrink-0 gap-1.5">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Status<span className="hidden sm:inline"> do dia</span> ({targets.length})
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {(Object.keys(statusLabel) as Status[]).map((st) => (
          <DropdownMenuItem key={st} onClick={() => onPick(st)}>
            {statusLabel[st]}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

type ClinicalRecordPresence = {
  hasContent: boolean;
  summary: string;
  plan: string;
  updatedAt: number;
};

const trimmedText = (value: unknown) => (typeof value === "string" ? value.trim() : "");

const recordTime = (value: unknown) => {
  if (typeof value !== "string" || !value) return 0;
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? time : 0;
};

const latestRecordTime = (row: any) => Math.max(
  recordTime(row?.updated_at),
  recordTime(row?.created_at),
  recordTime(row?.recorded_at),
  recordTime(row?.session_date),
);

const sessionRecordPresence = (row: any): ClinicalRecordPresence => {
  const complaint = trimmedText(row?.chief_complaint);
  const plan = trimmedText(row?.next_session_plan);
  const observation = trimmedText(row?.clinical_observations);
  return {
    hasContent: Boolean(complaint || plan || observation),
    summary: observation || complaint,
    plan,
    updatedAt: latestRecordTime(row),
  };
};

const progressRecordPresence = (row: any): ClinicalRecordPresence => {
  const complaint = trimmedText(row?.patient_context);
  const observation = trimmedText(row?.clinical_observation);
  return {
    hasContent: Boolean(complaint || observation),
    summary: observation || complaint,
    plan: "",
    updatedAt: latestRecordTime(row),
  };
};

const setLatestPresence = (map: Map<string, ClinicalRecordPresence>, key: string, presence: ClinicalRecordPresence) => {
  const current = map.get(key);
  if (!current || presence.updatedAt >= current.updatedAt) map.set(key, presence);
};

const WEEKDAY_NAMES = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

const Agenda = () => {
  const { user } = useAuth();
  const [currentMonth, setCurrentMonth] = useState(() => startOfMonth(new Date()));
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }));
  const [sessions, setSessions] = useState<Session[]>([]);
  const navigate = useNavigate();
  const [planBySession, setPlanBySession] = useState<Map<string, string>>(new Map());
  const [homeworkSentBySession, setHomeworkSentBySession] = useState<Map<string, string>>(new Map());
  const [recordPlanBySession, setRecordPlanBySession] = useState<Map<string, string>>(new Map());
  const [progressPlanBySession, setProgressPlanBySession] = useState<Map<string, string>>(new Map());
  const [planningBySession, setPlanningBySession] = useState<Map<string, { objetivo: string; retomar: string; carried?: boolean }>>(new Map());

  const [summaryBySession, setSummaryBySession] = useState<Map<string, string>>(new Map());
  const [sessionRecordIds, setSessionRecordIds] = useState<Set<string>>(new Set());
  // Chaves compostas "patient_id|yyyy-MM-dd" para registros salvos sem session_id
  const [sessionRecordKeys, setSessionRecordKeys] = useState<Set<string>>(new Set());
  const [moodTodayPatients, setMoodTodayPatients] = useState<Set<string>>(new Set());
  // Humor do paciente por sessão (preenchido no registro/progresso)
  type SessionMood = { score: number; source: string | null; recordedAt: string };
  const [moodBySession, setMoodBySession] = useState<Map<string, SessionMood>>(new Map());
  const [rpdByPatient, setRpdByPatient] = useState<Map<string, number>>(new Map());
  const [rpdInviteByPatient, setRpdInviteByPatient] = useState<Map<string, number>>(new Map());
  const [patients, setPatients] = useState<Patient[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  // Compromissos pessoais (não vinculados a pacientes)
  const { events: personalEvents, reload: reloadPersonalEvents } = usePersonalEvents(user?.id);
  const [personalEventOpen, setPersonalEventOpen] = useState(false);
  const [editingPersonalEvent, setEditingPersonalEvent] = useState<PersonalEvent | null>(null);
  const openPersonalEvent = (ev: PersonalEvent | null) => { setEditingPersonalEvent(ev); setPersonalEventOpen(true); };

  const [pixKey, setPixKey] = useState("");
  const [psiName, setPsiName] = useState("");
  const [psiCrp, setPsiCrp] = useState("");
  const [clinicName, setClinicName] = useState("");
  const [clinicAddress, setClinicAddress] = useState("");
  const [presencialMessage, setPresencialMessage] = useState("");
  const [confirmPreview, setConfirmPreview] = useState<{
    sessionId: string;
    patientId: string | null;
    patientName: string;
    contentType: "meeting_link" | "clinic_address" | "none";
    contentValue: string;
    modality: "online" | "presencial";
    phone: string;
    message: string;
    original: string;
  } | null>(null);
  const [confirmHistory, setConfirmHistory] = useState<
    { id: string; modality: string; content_type: string; channel: string; created_at: string }[]
  >([]);
  // Confirmação visual do número final do WhatsApp antes de enviar (cobrança / link RPD)
  const [waSendConfirm, setWaSendConfirm] = useState<{
    title: string;
    patientName: string;
    patientId: string | null;
    useResponsiblePhone?: boolean;
    phone: string;
    message: string;
    onConfirm: (phone: string) => void | Promise<void>;
  } | null>(null);
  const [viewTab, setViewTab] = useState<string>("day");
  const [serviceFilter, setServiceFilter] = useState<string>("all");
  const [patientFilter, setPatientFilter] = useState<string>("all");
  const [reminderFilter, setReminderFilter] = useState<boolean>(false);
  const [billingFilter, setBillingFilter] = useState<boolean>(false);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [searchParams] = useSearchParams();
  const [isNavigating, setIsNavigating] = useState(false);
  const skipDateMonthSyncRef = useRef(false);
  const skipWeekSyncRef = useRef(false);
  const skipUrlWriteRef = useRef(false);


  const goToMonth = useCallback((date: Date) => {
    const month = startOfMonth(date);
    skipDateMonthSyncRef.current = true;
    skipWeekSyncRef.current = true;
    setIsNavigating(true);
    setCurrentMonth(month);
    setSelectedDate(month);
    setWeekStart(startOfWeek(month, { weekStartsOn: 1 }));
  }, []);

  const goToDate = useCallback((date: Date) => {
    skipDateMonthSyncRef.current = true;
    skipWeekSyncRef.current = true;
    setIsNavigating(true);
    setSelectedDate(date);
    setCurrentMonth(startOfMonth(date));
    setWeekStart(startOfWeek(date, { weekStartsOn: 1 }));
  }, []);

  const goToWeek = useCallback((date: Date) => {
    const nextWeekStart = startOfWeek(date, { weekStartsOn: 1 });
    skipDateMonthSyncRef.current = true;
    skipWeekSyncRef.current = true;
    setIsNavigating(true);
    setWeekStart(nextWeekStart);
    setSelectedDate(nextWeekStart);
    setCurrentMonth(startOfMonth(addDays(nextWeekStart, 3)));
  }, []);

  const resetToToday = useCallback(() => {
    // Limpa o filtro salvo e os parâmetros de data na URL,
    // voltando imediatamente para o dia de hoje.
    try { localStorage.removeItem("psireal_agenda_date"); } catch { /* ignore */ }
    const params = new URLSearchParams(window.location.search);
    params.delete("month");
    params.delete("date");
    const qs = params.toString();
    window.history.replaceState(
      window.history.state,
      "",
      window.location.pathname + (qs ? `?${qs}` : "") + window.location.hash
    );
    skipUrlWriteRef.current = true;
    goToDate(new Date());
  }, [goToDate]);


  // Debounce: clear navigation lock after transitions settle
  useEffect(() => {
    if (!isNavigating) return;
    const t = setTimeout(() => setIsNavigating(false), 500);
    return () => clearTimeout(t);
  }, [isNavigating]);

  // Seed patient/month/date/view from URL ONCE on mount. Subsequent URL writes are one-way
  // (state → URL) to avoid ping-pong loops between effects that watch searchParams.
  // Fallback: quando a URL não traz data/mês, restaura o último filtro salvo em localStorage,
  // para o psicólogo não perder o contexto ao recarregar ou voltar à Agenda.
  const urlSeededRef = useRef(false);
  useEffect(() => {
    if (urlSeededRef.current) return;
    urlSeededRef.current = true;
    const qp = searchParams.get("patient");
    if (qp) setPatientFilter(qp);
    const v = searchParams.get("view");
    if (v === "day" || v === "week" || v === "month") setViewTab(v);
    const d = searchParams.get("date");
    if (d) {
      const parsedDate = parse(d, "yyyy-MM-dd", new Date());
      if (!isNaN(parsedDate.getTime())) {
        goToDate(parsedDate);
        return;
      }
    }
    const m = searchParams.get("month");
    if (m) {
      const parsed = parse(m, "yyyy-MM", new Date());
      if (!isNaN(parsed.getTime()) && !isSameMonth(parsed, currentMonth)) {
        goToMonth(parsed);
      }
      return;
    }
    // Sem parâmetros na URL → tenta localStorage
    try {
      const saved = localStorage.getItem("psireal_agenda_date");
      if (saved) {
        const parsedSaved = parse(saved, "yyyy-MM-dd", new Date());
        if (!isNaN(parsedSaved.getTime())) goToDate(parsedSaved);
      }
    } catch { /* localStorage indisponível */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep ?patient=, ?month=, ?date= e ?view= em sincronia com o estado (escrita one-way).
  // Uses window.history directly to avoid re-triggering useSearchParams subscribers
  // and to keep this effect free of `searchParams` in its dependency array.
  useEffect(() => {
    if (!urlSeededRef.current) return;
    if (skipUrlWriteRef.current) {
      skipUrlWriteRef.current = false;
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const monthStr = format(currentMonth, "yyyy-MM");
    const dateStr = format(selectedDate, "yyyy-MM-dd");
    let changed = false;
    if ((params.get("patient") ?? "all") !== patientFilter) {
      if (patientFilter === "all") params.delete("patient");
      else params.set("patient", patientFilter);
      changed = true;
    }
    if (params.get("month") !== monthStr) {
      params.set("month", monthStr);
      changed = true;
    }
    if (params.get("date") !== dateStr) {
      params.set("date", dateStr);
      changed = true;
    }
    // Persiste a data selecionada para restaurar ao recarregar/voltar à Agenda
    try { localStorage.setItem("psireal_agenda_date", dateStr); } catch { /* ignore */ }
    if (params.get("view") !== viewTab) {
      params.set("view", viewTab);
      changed = true;
    }
    if (changed) {
      const qs = params.toString();
      window.history.replaceState(
        window.history.state,
        "",
        window.location.pathname + (qs ? `?${qs}` : "") + window.location.hash
      );
    }
  }, [patientFilter, currentMonth, selectedDate, viewTab]);


  // Pending
  const [pendingRecordsOpen, setPendingRecordsOpen] = useState(false);
  const [pendingPaymentsOpen, setPendingPaymentsOpen] = useState(false);
  // Modo compacto (mais atendimentos por tela)
  const [dense, setDense] = useState<boolean>(() => {
    try { return localStorage.getItem("psireal_agenda_dense") === "1"; } catch { return false; }
  });
  const toggleDense = () => setDense((v) => {
    const next = !v;
    try { localStorage.setItem("psireal_agenda_dense", next ? "1" : "0"); } catch { /* noop */ }
    return next;
  });
  const [pendingSessions, setPendingSessions] = useState<Session[]>([]);
  const [pendingPackageSessions, setPendingPackageSessions] = useState<Session[]>([]);
  const [loadingPending, setLoadingPending] = useState(true);
  const [pendingSort, setPendingSort] = useState<"date" | "patient">("date");
  const [paymentFilter, setPaymentFilter] = useState<"pending" | "paid" | "all">("pending");

  // New session dialog
  const [open, setOpen] = useState(false);
  const [newSessionExpanded, setNewSessionExpanded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [patientMonthCount, setPatientMonthCount] = useState<{ count: number; dates: string[] } | null>(null);
  const DRAFT_SESSION_KEY = "rascunho_nova_sessao";
  const newGuard = useUnsavedGuard();
  const [draftRestored, setDraftRestored] = useState(false);
  const emptySessionForm = {
    session_type: "clinical" as SessionType,
    patient_id: "", discussed_patient_id: "",
    date: format(new Date(), "yyyy-MM-dd"), time: "09:00",
    duration_minutes: 50, price: "", notes: "",
    payment_method: "none" as "none" | "pix" | "card" | "cash",
    payment_reference: "",
    // v2 clinical fields
    wellbeing_score: "" as string,
    wellbeing_source: "" as "" | "patient_self_report" | "professional_estimate",
    patient_context: "" as string,
    clinical_observation: "" as string,
    emotions: [] as string[],
    attention_flag: "not_assessed" as "not_assessed" | "none" | "watch" | "urgent",
    themes: [] as string[],
    engagement: null as number | null,
    private_notes: "" as string,
    recurrence: "single" as "single" | "recurring",
    recurrence_count: 4, recurrence_interval: "weekly" as "weekly" | "biweekly",
    payment_plan: "per_session" as "per_session" | "single_payment",
    custom_dates: {} as Record<number, string>,
    payment_due_date: "" as string,
    service_id: "" as string,
    modality: "presencial" as "presencial" | "online",
    meeting_link: "",
  };
  const [form, setFormRaw] = useState(emptySessionForm);
  const setForm: typeof setFormRaw = useCallback((v) => { newGuard.markDirty(); setFormRaw(v); }, [newGuard.markDirty]);

  // Auto-save draft to localStorage (only for new session)
  const draftSaveRef = useRef(false);
  useEffect(() => { draftSaveRef.current = open; }, [open]);
  useEffect(() => {
    if (!draftSaveRef.current) return;
    if (form.patient_id || form.notes || form.price) {
      try { localStorage.setItem(DRAFT_SESSION_KEY, JSON.stringify(form)); } catch {}
    }
  }, [form]);

  const clearSessionDraft = useCallback(() => {
    try { localStorage.removeItem(DRAFT_SESSION_KEY); } catch {}
    setDraftRestored(false);
  }, []);

  // Edit session
  const [editOpen, setEditOpen] = useState(false);
  const [editDatePickerOpen, setEditDatePickerOpen] = useState(false);
  const [editCalendarMonth, setEditCalendarMonth] = useState(new Date());
  const [editSessionId, setEditSessionId] = useState<string | null>(null);
  const [editReadOpen, setEditReadOpen] = useState(false);
  const [editSaving, setEditSaving] = useState(false);
  const editGuard = useUnsavedGuard();
  const [editForm, setEditFormRaw] = useState({
    status: "scheduled" as Status,
    payment_status: "pending" as PaymentStatus,
    payment_method: "none" as "none" | "pix" | "card" | "cash",
    payment_reference: "", price: "", notes: "",
    duration_minutes: 50,
    // v2 clinical fields
    wellbeing_score: "" as string,
    wellbeing_source: "" as "" | "patient_self_report" | "professional_estimate",
    patient_context: "" as string,
    clinical_observation: "" as string,
    emotions: [] as string[],
    attention_flag: "not_assessed" as "not_assessed" | "none" | "watch" | "urgent",
    themes: [] as string[],
    engagement: null as number | null,
    private_notes: "" as string,
    // legacy read-only display
    legacy_mood: null as number | null,
    legacy_note: "" as string,
    data_model: "v2_structured" as "legacy_unclassified" | "v2_structured",
    session_type: "clinical" as SessionType,
    service_id: "" as string,
    recurrence: "single" as "single" | "recurring",
    recurrence_count: 4, recurrence_interval: "weekly" as "weekly" | "biweekly",
    payment_plan: "per_session" as "per_session" | "single_payment",
    date: "", time: "",
    modality: "presencial" as "presencial" | "online",
    meeting_link: "",
  });
  const setEditForm: typeof setEditFormRaw = useCallback((v) => { editGuard.markDirty(); setEditFormRaw(v); }, [editGuard.markDirty]);
  const [editProgressId, setEditProgressId] = useState<string | null>(null);
  const [loadingEditProgress, setLoadingEditProgress] = useState(false);

  // Homework plan (Plano entre Sessões) linked to the current edited session
  const [homeworkOpen, setHomeworkOpen] = useState(false);
  const [homeworkFullscreen, setHomeworkFullscreen] = useState(true);
  const [homeworkLoading, setHomeworkLoading] = useState(false);
  const [homeworkTask, setHomeworkTask] = useState<HomeworkPlanFormTask | null>(null);
  const [homeworkExists, setHomeworkExists] = useState(false);

  // Preload homework task + planning state whenever the edit dialog opens.
  // This powers the INLINE HomeworkPlanForm and SessionPlanningForm inside the modal.
  useEffect(() => {
    let cancelled = false;
    if (!editOpen || !editSessionId) {
      setHomeworkExists(false);
      setHomeworkTask(null);
      setHomeworkPatientId(null);
      setHomeworkSessionId(null);
      setPlanningPatientId(null);
      setPlanningTargetSessionId(null);
      setPlanningExistingPlanId(null);
      setPlanningPlanGoals([]);
      setPlanningPlanTechniques([]);
      setPlanningValue({ next_scheduled_at: "", next_objetivo: "", next_retomar: "", next_meta_id: null, next_tecnicas: [], next_observacoes: "" });
      return;
    }
    const session = sessions.find((s) => s.id === editSessionId);
    if (!session?.patient_id) { setHomeworkExists(false); return; }
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || cancelled) return;
      const pid = session.patient_id!;
      // Homework linked to THIS session
      const { data: hw } = await supabase
        .from("homework_tasks")
        .select("*")
        .eq("user_id", user.id)
        .eq("patient_id", pid)
        .eq("session_id", session.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (cancelled) return;
      setHomeworkTask((hw as HomeworkPlanFormTask) ?? null);
      setHomeworkExists(Boolean(hw));
      setHomeworkPatientId(pid);
      setHomeworkSessionId(session.id);

      // Planning for the patient's NEXT future session (excluding the current one)
      const nowIso = new Date().toISOString();
      const { data: nextSess } = await supabase
        .from("sessions")
        .select("id, scheduled_at")
        .eq("user_id", user.id)
        .eq("patient_id", pid)
        .neq("id", session.id)
        .gte("scheduled_at", nowIso)
        .not("status", "in", "(cancelled,no_show)")
        .order("scheduled_at", { ascending: true })
        .limit(1)
        .maybeSingle();
      if (cancelled) return;
      const targetSessionId = nextSess?.id ?? null;
      const [goalsRes, techsRes, planRes] = await Promise.all([
        supabase.from("treatment_goals").select("id, descricao").eq("patient_id", pid).eq("user_id", user.id).order("ordem"),
        supabase.from("treatment_techniques").select("id, nome").eq("patient_id", pid).eq("user_id", user.id).order("created_at"),
        targetSessionId
          ? supabase.from("session_plans").select("*").eq("session_id", targetSessionId).maybeSingle()
          : Promise.resolve({ data: null } as any),
      ]);
      if (cancelled) return;
      setPlanningPatientId(pid);
      setPlanningTargetSessionId(targetSessionId);
      setPlanningExistingPlanId((planRes as any)?.data?.id ?? null);
      setPlanningPlanGoals((goalsRes.data || []) as any);
      setPlanningPlanTechniques((techsRes.data || []) as any);
      const existing = (planRes as any)?.data;
      setPlanningValue(planningValueFromDb({
        scheduled_at: nextSess?.scheduled_at ?? null,
        objetivo: existing?.objetivo ?? "",
        retomar: existing?.retomar ?? "",
        meta_id: existing?.meta_id ?? null,
        tecnicas: existing?.tecnicas ?? [],
        observacoes: existing?.observacoes ?? "",
      }));
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editOpen, editSessionId]);

  const openHomeworkForSession = async (overrideSession?: Session) => {
    const session = overrideSession ?? sessions.find((s) => s.id === editSessionId);
    if (!session?.id || !session.patient_id) {
      toast.error("Selecione uma sessão com paciente para criar o plano.");
      return;
    }
    setHomeworkLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setHomeworkLoading(false); return; }
    const { data, error } = await supabase
      .from("homework_tasks")
      .select("*")
      .eq("user_id", user.id)
      .eq("patient_id", session.patient_id)
      .eq("session_id", session.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    setHomeworkLoading(false);
    if (error) { toast.error("Erro ao carregar plano existente"); return; }
    setHomeworkTask((data as HomeworkPlanFormTask) ?? null);
    setHomeworkPatientId(session.patient_id);
    setHomeworkSessionId(session.id);
    setHomeworkOpen(true);
  };

  // Homework opener state (for card-triggered flows independent of edit modal)
  const [homeworkPatientId, setHomeworkPatientId] = useState<string | null>(null);
  const [homeworkSessionId, setHomeworkSessionId] = useState<string | null>(null);

  // ── Planejar próxima sessão — Sheet reutilizando SessionPlanningForm ──
  const [planningOpen, setPlanningOpen] = useState(false);
  const [planningSaving, setPlanningSaving] = useState(false);
  const [planningPatientId, setPlanningPatientId] = useState<string | null>(null);
  const [planningTargetSessionId, setPlanningTargetSessionId] = useState<string | null>(null);
  const [planningExistingPlanId, setPlanningExistingPlanId] = useState<string | null>(null);
  const [planningSavedAt, setPlanningSavedAt] = useState<Date | null>(null);
  const [planningPlanGoals, setPlanningPlanGoals] = useState<{ id: string; descricao: string }[]>([]);
  const [planningPlanTechniques, setPlanningPlanTechniques] = useState<{ id: string; nome: string }[]>([]);
  const [planningValue, setPlanningValue] = useState<SessionPlanningValue>({
    next_scheduled_at: "", next_objetivo: "", next_retomar: "", next_meta_id: null, next_tecnicas: [], next_observacoes: "",
  });

  const openPlanningForSession = async (session: Session) => {
    if (!session.patient_id) { toast.error("Sessão sem paciente vinculado"); return; }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const pid = session.patient_id;
    // Descobrir a próxima sessão FUTURA do paciente (ou usa a própria se ainda for futura)
    const nowIso = new Date().toISOString();
    const { data: nextSess } = await supabase
      .from("sessions")
      .select("id, scheduled_at")
      .eq("user_id", user.id)
      .eq("patient_id", pid)
      .gte("scheduled_at", nowIso)
      .not("status", "in", "(cancelled,no_show)")
      .order("scheduled_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    const targetSessionId = nextSess?.id ?? null;
    // Buscar plan goals/tecnicas + session_plan existente
    const [goalsRes, techsRes, planRes] = await Promise.all([
      supabase.from("treatment_goals").select("id, descricao").eq("patient_id", pid).eq("user_id", user.id).order("ordem"),
      supabase.from("treatment_techniques").select("id, nome").eq("patient_id", pid).eq("user_id", user.id).order("created_at"),
      targetSessionId
        ? supabase.from("session_plans").select("*").eq("session_id", targetSessionId).maybeSingle()
        // Sem próxima sessão agendada: recupera o último planejamento solto do paciente
        : supabase
            .from("session_plans")
            .select("*")
            .eq("user_id", user.id)
            .eq("patient_id", pid)
            .is("session_id", null)
            .order("updated_at", { ascending: false })
            .limit(1)
            .maybeSingle(),
    ]);
    setPlanningPatientId(pid);
    setPlanningTargetSessionId(targetSessionId);
    setPlanningExistingPlanId((planRes as any)?.data?.id ?? null);
    setPlanningPlanGoals((goalsRes.data || []) as any);
    setPlanningPlanTechniques((techsRes.data || []) as any);
    const existing = (planRes as any)?.data;
    setPlanningValue(planningValueFromDb({
      scheduled_at: nextSess?.scheduled_at ?? null,
      objetivo: existing?.objetivo ?? "",
      retomar: existing?.retomar ?? "",
      meta_id: existing?.meta_id ?? null,
      tecnicas: existing?.tecnicas ?? [],
      observacoes: existing?.observacoes ?? "",
    }));

    setPlanningOpen(true);
  };

  const savePlanningFromSheet = async (opts?: { silent?: boolean }) => {
    const silent = opts?.silent === true;
    if (!planningPatientId) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    setPlanningSaving(true);
    try {
      let targetSessionId = planningTargetSessionId;
      // Só cria/atualiza agendamento no salvamento explícito (nunca no autosave),
      // evitando criar um evento novo a cada digitação.
      if (planningValue.next_scheduled_at && !silent) {
        const iso = new Date(planningValue.next_scheduled_at).toISOString();
        if (targetSessionId) {
          await supabase.from("sessions").update({ scheduled_at: iso, status: "scheduled" })
            .eq("id", targetSessionId).eq("user_id", user.id);
        } else {
          const { data: created } = await supabase.from("sessions").insert({
            user_id: user.id, patient_id: planningPatientId, scheduled_at: iso,
            duration_minutes: 50, modality: "presencial", status: "scheduled", session_type: "clinical",
          }).select("id").single();
          if (created?.id) {
            targetSessionId = created.id;
            setPlanningTargetSessionId(created.id);
          }
        }
      }
      const payload = {
        user_id: user.id,
        patient_id: planningPatientId,
        session_id: targetSessionId,
        objetivo: planningValue.next_objetivo,
        retomar: planningValue.next_retomar,
        tecnicas: planningValue.next_tecnicas,
        observacoes: planningValue.next_observacoes,
        meta_id: planningValue.next_meta_id,
      };
      let planId = planningExistingPlanId;
      if (!planId) {
        // Reaproveita um planejamento já existente (com ou sem sessão vinculada)
        const q = supabase.from("session_plans").select("id").eq("user_id", user.id).eq("patient_id", planningPatientId);
        const { data: found } = targetSessionId
          ? await q.eq("session_id", targetSessionId).maybeSingle()
          : await q.is("session_id", null).order("updated_at", { ascending: false }).limit(1).maybeSingle();
        planId = found?.id ?? null;
      }
      if (planId) {
        const { error } = await supabase.from("session_plans").update(payload).eq("id", planId);
        if (error) throw error;
        setPlanningExistingPlanId(planId);
      } else {
        const { data: inserted, error } = await supabase.from("session_plans").insert(payload).select("id").single();
        if (error) throw error;
        if (inserted?.id) setPlanningExistingPlanId(inserted.id);
      }
      setPlanningSavedAt(new Date());
      if (!silent) {
        toast.success("Planejamento salvo");
        setPlanningOpen(false);
      }
    } catch (e) {
      console.error(e);
      if (!silent) toast.error("Erro ao salvar planejamento");
    } finally {
      setPlanningSaving(false);
    }
  };


  // Patient filter for pending list
  const [filterPatientId, setFilterPatientId] = useState<string>("all");

  // Delete confirmation modal
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteSessionId, setDeleteSessionId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Reschedule recurring modal
  const [rescheduleModalOpen, setRescheduleModalOpen] = useState(false);
  const [pendingEditEvent, setPendingEditEvent] = useState<React.FormEvent | null>(null);

  // Patient drawer
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerPatientId, setDrawerPatientId] = useState<string | null>(null);
  const [drawerTab, setDrawerTab] = useState("sessions");
  const [drawerPatientData, setDrawerPatientData] = useState<any>(null);
  const [drawerSessions, setDrawerSessions] = useState<any[]>([]);
  const [drawerLoadingSessions, setDrawerLoadingSessions] = useState(false);

  // ── Google Calendar sync ──
  const [gcalConnected, setGcalConnected] = useState(false);
  const [gcalLoading, setGcalLoading] = useState(false);

  const loadGcalStatus = useCallback(async () => {
    if (!user) return;
    try {
      const { data } = await supabase.functions.invoke("google-calendar-sync", { body: { action: "status" } });
      setGcalConnected(!!(data as any)?.connected);
    } catch { /* ignore */ }
  }, [user]);

  const connectGcal = async () => {
    setGcalLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("google-calendar-auth", { body: {} });
      if (error || !(data as any)?.url) { toast.error("Não foi possível iniciar a conexão com o Google"); return; }
      window.location.href = (data as any).url;
    } finally { setGcalLoading(false); }
  };

  const disconnectGcal = async () => {
    setGcalLoading(true);
    try {
      const { error } = await supabase.functions.invoke("google-calendar-sync", { body: { action: "disconnect" } });
      if (error) { toast.error("Erro ao desconectar"); return; }
      setGcalConnected(false);
      toast.success("Google Calendar desconectado");
    } finally { setGcalLoading(false); }
  };

  const syncSessionToGcal = useCallback(async (sessionId: string) => {
    if (!gcalConnected || !sessionId) return;
    try {
      const { data: s } = await supabase
        .from("sessions")
        .select("id, scheduled_at, duration_minutes, notes, patient:patients!sessions_patient_id_fkey(full_name)")
        .eq("id", sessionId)
        .maybeSingle();
      if (!s) return;
      await supabase.functions.invoke("google-calendar-sync", {
        body: {
          action: "sync",
          session: {
            id: (s as any).id,
            scheduled_at: (s as any).scheduled_at,
            duration_minutes: (s as any).duration_minutes,
            notes: (s as any).notes,
            patient_name: (s as any).patient?.full_name || "Sessão",
          },
        },
      });
    } catch (e) { console.error("gcal sync failed", e); }
  }, [gcalConnected]);

  const deleteSessionFromGcal = useCallback(async (sessionId: string) => {
    if (!gcalConnected || !sessionId) return;
    try {
      await supabase.functions.invoke("google-calendar-sync", {
        body: { action: "delete", session: { id: sessionId } },
      });
    } catch (e) { console.error("gcal delete failed", e); }
  }, [gcalConnected]);

  // ── Bulk sync: envia todas as sessões futuras não canceladas que ainda não têm evento no Google ──
  const [bulkSyncing, setBulkSyncing] = useState(false);
  const [bulkProgress, setBulkProgress] = useState<{ done: number; total: number } | null>(null);
  const syncAllExistingToGcal = useCallback(async () => {
    if (!user) return;
    if (!gcalConnected) { toast.error("Conecte o Google Calendar primeiro."); return; }
    setBulkSyncing(true);
    setBulkProgress({ done: 0, total: 0 });
    const tId = toast.loading("Buscando sessões para sincronizar...");
    try {
      const nowIso = new Date().toISOString();
      const { data: futureSessions, error: sErr } = await supabase
        .from("sessions")
        .select("id, scheduled_at, duration_minutes, notes, status, patient:patients!sessions_patient_id_fkey(full_name)")
        .eq("user_id", user.id)
        .gte("scheduled_at", nowIso)
        .not("status", "in", "(cancelled)")
        .order("scheduled_at", { ascending: true });
      if (sErr) throw sErr;

      const sessions = (futureSessions || []) as any[];
      if (sessions.length === 0) {
        toast.dismiss(tId);
        toast.info("Nenhuma sessão futura para sincronizar.");
        return;
      }

      const { data: existing } = await supabase
        .from("session_gcal_events")
        .select("session_id")
        .in("session_id", sessions.map((s) => s.id));
      const alreadySynced = new Set((existing || []).map((e: any) => e.session_id));

      const toSync = sessions.filter((s) => !alreadySynced.has(s.id));
      if (toSync.length === 0) {
        toast.dismiss(tId);
        toast.success("Todas as sessões futuras já estão sincronizadas.");
        return;
      }

      setBulkProgress({ done: 0, total: toSync.length });
      let ok = 0, fail = 0;
      for (let i = 0; i < toSync.length; i++) {
        const s = toSync[i];
        try {
          const { error: invErr } = await supabase.functions.invoke("google-calendar-sync", {
            body: {
              action: "sync",
              session: {
                id: s.id,
                scheduled_at: s.scheduled_at,
                duration_minutes: s.duration_minutes,
                notes: s.notes,
                patient_name: s.patient?.full_name || "Sessão",
              },
            },
          });
          if (invErr) fail++; else ok++;
        } catch { fail++; }
        setBulkProgress({ done: i + 1, total: toSync.length });
        toast.loading(`Sincronizando ${i + 1}/${toSync.length}...`, { id: tId });
      }
      toast.dismiss(tId);
      toast.success(`${ok} ${ok === 1 ? "sessão sincronizada" : "sessões sincronizadas"} com sucesso. ${fail} não foram sincronizadas.`);
    } catch (e: any) {
      toast.dismiss(tId);
      toast.error("Falha ao sincronizar sessões: " + (e?.message || "erro desconhecido"));
    } finally {
      setBulkSyncing(false);
      setBulkProgress(null);
    }
  }, [user, gcalConnected]);

  // Fetch pix key + gcal status + handle OAuth callback
  useEffect(() => {
    if (!user) return;
    cachedQuery(`profile:agenda:${user.id}`, async () =>
      await supabase.from("profiles").select("pix_key, full_name, crp, clinic_name, clinic_address, presencial_message").eq("id", user.id).single()
    ).then(({ data }) => {
      setPixKey(data?.pix_key || "");
      setPsiName(data?.full_name || "");
      setPsiCrp(data?.crp || "");
      setClinicName((data as any)?.clinic_name || "");
      setPresencialMessage((data as any)?.presencial_message || "");
      const addr = (data as any)?.clinic_address || "";
      if (addr) setClinicAddress(addr);
      else {
        supabase.from("contract_templates").select("professional_address").eq("user_id", user.id).limit(1).maybeSingle().then(({ data: ct }) => {
          setClinicAddress((ct as any)?.professional_address || "");
        });
      }
    });
    loadGcalStatus();

    const params = new URLSearchParams(window.location.search);
    const gcal = params.get("gcal");
    if (gcal === "connected") {
      toast.success("Google Calendar conectado! Suas sessões serão sincronizadas.");
      setGcalConnected(true);
      loadGcalStatus();
      params.delete("gcal");
      const qs = params.toString();
      window.history.replaceState({}, "", window.location.pathname + (qs ? `?${qs}` : ""));
    } else if (gcal === "error") {
      toast.error("Não foi possível conectar ao Google Calendar. Tente novamente.");
      params.delete("gcal");
      const qs = params.toString();
      window.history.replaceState({}, "", window.location.pathname + (qs ? `?${qs}` : ""));
    }
  }, [user, loadGcalStatus]);

  // ===== Cache por mês + pré-carregamento dos meses vizinhos =====
  // Mantém sessões/pendências de cada mês em memória para que a troca de
  // mês/dia seja instantânea (sem spinner) e atualiza em segundo plano.
  const monthCacheRef = useRef(new Map<string, { sessions?: Session[]; pending?: Session[]; pendingPackages?: Session[] }>());
  const prefetchedMonthsRef = useRef(new Set<string>());
  const monthKey = useCallback((d: Date) => `${user?.id ?? "anon"}:${format(d, "yyyy-MM")}`, [user?.id]);

  const SESSIONS_FULL_SELECT = "id, patient_id, scheduled_at, duration_minutes, status, price, notes, confirmation_token, confirmation_sent_at, session_type, discussed_patient_id, is_expense, payment_status, payment_method, payment_reference, service_id, billing_sent_at, payment_due_date, modality, meeting_link, patient:patients!sessions_patient_id_fkey(full_name), discussed_patient:patients!sessions_discussed_patient_id_fkey(full_name)";
  const SESSIONS_PENDING_SELECT = "id, patient_id, scheduled_at, duration_minutes, status, price, notes, confirmation_token, confirmation_sent_at, session_type, discussed_patient_id, is_expense, payment_status, payment_method, payment_reference, billing_sent_at, payment_due_date, modality, meeting_link, patient:patients!sessions_patient_id_fkey(full_name)";

  const fetchMonthSessions = useCallback(async (monthDate: Date): Promise<Session[] | null> => {
    if (!user) return null;
    const mStart = startOfMonth(monthDate);
    const mEnd = addDays(endOfMonth(monthDate), 1);
    const { data, error } = await supabase
      .from("sessions")
      .select(SESSIONS_FULL_SELECT)
      .eq("user_id", user.id)
      .neq("status", "cancelled")
      .gte("scheduled_at", mStart.toISOString())
      .lt("scheduled_at", mEnd.toISOString())
      .order("scheduled_at");
    if (error) return null;
    return (data ?? []).map((s: any) => ({
      ...s,
      patient_name: s.patient?.full_name ?? null,
      discussed_patient_name: s.discussed_patient?.full_name ?? null,
    })) as Session[];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const fetchPendingBundle = useCallback(async (monthDate: Date): Promise<{ pending: Session[]; pendingPackages: Session[] }> => {
    const empty = { pending: [] as Session[], pendingPackages: [] as Session[] };
    if (!user) return empty;
    const mStart = startOfMonth(monthDate).toISOString();
    const mEnd = endOfMonth(monthDate).toISOString();
    const { data } = await supabase
      .from("sessions")
      .select(SESSIONS_PENDING_SELECT)
      .eq("user_id", user.id)
      .eq("session_type", "clinical")
      .not("patient_id", "is", null)
      .not("status", "in", '("cancelled","no_show")')
      .gte("scheduled_at", mStart)
      .lte("scheduled_at", mEnd)
      .order("scheduled_at", { ascending: false })
      .limit(200);
    const pending = (data ?? []).map((s: any) => ({
      ...s, patient_name: s.patient?.full_name ?? null, discussed_patient_name: null,
    })) as Session[];
    const packagePatientIds = Array.from(new Set(pending.filter((s: any) => /(?:Pgto|Pagamento) [úu]nico/i.test(s.notes || "") && s.patient_id).map((s: any) => s.patient_id)));
    if (packagePatientIds.length === 0) return { pending, pendingPackages: [] };
    const { data: packageData } = await supabase
      .from("sessions")
      .select(SESSIONS_PENDING_SELECT)
      .eq("user_id", user.id)
      .eq("session_type", "clinical")
      .in("patient_id", packagePatientIds)
      .ilike("notes", "%Pgto%")
      .not("status", "in", '("cancelled","no_show")')
      .order("scheduled_at", { ascending: true })
      .limit(200);
    return {
      pending,
      pendingPackages: (packageData ?? []).map((s: any) => ({ ...s, patient_name: s.patient?.full_name ?? null, discussed_patient_name: null })) as Session[],
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // Pré-carrega mês anterior e próximo em segundo plano (uma única vez por mês)
  const prefetchAdjacentMonths = useCallback((monthDate: Date) => {
    if (!user) return;
    for (const d of [subMonths(monthDate, 1), addMonths(monthDate, 1)]) {
      const key = monthKey(d);
      if (prefetchedMonthsRef.current.has(key)) continue;
      prefetchedMonthsRef.current.add(key);
      void (async () => {
        const [sessions, bundle] = await Promise.all([fetchMonthSessions(d), fetchPendingBundle(d)]);
        if (sessions) {
          monthCacheRef.current.set(key, { sessions, ...bundle });
        } else {
          prefetchedMonthsRef.current.delete(key); // permite tentar de novo depois
        }
      })();
    }
  }, [user, monthKey, fetchMonthSessions, fetchPendingBundle]);

  // Load all sessions for the current month
  const load = async (silent = false) => {
    if (!user) return;
    const key = monthKey(currentMonth);
    const cached = monthCacheRef.current.get(key);
    if (cached?.sessions) {
      // Exibe o cache na hora e revalida em segundo plano (sem spinner)
      setSessions(cached.sessions);
      setLoading(false);
      silent = true;
    }
    if (!silent) setLoading(true);
    const [mapped, pRes, svRes] = await Promise.all([
      fetchMonthSessions(currentMonth),
      cachedQuery(`patients:agenda:${user.id}`, async () =>
        await supabase.from("patients").select("id, full_name, session_price, phone, has_financial_responsible, financial_responsible_name, financial_responsible_phone, confirmation_to_responsible, homework_token, clinic_address, category").eq("user_id", user.id).eq("is_active", true).order("full_name")
      ),
      cachedQuery(`services:agenda:${user.id}`, async () =>
        await (supabase as any).from("services").select("id, name, price, is_active").eq("user_id", user.id).eq("is_active", true).order("name")
      ),
    ]);
    if (mapped === null) {
      toast.error("Erro ao carregar sessões");
      if (!silent) setLoading(false);
      return;
    }
    setSessions(mapped);
    // Se a lista de pacientes falhar ao carregar, mantém a anterior em vez de esvaziar
    if (!pRes.error && pRes.data) setPatients(pRes.data as Patient[]);
    setServices((svRes.data as Service[]) ?? []);
    monthCacheRef.current.set(key, { ...monthCacheRef.current.get(key), sessions: mapped });
    prefetchAdjacentMonths(currentMonth);
    if (!silent) setLoading(false);
  };

  const loadPending = async (silent = false) => {
    if (!user) return;
    const key = monthKey(currentMonth);
    const cached = monthCacheRef.current.get(key);
    if (cached?.pending) {
      setPendingSessions(cached.pending);
      setPendingPackageSessions(cached.pendingPackages ?? []);
      setLoadingPending(false);
      silent = true;
    }
    if (!silent) setLoadingPending(true);
    const bundle = await fetchPendingBundle(currentMonth);
    setPendingSessions(bundle.pending);
    setPendingPackageSessions(bundle.pendingPackages);
    monthCacheRef.current.set(key, { ...monthCacheRef.current.get(key), ...bundle });
    if (!silent) setLoadingPending(false);
  };

  useEffect(() => { if (user) { load(); loadPending(); } }, [user, currentMonth]);

  useEffect(() => {
    const refreshChangedSessions = () => {
      monthCacheRef.current.clear();
      prefetchedMonthsRef.current.clear();
      void load(true);
      void loadPending(true);
    };
    window.addEventListener(SESSION_DATA_CHANGED_EVENT, refreshChangedSessions);
    return () => window.removeEventListener(SESSION_DATA_CHANGED_EVENT, refreshChangedSessions);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, currentMonth]);

  // Enriquece a agenda com dados existentes: registros feitos, combinado da sessão anterior e humor de hoje.
  // A chave abaixo evita refazer todas as consultas quando a lista volta igual do servidor.
  const sessionsKey = useMemo(() => sessions.map((s) => s.id).join(","), [sessions]);
  useEffect(() => {
    if (!user) return;
    const now = new Date();
    const from = new Date(now); from.setDate(from.getDate() - 90);
    const to = new Date(now); to.setDate(to.getDate() + 45);
    const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date(); todayEnd.setHours(23, 59, 59, 999);
    (async () => {
      const sessionIds = sessions.map((s) => s.id).filter(Boolean);
      const patientIdsForPlans = Array.from(new Set(sessions.map((s) => s.patient_id).filter(Boolean))) as string[];
      const [recs, moods, homework, progressPlans, plans, rpdRows, rpdInvites] = await Promise.all([
        supabase.from("session_records")
          .select("session_id, patient_id, session_date, next_session_plan, clinical_observations, chief_complaint, updated_at, created_at")
          .eq("user_id", user.id)
          .gte("session_date", from.toISOString().slice(0, 10))
          .lte("session_date", to.toISOString().slice(0, 10))
          .order("session_date", { ascending: false }),
        supabase.from("patient_progress")
          .select("patient_id, recorded_at")
          .eq("user_id", user.id)
          .gte("recorded_at", todayStart.toISOString())
          .lte("recorded_at", todayEnd.toISOString()),
        sessionIds.length
          ? supabase.from("homework_tasks")
              .select("session_id, weekly_goal, actions, sent_at")
              .eq("user_id", user.id)
              .in("session_id", sessionIds)
          : Promise.resolve({ data: [] as any[] }),
        sessionIds.length
          ? supabase.from("patient_progress")
              .select("session_id, clinical_observation, patient_context, wellbeing_score, mood_score, wellbeing_source, recorded_at, updated_at, created_at")
              .eq("user_id", user.id)
              .in("session_id", sessionIds)
              .order("recorded_at", { ascending: false })
          : Promise.resolve({ data: [] as any[] }),
        patientIdsForPlans.length
          ? supabase.from("session_plans")
              .select("session_id, patient_id, objetivo, retomar, updated_at, created_at")
              .eq("user_id", user.id)
              .in("patient_id", patientIdsForPlans)
              .order("updated_at", { ascending: false })
          : Promise.resolve({ data: [] as any[] }),
        supabase.from("tcc_records")
          .select("patient_id, created_at")
          .eq("user_id", user.id)
          .eq("filled_by", "patient")
          .gte("created_at", from.toISOString())
          .order("created_at", { ascending: false }),
        supabase.from("rpd_invites")
          .select("patient_id, created_at, revoked_at")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false }),
      ]);
      // Planejamento: o que foi escrito na sessão atual vira resumo no card da próxima sessão do paciente.
      const planRows = (plans.data ?? [])
        .map((p: any) => ({
          session_id: p.session_id as string | null,
          patient_id: p.patient_id as string | null,
          objetivo: typeof p.objetivo === "string" ? p.objetivo.trim() : "",
          retomar: typeof p.retomar === "string" ? p.retomar.trim() : "",
          at: new Date(p.updated_at ?? p.created_at ?? 0).getTime(),
        }))
        .filter((p) => p.objetivo || p.retomar);
      const planningMap = new Map<string, { objetivo: string; retomar: string; carried?: boolean }>();
      planRows.forEach((p) => {
        if (!p.session_id || planningMap.has(p.session_id)) return;
        planningMap.set(p.session_id, { objetivo: p.objetivo, retomar: p.retomar });
      });
      // Fallback: sessões futuras sem planejamento próprio herdam o último planejamento escrito antes delas.
      const plansByPatient = new Map<string, typeof planRows>();
      planRows.forEach((p) => {
        if (!p.patient_id) return;
        const arr = plansByPatient.get(p.patient_id) ?? [];
        arr.push(p);
        plansByPatient.set(p.patient_id, arr);
      });
      sessions.forEach((s) => {
        if (!s.patient_id || planningMap.has(s.id)) return;
        const scheduledMs = new Date(s.scheduled_at).getTime();
        const candidates = (plansByPatient.get(s.patient_id) ?? [])
          .filter((p) => p.session_id !== s.id && p.at <= scheduledMs)
          .sort((a, b) => b.at - a.at);
        const best = candidates[0];
        if (best) planningMap.set(s.id, { objetivo: best.objetivo, retomar: best.retomar, carried: true });
      });
      setPlanningBySession(planningMap);


      const recPlan = new Map<string, string>();
      const recIds = new Set<string>();
      const recKeys = new Set<string>();
      const summary = new Map<string, string>();
      const latestSessionRecords = new Map<string, ClinicalRecordPresence>();
      const latestSessionRecordKeys = new Map<string, ClinicalRecordPresence>();
      const latestProgressRecords = new Map<string, ClinicalRecordPresence>();
      (recs.data ?? []).forEach((r: any) => {
        const presence = sessionRecordPresence(r);
        if (r.session_id) setLatestPresence(latestSessionRecords, r.session_id, presence);
        if (r.patient_id && r.session_date) setLatestPresence(latestSessionRecordKeys, `${r.patient_id}|${r.session_date}`, presence);
      });
      const hwPlan = new Map<string, string>();
      const hwSent = new Map<string, string>();
      (homework.data ?? []).forEach((h: any) => {
        if (!h.session_id) return;
        if (h.sent_at && !hwSent.has(h.session_id)) hwSent.set(h.session_id, h.sent_at);
        const goal = typeof h.weekly_goal === "string" ? h.weekly_goal.trim() : "";
        if (goal) { if (!hwPlan.has(h.session_id)) hwPlan.set(h.session_id, goal); return; }
        const acts = Array.isArray(h.actions) ? h.actions : [];
        for (const a of acts) {
          const t = (a && (a.text ?? a.description ?? a.title ?? "")).toString().trim();
          if (t) { if (!hwPlan.has(h.session_id)) hwPlan.set(h.session_id, t); break; }
        }
      });
      const progPlan = new Map<string, string>();
      const moodMap = new Map<string, SessionMood>();
      (progressPlans.data ?? []).forEach((p: any) => {
        if (!p.session_id) return;
        setLatestPresence(latestProgressRecords, p.session_id, progressRecordPresence(p));
        const raw = p.wellbeing_score != null
          ? Number(p.wellbeing_score)
          : (p.mood_score != null ? Number(p.mood_score) * 2 : null);
        if (raw != null && !Number.isNaN(raw) && !moodMap.has(p.session_id)) {
          moodMap.set(p.session_id, {
            score: raw,
            source: p.wellbeing_score != null ? (p.wellbeing_source ?? null) : "legacy",
            recordedAt: p.recorded_at,
          });
        }
      });
      setMoodBySession(moodMap);
      const rpdMap = new Map<string, number>();
      (rpdRows.data ?? []).forEach((r: any) => {
        if (!r.patient_id || rpdMap.has(r.patient_id)) return;
        rpdMap.set(r.patient_id, new Date(r.created_at).getTime());
      });
      setRpdByPatient(rpdMap);
      const rpdInviteMap = new Map<string, number>();
      ((rpdInvites as any)?.data ?? []).forEach((r: any) => {
        if (!r.patient_id || rpdInviteMap.has(r.patient_id)) return;
        rpdInviteMap.set(r.patient_id, new Date(r.created_at).getTime());
      });
      setRpdInviteByPatient(rpdInviteMap);
      latestSessionRecords.forEach((presence, sessionId) => {
        if (!presence.hasContent) return;
        recIds.add(sessionId);
        if (presence.plan) recPlan.set(sessionId, presence.plan);
        if (presence.summary) summary.set(sessionId, presence.summary);
      });
      latestProgressRecords.forEach((presence, sessionId) => {
        if (!presence.hasContent) return;
        recIds.add(sessionId);
        if (presence.summary && !summary.has(sessionId)) summary.set(sessionId, presence.summary);
      });
      latestSessionRecordKeys.forEach((presence, key) => {
        if (presence.hasContent) recKeys.add(key);
      });
      setPlanBySession(hwPlan);
      setHomeworkSentBySession(hwSent);
      setRecordPlanBySession(recPlan);
      setProgressPlanBySession(progPlan);
      setSummaryBySession(summary);
      setSessionRecordIds(recIds);
      setSessionRecordKeys(recKeys);


      setMoodTodayPatients(new Set((moods.data ?? []).map((m: any) => m.patient_id)));
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, sessionsKey]);

  useAutoRefresh(() => { if (user) { load(true); loadPending(true); } }, { routePath: "/app/agenda" });

  // Patient month count for new session form
  useEffect(() => {
    if (!user || !form.patient_id || form.session_type !== "clinical" || !form.date) {
      setPatientMonthCount(null); return;
    }
    const selectedDate = new Date(form.date + "T12:00:00");
    const mStart = startOfMonth(selectedDate);
    const mEnd = endOfMonth(selectedDate);
    supabase
      .from("sessions").select("scheduled_at")
      .eq("user_id", user.id).eq("patient_id", form.patient_id).eq("session_type", "clinical")
      .gte("scheduled_at", mStart.toISOString()).lte("scheduled_at", mEnd.toISOString())
      .not("status", "eq", "cancelled").order("scheduled_at")
      .then(({ data }) => {
        const dates = (data ?? []).map((d: any) => format(new Date(d.scheduled_at), "dd/MM"));
        setPatientMonthCount({ count: dates.length, dates });
      });
  }, [user, form.patient_id, form.date, form.session_type]);

  const openNew = (date?: Date) => {
    setPatientMonthCount(null);
    let restored = false;
    try {
      const raw = localStorage.getItem(DRAFT_SESSION_KEY);
      if (raw) {
        const draft = JSON.parse(raw);
        if (draft.patient_id || draft.notes || draft.price) {
          setFormRaw({ ...emptySessionForm, ...draft, date: format(date ?? new Date(), "yyyy-MM-dd") });
          restored = true;
          setDraftRestored(true);
        }
      }
    } catch {}
    if (!restored) {
      setFormRaw({
        ...emptySessionForm,
        date: format(date ?? new Date(), "yyyy-MM-dd"),
      });
      setDraftRestored(false);
    }
    newGuard.resetDirty();
    setOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const parsed = sessionSchema.safeParse(form);
    if (!parsed.success) { toast.error(parsed.error.issues[0].message); return; }
    setSaving(true);
    const isSupervision = parsed.data.session_type === "supervision";
    const baseDate = parse(`${parsed.data.date} ${parsed.data.time}`, "yyyy-MM-dd HH:mm", new Date());
    const patient = patients.find((p) => p.id === parsed.data.patient_id);
    const unitPrice = parsed.data.price ? Number(parsed.data.price) : (isSupervision ? null : patient?.session_price ?? null);
    const ref = parsed.data.payment_reference?.trim() ?? "";
    const isRecurring = form.recurrence === "recurring" && form.recurrence_count > 1;
    const totalSessions = isRecurring ? form.recurrence_count : 1;
    const intervalDays = form.recurrence_interval === "biweekly" ? 14 : 7;

    const isSinglePayment = isRecurring && form.payment_plan === "single_payment";
    const groupId = isRecurring ? crypto.randomUUID().slice(0, 8) : null;

    const sessionsToInsert = [];
    for (let i = 0; i < totalSessions; i++) {
      const custom = isRecurring ? form.custom_dates?.[i] : undefined;
      const scheduledAt = custom
        ? parse(`${custom} ${parsed.data.time}`, "yyyy-MM-dd HH:mm", new Date())
        : addDays(baseDate, i * intervalDays);
      const planLabel = isRecurring
        ? `Plano ${totalSessions} sessões (${i + 1}/${totalSessions})${isSinglePayment ? ` — Pgto único [${groupId}]` : ` — Pgto por sessão [${groupId}]`}`
        : null;
      const noteText = [parsed.data.notes, planLabel].filter(Boolean).join("\n");

      // All sessions carry the unit price — the total is computed when displaying
      const sessionPrice = unitPrice;
      const sessionPaymentStatus = "pending";

      sessionsToInsert.push({
        user_id: user.id,
        patient_id: isSupervision ? null : (parsed.data.patient_id || null),
        scheduled_at: scheduledAt.toISOString(),
        duration_minutes: parsed.data.duration_minutes,
        price: sessionPrice,
        payment_status: sessionPaymentStatus,
        notes: noteText || null,
        payment_method: parsed.data.payment_method === "none" ? null : parsed.data.payment_method,
        payment_reference: ref.length > 0 ? ref : null,
        session_type: parsed.data.session_type,
        discussed_patient_id: isSupervision && parsed.data.discussed_patient_id ? parsed.data.discussed_patient_id : null,
        is_expense: isSupervision,
        service_id: form.service_id || null,
        modality: form.modality,
        meeting_link: form.modality === "online" && form.meeting_link.trim() ? form.meeting_link.trim() : null,
        payment_due_date: isRecurring
          ? (form.payment_due_date || format(scheduledAt, "yyyy-MM-dd"))
          : format(scheduledAt, "yyyy-MM-dd"),
      } as any);
    }

    const { data: created, error } = await supabase.from("sessions").insert(sessionsToInsert).select("id");
    if (error) { setSaving(false); toast.error("Erro ao agendar sessão"); return; }
    if (gcalConnected && created) {
      Promise.all(created.map((row: any) => syncSessionToGcal(row.id))).catch(() => {});
    }
    // O Plano entre Sessões NÃO é copiado: cada nova sessão começa em branco.



    // v2 clinical registration — only when patient session and something was filled
    const wbScore = parsed.data.wellbeing_score ? Number(parsed.data.wellbeing_score) : null;
    const wbValid = wbScore != null && wbScore >= 0 && wbScore <= 10 && !!parsed.data.wellbeing_source;
    const pCtx = parsed.data.patient_context?.trim() || null;
    const cObs = parsed.data.clinical_observation?.trim() || null;
    const emos = parsed.data.emotions ?? [];
    const attFlag = parsed.data.attention_flag ?? "not_assessed";
    const hasV2Content = wbValid || pCtx || cObs || emos.length > 0 || attFlag !== "not_assessed";
    if (!isSupervision && parsed.data.patient_id && hasV2Content) {
      const emotionsPayload = emos.length > 0
        ? emos.map((label) => ({ label, source: "clinician" }))
        : null;
      const attentionAssigned = attFlag !== "not_assessed";
      await supabase.from("patient_progress").insert({
        user_id: user.id,
        patient_id: parsed.data.patient_id,
        session_id: created?.[0]?.id ?? null,
        recorded_at: baseDate.toISOString(),
        wellbeing_score: wbValid ? wbScore : null,
        wellbeing_source: wbValid ? parsed.data.wellbeing_source : null,
        patient_context: pCtx,
        clinical_observation: cObs,
        emotions: emotionsPayload,
        attention_flag: attFlag,
        attention_set_by: attentionAssigned ? user.id : null,
        attention_set_at: attentionAssigned ? new Date().toISOString() : null,
        data_model: "v2_structured",
      } as any);
    }

    setSaving(false);
    notifySessionDataChanged();
    const totalValue = unitPrice ? unitPrice * totalSessions : 0;
    if (isRecurring) {
      const payLabel = form.payment_plan === "single_payment"
        ? `Pagamento único: R$ ${totalValue.toFixed(2)}`
        : `${totalSessions}x R$ ${(unitPrice ?? 0).toFixed(2)} = R$ ${totalValue.toFixed(2)}`;
      toast.success(`${totalSessions} sessões agendadas! ${payLabel}`);
    } else {
      toast.success("Sessão agendada");
    }
    clearSessionDraft();
    newGuard.resetDirty();
    keepScroll();
    setOpen(false);
    await preserveScroll(async () => { load(true); loadPending(true); });
  };

  // Feedback visual imediato do salvamento de status por sessão: saving → saved | error.
  const [statusSaveState, setStatusSaveState] = useState<Record<string, "saving" | "saved" | "error">>({});
  const statusSaveTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const setStatusSave = (id: string, state: "saving" | "saved" | "error" | null) => {
    setStatusSaveState((m) => {
      const next = { ...m };
      if (state === null) delete next[id]; else next[id] = state;
      return next;
    });
    if (statusSaveTimers.current[id]) clearTimeout(statusSaveTimers.current[id]);
    if (state === "saved" || state === "error") {
      statusSaveTimers.current[id] = setTimeout(() => setStatusSave(id, null), 2500);
    }
  };

  // Registra cada mudança de status no histórico da sessão (fire-and-forget).
  const logStatusChange = (sessionId: string, patientId: string | null, fromStatus: Status | null, toStatus: Status) => {
    if (!user) return;
    void supabase.from("session_status_logs").insert({
      user_id: user.id, session_id: sessionId, patient_id: patientId,
      from_status: fromStatus, to_status: toStatus,
    }).then(({ error }) => { if (error) console.warn("status log", error); });
  };

  // Histórico de status por sessão.
  const [historySession, setHistorySession] = useState<Session | null>(null);
  const [historyLogs, setHistoryLogs] = useState<{ id: string; from_status: string | null; to_status: string; changed_at: string }[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyPeriod, setHistoryPeriod] = useState<"all" | "7" | "30" | "90">("all");
  const openStatusHistory = async (s: Session) => {
    setHistorySession(s);
    setHistoryPeriod("all");
    setHistoryLoading(true);
    const { data } = await supabase.from("session_status_logs")
      .select("id, from_status, to_status, changed_at")
      .eq("session_id", s.id).order("changed_at", { ascending: false });
    setHistoryLogs(data ?? []);
    setHistoryLoading(false);
  };
  const historyFiltered = useMemo(() => {
    if (historyPeriod === "all") return historyLogs;
    const cutoff = Date.now() - Number(historyPeriod) * 24 * 60 * 60 * 1000;
    return historyLogs.filter((log) => new Date(log.changed_at).getTime() >= cutoff);
  }, [historyLogs, historyPeriod]);

  const updateStatus = async (id: string, status: Status) => {
    const prev = sessions;
    const target = sessions.find((x) => x.id === id);
    setSessions((list) => list.map((x) => (x.id === id ? { ...x, status } : x)));
    setStatusSave(id, "saving");
    const { error } = await supabase.from("sessions").update({ status }).eq("id", id);
    if (error) { setSessions(prev); setStatusSave(id, "error"); return toast.error("Erro ao atualizar"); }
    setStatusSave(id, "saved");
    if (target && target.status !== status) logStatusChange(id, target.patient_id, target.status, status);
    notifySessionDataChanged();
    if (status === "cancelled") { deleteSessionFromGcal(id); } else { syncSessionToGcal(id); }
    toast.success(`Marcada como ${statusLabel[status].toLowerCase()}`);
    await preserveScroll(async () => { load(true); loadPending(true); });
  };

  // Aplica o mesmo status a todas as sessões visíveis no período atual (dia/semana/mês).
  const [bulkPending, setBulkPending] = useState<{ targets: Session[]; status: Status; context?: string } | null>(null);
  const [bulkSaving, setBulkSaving] = useState(false);
  const updateStatusBulk = (targets: Session[], status: Status, context?: string) => {
    if (targets.length === 0) return;
    setBulkPending({ targets, status, context });
  };
  // Modo de seleção por dia: marca sessões individuais e aplica status em lote (com confirmação).
  const [selectDayKey, setSelectDayKey] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const toggleDaySelectMode = (dayKey: string, daySessions: Session[]) => {
    if (selectDayKey === dayKey) {
      setSelectDayKey(null);
      setSelectedIds(new Set());
    } else {
      setSelectDayKey(dayKey);
      // Ao entrar no modo, todas as sessões do dia começam selecionadas.
      setSelectedIds(new Set(daySessions.map((s) => s.id)));
    }
  };
  const toggleSessionSelected = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  // Guarda o status anterior de cada sessão da última alteração em lote, para permitir desfazer.
  type BulkUndoSnapshot = { id: string; patient_id: string; prev: Status; next: Status }[];
  const [lastBulkUndo, setLastBulkUndo] = useState<BulkUndoSnapshot | null>(null);
  const [undoSaving, setUndoSaving] = useState(false);
  const undoSavingRef = useRef(false);
  // Recebe o snapshot explicitamente (o aviso/toast passa o lote exato que acabou de ser aplicado),
  // evitando ler um estado desatualizado do render anterior.
  const undoLastBulk = async (snapshot?: BulkUndoSnapshot | null) => {
    const target = snapshot ?? lastBulkUndo;
    if (!target || target.length === 0 || undoSavingRef.current) return;
    undoSavingRef.current = true;
    setUndoSaving(true);
    let failed = false;
    for (const item of target) {
      const { error } = await supabase.from("sessions").update({ status: item.prev }).eq("id", item.id);
      if (error) { failed = true; break; }
      if (item.prev !== item.next) logStatusChange(item.id, item.patient_id, item.next, item.prev);
    }
    undoSavingRef.current = false;
    setUndoSaving(false);
    if (failed) return toast.error("Não foi possível desfazer todas as alterações");
    // Só limpa o botão persistente se ele ainda se refere a este mesmo lote.
    setLastBulkUndo((cur) => (cur === target ? null : cur));
    notifySessionDataChanged();
    toast.success("Alteração em lote desfeita — status anteriores restaurados");
    await preserveScroll(async () => { load(true); loadPending(true); });
  };
  const confirmStatusBulk = async () => {
    if (!bulkPending) return;
    const { targets, status } = bulkPending;
    const ids = targets.map((s) => s.id);
    setBulkSaving(true);
    const { error } = await supabase.from("sessions").update({ status }).in("id", ids);
    setBulkSaving(false);
    if (error) return toast.error("Erro ao atualizar");
    setBulkPending(null);
    setSelectDayKey(null);
    setSelectedIds(new Set());
    targets.forEach((t) => { if (t.status !== status) logStatusChange(t.id, t.patient_id, t.status, status); });
    if (status === "cancelled") ids.forEach((id) => deleteSessionFromGcal(id));
    else ids.forEach((id) => syncSessionToGcal(id));
    notifySessionDataChanged();
    // Snapshot dos status anteriores para permitir desfazer esta alteração em lote.
    const snapshot: BulkUndoSnapshot = targets.map((t) => ({ id: t.id, patient_id: t.patient_id, prev: t.status, next: status }));
    setLastBulkUndo(snapshot);
    toast.success(`${ids.length} sessão(ões) marcadas como ${statusLabel[status].toLowerCase()}`, {
      duration: 8000,
      action: { label: "Desfazer", onClick: () => undoLastBulk(snapshot) },
    });
    await preserveScroll(async () => { load(true); loadPending(true); });
  };

  const updatePaymentStatus = async (id: string, paymentStatus: PaymentStatus) => {
    const { error } = await supabase.from("sessions").update({
      payment_status: paymentStatus,
      ...(paymentStatus === "paid" ? { paid_at: new Date().toISOString() } : {}),
    }).eq("id", id);
    if (error) return toast.error("Erro ao atualizar pagamento");
    notifySessionDataChanged();
    toast.success(`Pagamento: ${paymentStatusLabel[paymentStatus]}`);
    load(true); loadPending(true);
  };

  const updatePaymentGroup = async (ids: string[], paymentStatus: PaymentStatus) => {
    const { error } = await supabase.from("sessions").update({
      payment_status: paymentStatus,
      ...(paymentStatus === "paid" ? { paid_at: new Date().toISOString() } : { paid_at: null }),
    }).in("id", ids);
    if (error) return toast.error("Erro ao atualizar pagamento");
    notifySessionDataChanged();
    toast.success(`${ids.length} sessões marcadas como ${paymentStatusLabel[paymentStatus].toLowerCase()}`);
    load(true); loadPending(true);
  };

  // ── Delete with confirmation modal ──
  const promptDelete = (id: string) => {
    setDeleteSessionId(id);
    setDeleteConfirmOpen(true);
  };

  const executeDelete = async (includeFinancial: boolean) => {
    if (!deleteSessionId) return;
    setDeleting(true);

    // Remove from Google Calendar first (if connected) — needs mapping row to still exist
    await deleteSessionFromGcal(deleteSessionId);

    // Delete related progress & gcal events
    await Promise.all([
      supabase.from("patient_progress").delete().eq("session_id", deleteSessionId),
      supabase.from("session_gcal_events").delete().eq("session_id", deleteSessionId),
      supabase.from("session_records").delete().eq("session_id", deleteSessionId),
      supabase.from("session_evolutions").delete().eq("session_id", deleteSessionId),
    ]);

    if (includeFinancial) {
      const current = sessions.find((s) => s.id === deleteSessionId) as any;
      const gid = isPlanNotes(current?.notes) ? planGroupIdOf(current?.notes) : null;
      // Delete the session row entirely (removes from agenda + finance)
      const { error } = await supabase.from("sessions").delete().eq("id", deleteSessionId);
      if (error) { setDeleting(false); toast.error("Erro ao excluir"); return; }
      if (gid && current?.patient_id) {
        // Pacote: o valor da sessão excluída sai do total e o pacote passa a ter uma sessão a menos
        const { data: sibs } = await supabase
          .from("sessions")
          .select("id, notes, scheduled_at")
          .eq("patient_id", current.patient_id)
          .ilike("notes", `%[${gid}]%`)
          .order("scheduled_at", { ascending: true });
        const list = sibs ?? [];
        await Promise.all(list.map((s, i) =>
          supabase.from("sessions").update({ notes: renumberPlanNotes(s.notes || "", i + 1, list.length) }).eq("id", s.id)
        ));
        toast.success(`Sessão excluída — pacote ajustado para ${list.length} sessão(ões)`);
      } else {
        toast.success("Sessão e lançamento financeiro excluídos");
      }
    } else {
      // Cancel the session (removes from agenda but keeps financial record)
      const { error } = await supabase.from("sessions").update({ status: "cancelled" as any }).eq("id", deleteSessionId);
      if (error) { setDeleting(false); toast.error("Erro ao excluir"); return; }
      toast.success("Sessão excluída (lançamento financeiro mantido)");
    }

    setDeleting(false);
    setDeleteConfirmOpen(false);
    setDeleteSessionId(null);
    if (editOpen) { editGuard.resetDirty(); setEditOpen(false); }
    await load(true); loadPending(true);
  };

  // Exclui a sessão atual + todas as outras do MESMO pacote (passadas e futuras).
  // Usa groupId quando disponível; cai para "chunking" por data nos pacotes legados.
  const executeDeleteSeries = async (includeFinancial: boolean) => {
    if (!deleteSessionId || !user) return;
    const current = sessions.find((s) => s.id === deleteSessionId)
      || pendingSessions.find((s) => s.id === deleteSessionId)
      || pendingPackageSessions.find((s) => s.id === deleteSessionId);
    if (!current || !current.patient_id) return;
    const pkgInfo = getPackageInfo(current.notes);
    if (!pkgInfo) return;

    setDeleting(true);
    const { data: siblings } = await supabase.from("sessions")
      .select("id, notes, scheduled_at")
      .eq("user_id", user.id)
      .eq("patient_id", current.patient_id)
      .order("scheduled_at", { ascending: true });

    const currentGroupId = getGroupId(current.notes);
    let ids: string[] = [];

    if (currentGroupId) {
      // Novo formato: usa o groupId para isolar APENAS este pacote
      ids = (siblings ?? [])
        .filter((s: any) => getGroupId(s.notes) === currentGroupId)
        .map((s: any) => s.id);
    } else {
      // Legado: agrupa por total + sem groupId, dividindo em "chunks" de tamanho `total`
      const legacy = (siblings ?? []).filter((s: any) => {
        const info = getPackageInfo(s.notes);
        return info?.total === pkgInfo.total && !getGroupId(s.notes);
      });
      const idx = legacy.findIndex((s: any) => s.id === deleteSessionId);
      if (idx >= 0) {
        const chunkStart = Math.floor(idx / pkgInfo.total) * pkgInfo.total;
        ids = legacy.slice(chunkStart, chunkStart + pkgInfo.total).map((s: any) => s.id);
      }
    }

    if (!ids.includes(deleteSessionId)) ids.push(deleteSessionId);

    // Limpa GCal e relações em paralelo
    await Promise.all(ids.map((id) => deleteSessionFromGcal(id)));
    await Promise.all([
      supabase.from("patient_progress").delete().in("session_id", ids),
      supabase.from("session_gcal_events").delete().in("session_id", ids),
      supabase.from("session_records").delete().in("session_id", ids),
      supabase.from("session_evolutions").delete().in("session_id", ids),
    ]);

    if (includeFinancial) {
      const { error } = await supabase.from("sessions").delete().in("id", ids);
      if (error) { setDeleting(false); toast.error("Erro ao excluir sequência"); return; }
      toast.success(`${ids.length} sessões do pacote excluídas (com financeiro)`);
    } else {
      const { error } = await supabase.from("sessions").update({ status: "cancelled" as any }).in("id", ids);
      if (error) { setDeleting(false); toast.error("Erro ao excluir sequência"); return; }
      toast.success(`${ids.length} sessões do pacote canceladas (financeiro mantido)`);
    }

    setDeleting(false);
    setDeleteConfirmOpen(false);
    setDeleteSessionId(null);
    if (editOpen) { editGuard.resetDirty(); setEditOpen(false); }
    await load(true); loadPending(true);
  };


  // Busca o paciente na lista carregada; se não estiver lá (lista desatualizada,
  // falha de carregamento ou paciente inativo), consulta direto no banco.
  const resolvePatient = async (patientId: string | null | undefined): Promise<Patient | undefined> => {
    if (!patientId) return undefined;
    const local = patients.find((p) => p.id === patientId);
    if (local) return local;
    const { data } = await supabase
      .from("patients")
      .select("id, full_name, session_price, phone, has_financial_responsible, financial_responsible_name, financial_responsible_phone, confirmation_to_responsible, homework_token, clinic_address, category")
      .eq("id", patientId)
      .maybeSingle();
    if (!data) return undefined;
    const fetched = data as unknown as Patient;
    setPatients((prev) => (prev.some((p) => p.id === fetched.id) ? prev : [...prev, fetched]));
    if (user) invalidateCache(`patients:agenda:${user.id}`);
    return fetched;
  };

  // Abre o modo de revisão da mensagem antes do envio
  const copyConfirmationLink = async (s: Session) => {
    let token = s.confirmation_token;
    if (!token) {
      token = crypto.randomUUID();
      const { error } = await supabase.from("sessions").update({ confirmation_token: token }).eq("id", s.id);
      if (error) { toast.error("Erro ao gerar link"); return; }
    }
    const url = `${window.location.origin}/confirmar-sessao/${compactToken(token)}`;
    const isOnline = ((s as any).modality || "").toLowerCase() === "online";
    const patient = await resolvePatient(s.patient_id);
    let extra = "";
    let contentType: "meeting_link" | "clinic_address" | "none" = "none";
    let contentValue = "";
    if (isOnline) {
      const link = (s as any).meeting_link?.trim();
      extra = link
        ? `\n\n💻 Sessão online. Link da chamada:\n${link}`
        : "\n\n💻 Sessão online. O link da chamada será enviado em breve.";
      if (link) { contentType = "meeting_link"; contentValue = link; }
    } else {
      // Endereço específico do paciente tem prioridade sobre o endereço padrão da clínica
      const patientAddress = (patient?.clinic_address || "").trim();
      const local = patientAddress || [clinicName, clinicAddress].filter(Boolean).join(" — ");
      const note = presencialMessage.trim();
      extra = local
        ? `\n\n📍 Sessão presencial. Endereço:\n${local}`
        : "\n\n📍 Sessão presencial.";
      if (note) extra += `\n\n${note}`;
      if (local) { contentType = "clinic_address"; contentValue = local; }
    }
    const message = `Olá, por favor, entre para confirmar sua sessão de terapia🤎\n\n${url}${extra}`;

    let phoneNumber = "";
    if (patient?.has_financial_responsible && patient.confirmation_to_responsible !== false && patient.financial_responsible_phone) {
      phoneNumber = normalizePhoneForWhatsApp(patient.financial_responsible_phone) ?? "";
    } else if (patient?.phone) {
      phoneNumber = normalizePhoneForWhatsApp(patient.phone) ?? "";
    }


    setConfirmPreview({
      sessionId: s.id,
      patientId: s.patient_id || null,
      patientName: patient?.full_name || "Paciente",
      modality: isOnline ? "online" : "presencial",
      contentType,
      contentValue,
      phone: phoneNumber,
      message,
      original: message,
    });

    // Histórico de envios anteriores deste paciente
    setConfirmHistory([]);
    if (s.patient_id) {
      const { data } = await supabase
        .from("session_confirmation_events")
        .select("id, modality, content_type, channel, created_at")
        .eq("patient_id", s.patient_id)
        .order("created_at", { ascending: false })
        .limit(5);
      setConfirmHistory(data || []);
    }
  };

  const markConfirmationSent = async (sessionId: string) => {
    await supabase.from("sessions").update({ confirmation_sent_at: new Date().toISOString() }).eq("id", sessionId);
    load(true);
  };

  // Registra no histórico do paciente o que foi enviado
  const logConfirmationEvent = async (channel: "whatsapp" | "clipboard") => {
    if (!confirmPreview) return;
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return;
    await supabase.from("session_confirmation_events").insert({
      user_id: auth.user.id,
      patient_id: confirmPreview.patientId,
      session_id: confirmPreview.sessionId,
      modality: confirmPreview.modality,
      content_type: confirmPreview.contentType,
      content: confirmPreview.contentValue || null,
      channel,
    });
    await logWhatsAppMessage({
      patientId: confirmPreview.patientId,
      sessionId: confirmPreview.sessionId,
      type: "confirmation",
      phone: confirmPreview.phone || null,
      detail: "Confirmação/lembrete de sessão",
      channel,
    });
  };

  const sendConfirmationPreview = async () => {
    if (!confirmPreview) return;
    const { message, phone, sessionId } = confirmPreview;
    if (!message.trim()) { toast.error("A mensagem está vazia"); return; }
    if (phone) {
      window.open(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`, "_blank");
      toast.success("Lembrete enviado pelo WhatsApp ✨");
    } else {
      await navigator.clipboard.writeText(message);
      toast.success("Lembrete copiado (paciente sem telefone cadastrado)");
    }
    await logConfirmationEvent(phone ? "whatsapp" : "clipboard");
    setConfirmPreview(null);
    await markConfirmationSent(sessionId);
  };

  const copyConfirmationPreview = async () => {
    if (!confirmPreview) return;
    const sessionId = confirmPreview.sessionId;
    await navigator.clipboard.writeText(confirmPreview.message);
    toast.success("Mensagem copiada");
    await logConfirmationEvent("clipboard");
    setConfirmPreview(null);
    await markConfirmationSent(sessionId);
  };



  const getGroupId = (notes: string | null): string | null => {
    if (!notes) return null;
    const match = notes.match(/Pgto [úu]nico \[([^\]]+)\]/);
    return match ? match[1] : null;
  };

  const getSinglePaymentGroup = (session: Session) => {
    const pkgInfo = getPackageInfo(session.notes);
    const isSinglePaymentNote = (notes: string | null) => /(?:Pgto|Pagamento) [úu]nico/i.test(notes || "");
    if (!pkgInfo || !session.patient_id || !isSinglePaymentNote(session.notes)) return null;

    const groupId = getGroupId(session.notes);

    const allKnownSessions = [...sessions, ...pendingSessions, ...pendingPackageSessions].filter(
      (item, index, list) => list.findIndex((candidate) => candidate.id === item.id) === index
    );

    let matchingSessions: Session[];
    if (groupId) {
      // New format: match by group ID
      matchingSessions = allKnownSessions
        .filter((item) => item.patient_id === session.patient_id && getGroupId(item.notes) === groupId)
        .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime());
    } else {
      // Legacy format: match by chunking (old packages without group ID)
      matchingSessions = allKnownSessions
        .filter((item) => {
          const info = getPackageInfo(item.notes);
          return item.patient_id === session.patient_id && info?.total === pkgInfo.total && isSinglePaymentNote(item.notes) && !getGroupId(item.notes);
        })
        .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime());
      const sessionIndex = matchingSessions.findIndex((item) => item.id === session.id);
      const chunkStart = sessionIndex >= 0 ? Math.floor(sessionIndex / pkgInfo.total) * pkgInfo.total : 0;
      matchingSessions = matchingSessions.slice(chunkStart, chunkStart + pkgInfo.total);
    }

    if (matchingSessions.length <= 1) return null;

    return {
      sessions: matchingSessions,
      total: matchingSessions.reduce((sum, item) => sum + Number(item.price ?? 0), 0),
      dates: matchingSessions.map((item) => format(new Date(item.scheduled_at), "dd/MM/yyyy")),
    };
  };

  const sendWhatsAppReminder = async (s: Session) => {
    const name = s.patient_name || "Paciente";
    const singlePaymentGroup = getSinglePaymentGroup(s);
    const dateStr = singlePaymentGroup ? singlePaymentGroup.dates.join(", ") : format(new Date(s.scheduled_at), "dd/MM/yyyy");
    const valueNumber = singlePaymentGroup?.total ?? Number(s.price ?? 0);
    const value = valueNumber > 0 ? `R$ ${valueNumber.toFixed(2).replace(".", ",")}` : "a combinar";
    const firstName = psiName ? psiName.split(" ")[0] : "";
    const sessionLine = singlePaymentGroup
      ? `Passando para lembrar do acerto referente às nossas ${singlePaymentGroup.sessions.length} sessões de ${dateStr}.`
      : `Passando para lembrar do acerto referente à nossa sessão de ${dateStr}.`;
    const message = [
      `Olá, ${name}! Aqui é a sua psi, ${firstName || "sua psicóloga"}.`,
      "",
      sessionLine,
      "",
      `Valor: ${value}`,
      pixKey ? `Chave Pix: ${pixKey}` : "",
      "",
      `Assim que realizar, pode me enviar o comprovante por aqui. Qualquer dúvida, fico à disposição!`,
      "",
      psiName || "",
      psiCrp ? `Psicóloga | CRP ${psiCrp}` : "Psicóloga",
    ].filter(Boolean).join("\n");

    // Determine WhatsApp number: financial responsible or patient
    const patient = await resolvePatient(s.patient_id);
    let phoneNumber = "";
    if (patient?.has_financial_responsible && patient.financial_responsible_phone) {
      phoneNumber = normalizePhoneForWhatsApp(patient.financial_responsible_phone) ?? "";
    } else if (patient?.phone) {
      phoneNumber = normalizePhoneForWhatsApp(patient.phone) ?? "";
    }

    setWaSendConfirm({
      title: "Enviar cobrança pelo WhatsApp",
      patientName: name,
      patientId: s.patient_id || null,
      useResponsiblePhone: !!(patient?.has_financial_responsible && patient.financial_responsible_phone),
      phone: phoneNumber,
      message,
      onConfirm: async (finalPhone) => {
        window.open(`https://wa.me/${finalPhone}?text=${encodeURIComponent(message)}`, "_blank");
        // Save billing sent timestamp
        const now = new Date().toISOString();
        await supabase.from("sessions").update({ billing_sent_at: now } as any).eq("id", s.id);
        notifySessionDataChanged();
        setSessions(prev => prev.map(ss => ss.id === s.id ? { ...ss, billing_sent_at: now } : ss));
        setPendingSessions(prev => prev.map(ss => ss.id === s.id ? { ...ss, billing_sent_at: now } : ss));
        await logWhatsAppMessage({
          patientId: s.patient_id || null,
          sessionId: s.id,
          type: "billing",
          phone: finalPhone,
          detail: "Cobrança enviada pela Agenda",
        });
        toast.success("Cobrança enviada registrada");
      },
    });
  };

  const sendRpdLinkToPatient = async (s: Session) => {
    if (!user || !s.patient_id) return;
    const patient = await resolvePatient(s.patient_id);
    if (!patient) {
      toast.error("Paciente não encontrado.");
      return;
    }

    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    const { data, error } = await supabase
      .from("rpd_invites")
      .insert({ user_id: user.id, patient_id: s.patient_id, password: null, expires_at: expiresAt })
      .select("token")
      .single();

    if (error || !data?.token) {
      toast.error("Não foi possível gerar o link do RPD.");
      return;
    }

    const link = `${window.location.origin}/rpd/${compactToken(data.token)}`;
    const msg = [
      `Olá! Tudo bem?`,
      ``,
      `Este link é do seu RPD (Registro de Pensamentos), uma ferramenta da terapia que ajuda a perceber a relação entre as situações do dia a dia, os pensamentos e as emoções. Sempre que algo mexer com você, registre ali: o que aconteceu, o que passou pela sua cabeça e o que você sentiu. Assim conseguimos trabalhar melhor o que você vive nas sessões.`,
      ``,
      `No mesmo link você também encontra "Meu humor": uma nota de 0 a 10 para o seu dia, suas emoções e um espaço livre para escrever. Isso ajuda a acompanhar sua evolução semana a semana, junto com os registros de pensamento.`,
      ``,
      `Acesse aqui: ${link}`,
      ``,
      `Preencha no seu ritmo — mesmo registros simples ajudam muito. Qualquer dúvida, me chame por aqui.`,
    ].join("\n");

    let phoneNumber = "";
    if (patient.has_financial_responsible && patient.financial_responsible_phone) {
      phoneNumber = normalizePhoneForWhatsApp(patient.financial_responsible_phone) ?? "";
    } else if (patient.phone) {
      phoneNumber = normalizePhoneForWhatsApp(patient.phone) ?? "";
    }

    setWaSendConfirm({
      title: "Enviar link de RPD pelo WhatsApp",
      patientName: patient.full_name || "Paciente",
      patientId: s.patient_id || null,
      useResponsiblePhone: !!(patient.has_financial_responsible && patient.financial_responsible_phone),
      phone: phoneNumber,
      message: msg,
      onConfirm: (finalPhone) => {
        window.open(`https://wa.me/${finalPhone}?text=${encodeURIComponent(msg)}`, "_blank");
        void logWhatsAppMessage({
          patientId: s.patient_id || null,
          sessionId: s.id,
          type: "rpd",
          phone: finalPhone,
          detail: "Link de RPD enviado",
        });
        // Atualiza o selo do card imediatamente ("RPD enviado hoje"), sem esperar reload.
        setRpdInviteByPatient((prev) => {
          const next = new Map(prev);
          next.set(s.patient_id as string, Date.now());
          return next;
        });
        toast.success("Link do RPD enviado");
        // Retorna à tela do paciente para a psicóloga continuar o atendimento
        void openPatientDrawer(s.patient_id as string);
      },
    });
  };

  const openEdit = async (s: Session) => {
    setEditSessionId(s.id);
    setEditProgressId(null);
    const scheduledDate = new Date(s.scheduled_at);
    setEditCalendarMonth(startOfMonth(scheduledDate));
    setEditDatePickerOpen(false);
    setEditFormRaw({
      status: s.status, payment_status: s.payment_status,
      payment_method: (s as any).payment_method ?? "none",
      payment_reference: (s as any).payment_reference ?? "",
      price: s.price != null ? String(s.price) : "",
      notes: s.notes ?? "", duration_minutes: s.duration_minutes,
      wellbeing_score: "",
      wellbeing_source: "",
      patient_context: "",
      clinical_observation: "",
      emotions: [],
      attention_flag: "not_assessed",
      themes: [],
      engagement: null,
      private_notes: "",
      legacy_mood: null,
      legacy_note: "",
      data_model: "v2_structured",
      session_type: s.session_type,
      service_id: s.service_id ?? "",
      recurrence: "single",
      recurrence_count: 4, recurrence_interval: "weekly",
      payment_plan: "per_session",
      date: format(scheduledDate, "yyyy-MM-dd"),
      time: format(scheduledDate, "HH:mm"),
      modality: (s as any).modality ?? "presencial",
      meeting_link: (s as any).meeting_link ?? "",
    });
    editGuard.resetDirty();
    setEditOpen(true);
    if (s.patient_id && user) {
      setLoadingEditProgress(true);
      try {
        const { data } = await (supabase as any).from("patient_progress")
          .select("id, mood_score, note, wellbeing_score, wellbeing_source, patient_context, clinical_observation, emotions, attention_flag, data_model, themes, engagement, private_notes")
          .eq("session_id", s.id).eq("user_id", user.id).maybeSingle();
        if (data) {
          setEditProgressId(data.id);
          const emoList: string[] = Array.isArray(data.emotions)
            ? data.emotions.map((e: any) => (typeof e === "string" ? e : e?.label)).filter(Boolean)
            : [];
          setEditFormRaw((prev) => ({
            ...prev,
            wellbeing_score: data.wellbeing_score != null ? String(data.wellbeing_score) : "",
            wellbeing_source: (data.wellbeing_source ?? "") as any,
            patient_context: data.patient_context ?? "",
            clinical_observation: data.clinical_observation ?? "",
            emotions: emoList,
            attention_flag: (data.attention_flag ?? "not_assessed") as any,
            themes: Array.isArray(data.themes) ? data.themes.filter((t: any) => typeof t === "string") : [],
            engagement: typeof data.engagement === "number" ? data.engagement : null,
            private_notes: data.private_notes ?? "",
            legacy_mood: data.mood_score,
            legacy_note: data.note ?? "",
            data_model: (data.data_model ?? "legacy_unclassified") as any,
          }));
        }
      } finally {
        setLoadingEditProgress(false);
      }
    }
  };

  // Abrir automaticamente a ficha de edição (?edit=<sessionId>) ou nova sessão (?novo=1)
  const autoOpenRef = useRef(false);
  useEffect(() => {
    if (autoOpenRef.current) return;
    const editId = searchParams.get("edit");
    const novo = searchParams.get("novo");
    if (editId) {
      const s = sessions.find((x) => x.id === editId);
      if (!s) return;
      autoOpenRef.current = true;
      goToDate(new Date(s.scheduled_at));
      void openEdit(s);
    } else if (novo === "1") {
      autoOpenRef.current = true;
      openNew();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessions, searchParams]);

  // Detect if session is part of a recurring package from notes
  const isPackageSession = (notes: string | null): boolean => {
    if (!notes) return false;
    return /Plano \d+ sess/.test(notes);
  };

  const getPackageInfo = (notes: string | null): { total: number; index: number } | null => {
    if (!notes) return null;
    const match = notes.match(/Plano (\d+) sess[õo]es \((\d+)\/(\d+)\)/);
    if (!match) return null;
    return { total: parseInt(match[1]), index: parseInt(match[2]) };
  };

  const didDateTimeChange = (session: Session | undefined): boolean => {
    if (!session) return false;
    const orig = new Date(session.scheduled_at);
    return editForm.date !== format(orig, "yyyy-MM-dd") || editForm.time !== format(orig, "HH:mm");
  };

  const handleEditSave = async (e: React.FormEvent, rescheduleAll?: boolean) => {
    e?.preventDefault?.();
    if (!user || !editSessionId) return;
    const session = sessions.find((s) => s.id === editSessionId);

    // Check if date/time changed on a package session — show modal
    if (rescheduleAll === undefined && session && isPackageSession(session.notes) && didDateTimeChange(session)) {
      setPendingEditEvent(e);
      setRescheduleModalOpen(true);
      return;
    }

    setEditSaving(true);
    const newScheduledAt = editForm.date && editForm.time
      ? parse(`${editForm.date} ${editForm.time}`, "yyyy-MM-dd HH:mm", new Date()).toISOString()
      : undefined;
    const { error } = await supabase.from("sessions").update({
      status: editForm.status, payment_status: editForm.payment_status,
      payment_method: editForm.payment_method === "none" ? null : editForm.payment_method,
      payment_reference: editForm.payment_reference.trim() || null,
      price: editForm.price ? Number(editForm.price) : null,
      notes: editForm.notes || null, duration_minutes: editForm.duration_minutes,
      session_type: editForm.session_type,
      service_id: editForm.service_id || null,
      modality: editForm.modality,
      meeting_link: editForm.modality === "online" && editForm.meeting_link.trim() ? editForm.meeting_link.trim() : null,
      ...(newScheduledAt ? { scheduled_at: newScheduledAt } : {}),
      ...(editForm.payment_status === "paid" && session?.payment_status !== "paid"
        ? { paid_at: new Date().toISOString() } : {}),
    } as any).eq("id", editSessionId);

    if (error) { setEditSaving(false); toast.error("Erro ao salvar sessão"); return; }
    notifySessionDataChanged();

    // Reschedule all future sessions in the package
    if (rescheduleAll && session && newScheduledAt) {
      const origDate = new Date(session.scheduled_at);
      const newDate = new Date(newScheduledAt);
      const pkgInfo = getPackageInfo(session.notes);

      // Delta entre o dia da semana original e o novo (-3..+3), preservando
      // o intervalo semanal. Ex: terça→quinta = +2 dias em cada sessão futura.
      const origWeekday = origDate.getDay();
      const newWeekday = newDate.getDay();
      let weekdayDelta = newWeekday - origWeekday;
      if (weekdayDelta > 3) weekdayDelta -= 7;
      if (weekdayDelta < -3) weekdayDelta += 7;
      const newHours = newDate.getHours();
      const newMinutes = newDate.getMinutes();

      if (pkgInfo && session.patient_id) {
        // Find sibling sessions in the same package that are AFTER this one
        const { data: siblings } = await supabase.from("sessions")
          .select("id, scheduled_at, notes")
          .eq("user_id", user.id)
          .eq("patient_id", session.patient_id)
          .gt("scheduled_at", session.scheduled_at)
          .order("scheduled_at");

        const packageSiblings = (siblings ?? []).filter(s =>
          s.notes && /Plano \d+ sess/.test(s.notes) &&
          s.notes.includes(`/${pkgInfo.total})`)
        );

        for (const sib of packageSiblings) {
          const sibDate = new Date(sib.scheduled_at);
          const shifted = new Date(sibDate);
          shifted.setDate(sibDate.getDate() + weekdayDelta);
          shifted.setHours(newHours, newMinutes, 0, 0);
          await supabase.from("sessions").update({
            scheduled_at: shifted.toISOString(),
          } as any).eq("id", sib.id);
          syncSessionToGcal(sib.id);
        }

        if (packageSiblings.length > 0) {
          toast.success(`${packageSiblings.length + 1} sessões do pacote remarcadas`);
        }
      }
    }

    // Sync the edited session to Google Calendar
    if (editSessionId) syncSessionToGcal(editSessionId);

    // v2 clinical record update — write only the new model
    if (session?.patient_id) {
      const wbNum = editForm.wellbeing_score ? Number(editForm.wellbeing_score) : null;
      const wbValid = wbNum != null && wbNum >= 0 && wbNum <= 10 && !!editForm.wellbeing_source;
      const pCtx = editForm.patient_context?.trim() || null;
      const cObs = editForm.clinical_observation?.trim() || null;
      const emos = editForm.emotions ?? [];
      const attFlag = editForm.attention_flag ?? "not_assessed";
      const emotionsPayload = emos.length > 0
        ? emos.map((label) => ({ label, source: "clinician" }))
        : null;
      const attentionAssigned = attFlag !== "not_assessed";
      const themesPayload = Array.isArray(editForm.themes) ? editForm.themes.filter((t) => typeof t === "string" && t.trim().length > 0) : [];
      const engagementPayload = typeof editForm.engagement === "number" ? editForm.engagement : null;
      const privateNotesPayload = editForm.private_notes?.trim() || null;
      const payload: any = {
        wellbeing_score: wbValid ? wbNum : null,
        wellbeing_source: wbValid ? editForm.wellbeing_source : null,
        patient_context: pCtx,
        clinical_observation: cObs,
        emotions: emotionsPayload,
        attention_flag: attFlag,
        attention_set_by: attentionAssigned ? user.id : null,
        attention_set_at: attentionAssigned ? new Date().toISOString() : null,
        data_model: "v2_structured",
        themes: themesPayload,
        engagement: engagementPayload,
        private_notes: privateNotesPayload,
      };
      const hasV2Content = wbValid || pCtx || cObs || emos.length > 0 || attentionAssigned || themesPayload.length > 0 || engagementPayload != null || !!privateNotesPayload;
      if (editProgressId) {
        await (supabase as any).from("patient_progress").update(payload).eq("id", editProgressId);
      } else if (hasV2Content) {
        await (supabase as any).from("patient_progress").insert({
          ...payload,
          user_id: user.id,
          patient_id: session.patient_id,
          session_id: editSessionId,
          recorded_at: session.scheduled_at,
        });
      }
    }

    // Persist the "Objetivo da próxima sessão" / "Retomar" planning edited inside this dialog
    if (session?.patient_id && session.session_type !== "supervision" && planningPatientId) {
      const hasPlanningContent =
        !!planningValue.next_objetivo?.trim() ||
        !!planningValue.next_retomar?.trim() ||
        !!planningValue.next_observacoes?.trim() ||
        (planningValue.next_tecnicas?.length ?? 0) > 0 ||
        !!planningValue.next_meta_id ||
        !!planningValue.next_scheduled_at;
      if (hasPlanningContent) {
        await savePlanningFromSheet({ silent: true });
      }
    }

    setEditSaving(false);

    if (!rescheduleAll || !(session && isPackageSession(session.notes) && didDateTimeChange(session))) {
      toast.success("Sessão atualizada");
    }
    editGuard.resetDirty();
    setEditOpen(false);
    load(true); loadPending(true);
  };

  // ── Patient Drawer ──
  const openPatientDrawer = async (patientId: string) => {
    if (!user) return;
    setDrawerPatientId(patientId);
    setDrawerTab("sessions");
    setDrawerOpen(true);
    setDrawerLoadingSessions(true);

    const [patientRes, sessionsRes] = await Promise.all([
      supabase.from("patients").select("*").eq("id", patientId).single(),
      supabase.from("sessions")
        .select("id, scheduled_at, status, price, payment_status, payment_method, duration_minutes, notes, billing_sent_at")
        .eq("user_id", user.id).eq("patient_id", patientId).eq("session_type", "clinical")
        .order("scheduled_at", { ascending: false })
        .limit(100),
    ]);

    setDrawerPatientData(patientRes.data);
    setDrawerSessions(sessionsRes.data ?? []);
    setDrawerLoadingSessions(false);
  };

  const drawerFinancials = useMemo(() => {
    const totalPaid = drawerSessions.filter(s => s.payment_status === "paid").reduce((sum, s) => sum + Number(s.price ?? 0), 0);
    const totalPending = drawerSessions.filter(s => s.payment_status === "pending").reduce((sum, s) => sum + Number(s.price ?? 0), 0);
    return { totalPaid, totalPending };
  }, [drawerSessions]);

  // ── Derived data ──
  const filteredSessions = useMemo(() => {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(currentMonth);
    return sessions.filter((s) => {
      if (statusFilter !== "all" && s.status !== statusFilter) return false;
      if (serviceFilter !== "all" && s.service_id !== serviceFilter) return false;
      if (patientFilter !== "all" && s.patient_id !== patientFilter) return false;
      if (reminderFilter && !s.confirmation_sent_at) return false;
      if (billingFilter && !s.billing_sent_at) return false;
      const d = new Date(s.scheduled_at);
      if (d < monthStart || d > monthEnd) return false;
      return true;
    });
  }, [sessions, statusFilter, serviceFilter, patientFilter, reminderFilter, billingFilter, currentMonth]);

  const selectedPatientName = useMemo(() => {
    if (patientFilter === "all") return null;
    return patients.find((p) => p.id === patientFilter)?.full_name || null;
  }, [patients, patientFilter]);

  /**
   * Índice de sessões por dia (O(1) por consulta em vez de varrer a lista inteira).
   * Evita custo O(dias × sessões) ao pintar a grade do mês e a visão semanal.
   */
  const sessionsByDayMap = useMemo(() => {
    const map = new Map<string, Session[]>();
    filteredSessions.forEach((s) => {
      const key = format(new Date(s.scheduled_at), "yyyy-MM-dd");
      const list = map.get(key);
      if (list) list.push(s);
      else map.set(key, [s]);
    });
    return map;
  }, [filteredSessions]);

  const sessionsByDay = useCallback(
    (date: Date) => sessionsByDayMap.get(format(date, "yyyy-MM-dd")) ?? EMPTY_SESSIONS,
    [sessionsByDayMap]
  );

  const daysWithSessions = useMemo(() => new Set(sessionsByDayMap.keys()), [sessionsByDayMap]);

  const selectedDaySessions = useMemo(() => sessionsByDay(selectedDate), [sessionsByDay, selectedDate]);

  // Cache de compromissos pessoais por dia (recalculado só quando os eventos mudam)
  const personalEventsCache = useMemo(() => new Map<string, PersonalEvent[]>(), [personalEvents]);
  const personalEventsForDay = useCallback(
    (date: Date) => {
      const key = format(date, "yyyy-MM-dd");
      const cached = personalEventsCache.get(key);
      if (cached) return cached;
      const value = eventsForDay(personalEvents, date);
      personalEventsCache.set(key, value);
      return value;
    },
    [personalEventsCache, personalEvents]
  );

  /**
   * Linha do tempo do dia: sessões e compromissos pessoais juntos,
   * ordenados pelo horário real (itens "dia todo" primeiro).
   * Memoizada por dia para não reordenar a cada re-render.
   */
  const timelineCache = useMemo(
    () => new Map<string, DayTimelineItem[]>(),
    [sessionsByDayMap, personalEvents]
  );
  const dayTimeline = useCallback(
    (date: Date): DayTimelineItem[] => {
      const key = format(date, "yyyy-MM-dd");
      const cached = timelineCache.get(key);
      if (cached) return cached;
      const sess: DayTimelineItem[] = sessionsByDay(date).map((s) => ({
        kind: "session" as const,
        at: new Date(s.scheduled_at).getTime(),
        allDay: false,
        session: s,
        event: null,
      }));
      const evs: DayTimelineItem[] = personalEventsForDay(date).map((e) => ({
        kind: "event" as const,
        at: new Date(e.starts_at).getTime(),
        allDay: e.all_day,
        session: null,
        event: e,
      }));
      const value = [...sess, ...evs].sort((a, b) => {
        if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
        return a.at - b.at;
      });
      timelineCache.set(key, value);
      return value;
    },
    [timelineCache, sessionsByDay, personalEventsForDay]
  );

  // All filtered sessions in current visible month, sorted by date (used when a patient filter is active)
  const monthFilteredSessions = useMemo(
    () => [...filteredSessions].sort(
      (a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime()
    ),
    [filteredSessions]
  );

  const weekDays = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart]);
  const weekSessions = useMemo(() => {
    const wEnd = addDays(weekStart, 7);
    return filteredSessions.filter((s) => {
      const d = new Date(s.scheduled_at);
      return d >= weekStart && d < wEnd;
    });
  }, [filteredSessions, weekStart]);

  const pendingTotal = pendingSessions.filter(s => s.payment_status === "pending").reduce((sum, s) => sum + Number(s.price ?? 0), 0);
  const paidTotal = pendingSessions.filter(s => s.payment_status === "paid").reduce((sum, s) => sum + Number(s.price ?? 0), 0);

  const filteredByPayment = useMemo(() => {
    if (paymentFilter === "all") return pendingSessions;
    return pendingSessions.filter(s => s.payment_status === paymentFilter);
  }, [pendingSessions, paymentFilter]);

  /** Resumo do período memoizado: só recalcula ao trocar dia/mês ou dados de origem. */
  const agendaSummary = useMemo(
    () =>
      computeAgendaSummary({
        sessions,
        selectedDate,
        currentMonth,
        sessionRecordIds,
        sessionRecordKeys,
        moodBySession,
        moodTodayPatients,
      }),
    [sessions, selectedDate, currentMonth, sessionRecordIds, sessionRecordKeys, moodBySession, moodTodayPatients]
  );


  const sortedPending = useMemo(() => {
    let list = [...filteredByPayment];
    if (filterPatientId !== "all") list = list.filter((s) => s.patient_id === filterPatientId);
    if (pendingSort === "patient") {
      list.sort((a, b) => (a.patient_name ?? "").localeCompare(b.patient_name ?? ""));
    }
    return list;
  }, [filteredByPayment, pendingSort, filterPatientId]);

  const groupedPending = useMemo(() => {
    try {
      const used = new Set<string>();
      return sortedPending.flatMap((session) => {
        if (used.has(session.id)) return [];
        const group = getSinglePaymentGroup(session);
        if (!group) return [{ key: session.id, session, sessions: [session], total: Number(session.price ?? 0), dates: [format(new Date(session.scheduled_at), "dd/MM/yyyy")], isSinglePayment: false }];
        group.sessions.forEach((item) => used.add(item.id));
        return [{ key: `single-${session.patient_id}-${group.dates.join("-")}`, session, sessions: group.sessions, total: group.total, dates: group.dates, isSinglePayment: true }];
      });
    } catch (err) {
      console.error("Error grouping pending sessions:", err);
      return sortedPending.map((session) => ({ key: session.id, session, sessions: [session], total: Number(session.price ?? 0), dates: [format(new Date(session.scheduled_at), "dd/MM/yyyy")], isSinglePayment: false }));
    }
  }, [sortedPending, sessions, pendingSessions, pendingPackageSessions]);

  // Unique patients in pending
  const pendingPatients = useMemo(() => {
    const map = new Map<string, string>();
    filteredByPayment.forEach((s) => { if (s.patient_id && s.patient_name) map.set(s.patient_id, s.patient_name); });
    return Array.from(map.entries());
  }, [filteredByPayment]);

  // ── Month calendar grid ──
  // Renderização incremental para listas grandes (mantém o DOM leve)
  const monthSessionsWindow = useIncrementalList(monthFilteredSessions, 30);
  const pendingWindow = useIncrementalList(groupedPending, 24);
  // Linha do tempo do dia selecionado: memoizada + renderização incremental
  const selectedDayTimeline = useMemo(() => dayTimeline(selectedDate), [dayTimeline, selectedDate]);
  const dayWindow = useIncrementalList(selectedDayTimeline, 20);

  const monthGrid = useMemo(() => {
    const firstDay = startOfMonth(currentMonth);
    const totalDays = getDaysInMonth(currentMonth);
    let startOffset = getDay(firstDay) - 1; // Monday=0
    if (startOffset < 0) startOffset = 6;
    const cells: (Date | null)[] = [];
    for (let i = 0; i < startOffset; i++) cells.push(null);
    for (let d = 1; d <= totalDays; d++) cells.push(new Date(currentMonth.getFullYear(), currentMonth.getMonth(), d));
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [currentMonth]);

  // ── Clickable patient name ──
  const PatientNameLink = ({ patientId, name }: { patientId: string; name: string }) => (
    <button
      type="button"
      className="text-left font-display text-sm font-semibold text-foreground hover:text-primary hover:underline transition-colors truncate"
      onClick={(e) => { e.stopPropagation(); openPatientDrawer(patientId); }}
    >
      {name}
    </button>
  );

  // ── Session card component ──
  const isMobile = useIsMobile();
  const [filtersOpen, setFiltersOpen] = useState(false);

  // Default to compact "week" view the first time we detect mobile
  const mobileDefaultedRef = useRef(false);
  useEffect(() => {
    if (isMobile && !mobileDefaultedRef.current) {
      mobileDefaultedRef.current = true;
      setViewTab("week");
    }
  }, [isMobile]);

  // Keep selected day inside current week
  useEffect(() => {
    if (selectedDate < weekStart || selectedDate >= addDays(weekStart, 7)) {
      setSelectedDate(weekStart);
    }
  }, [weekStart]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep currentMonth in sync when selectedDate crosses month boundary
  useEffect(() => {
    if (skipDateMonthSyncRef.current) {
      skipDateMonthSyncRef.current = false;
      return;
    }
    const m = startOfMonth(selectedDate);
    if (!isSameMonth(m, currentMonth)) {
      setCurrentMonth(m);
    }
  }, [selectedDate]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep currentMonth in sync when weekStart crosses month boundary.
  // Skipped when weekStart was updated programmatically by the month/year selector,
  // because the week of day 1 often starts in the previous month and would
  // cause an infinite loop reverting currentMonth.
  useEffect(() => {
    if (skipWeekSyncRef.current) {
      skipWeekSyncRef.current = false;
      return;
    }
    const m = startOfMonth(addDays(weekStart, 3));
    if (!isSameMonth(m, currentMonth)) {
      setCurrentMonth(m);
    }
  }, [weekStart]); // eslint-disable-line react-hooks/exhaustive-deps

  const SessionCard = ({ s, compact = false, showDate = false }: { s: Session; compact?: boolean; showDate?: boolean }) => {
    const isSupervisionCard = s.session_type === "supervision";
    const [sheetOpen, setSheetOpen] = useState(false);
    const [historyOpen, setHistoryOpen] = useState(false);
    const [rpdOpen, setRpdOpen] = useState(false);
    const [readOpen, setReadOpen] = useState(false);
    const [planOpen, setPlanOpen] = useState(false);
    const nowMs = Date.now();
    const scheduledMs = new Date(s.scheduled_at).getTime();
    const isPast = scheduledMs < nowMs;
    const isActiveStatus = !["cancelled", "no_show", "rescheduled"].includes(s.status);
    const sessionDateKey = s.patient_id ? `${s.patient_id}|${new Date(s.scheduled_at).toISOString().slice(0, 10)}` : "";
    const hasRecord = sessionRecordIds.has(s.id) || (sessionDateKey && sessionRecordKeys.has(sessionDateKey));
    const registroPendente = !isSupervisionCard && isPast && isActiveStatus && !hasRecord && !!s.patient_id;
    const planning = !isSupervisionCard ? planningBySession.get(s.id) : undefined;
    const prevPlan = !isSupervisionCard

      ? (planBySession.get(s.id) || recordPlanBySession.get(s.id) || progressPlanBySession.get(s.id))
      : undefined;
    const sessionSummary = !isSupervisionCard ? summaryBySession.get(s.id) : undefined;
    const registroFeito = !isSupervisionCard && isPast && isActiveStatus && hasRecord && !!s.patient_id;
    const homeworkSentAt = !isSupervisionCard ? homeworkSentBySession.get(s.id) : undefined;
    const sessionMood = !isSupervisionCard ? moodBySession.get(s.id) : undefined;
    const patientRpdAt = !isSupervisionCard && s.patient_id ? rpdByPatient.get(s.patient_id) : undefined;
    const hasNewPatientRpd = !!patientRpdAt && (nowMs - patientRpdAt) < 7 * 24 * 60 * 60 * 1000;
    const patientRpdInviteAt = !isSupervisionCard && s.patient_id ? rpdInviteByPatient.get(s.patient_id) : undefined;
    const moodEmoji = sessionMood
      ? (sessionMood.score >= 8 ? "😄" : sessionMood.score >= 6 ? "🙂" : sessionMood.score >= 4 ? "😐" : sessionMood.score >= 2 ? "🙁" : "😔")
      : null;
    const moodTone = sessionMood
      ? (sessionMood.score >= 7 ? "text-emerald-700 bg-emerald-50 border-emerald-200"
        : sessionMood.score >= 4 ? "text-amber-700 bg-amber-50 border-amber-200"
          : "text-rose-700 bg-rose-50 border-rose-200")
      : "";
    const moodTitle = sessionMood
      ? `Humor do paciente: ${sessionMood.score.toFixed(0)}/10${sessionMood.source === "patient_self_report" ? " (autorrelato)" : sessionMood.source === "professional_estimate" ? " (estimativa profissional)" : ""}`
      : "";



    const actions = (
      <>
        {!isSupervisionCard && s.patient_id && (
          <button onClick={() => { setSheetOpen(false); setReadOpen(true); }} className="flex items-center gap-3 w-full px-4 py-3 rounded-xl hover:bg-muted text-left text-sm">
            <Eye className="h-4 w-4 text-primary" /> Visualizar sessão
          </button>
        )}
        <button onClick={() => { setSheetOpen(false); openEdit(s); }} className="flex items-center gap-3 w-full px-4 py-3 rounded-xl hover:bg-muted text-left text-sm">
          <Pencil className="h-4 w-4 text-primary" /> Editar sessão
        </button>
        <button onClick={() => { setSheetOpen(false); void openStatusHistory(s); }} className="flex items-center gap-3 w-full px-4 py-3 rounded-xl hover:bg-muted text-left text-sm">
          <History className="h-4 w-4 text-primary" /> Histórico de status
        </button>
        {!isSupervisionCard && (
          <button onClick={() => { setSheetOpen(false); copyConfirmationLink(s); }} className="flex items-center gap-3 w-full px-4 py-3 rounded-xl hover:bg-muted text-left text-sm">
            <Link2 className="h-4 w-4 text-primary" /> Enviar confirmação no WhatsApp
          </button>
        )}
        {!isSupervisionCard && s.patient_id && (
          <>
            <div className="px-4 pt-3 pb-1 text-xs font-semibold text-foreground/70">RPD</div>
            <button onClick={() => { setSheetOpen(false); setRpdOpen(true); }} className="flex items-center gap-3 w-full px-4 py-3 rounded-xl hover:bg-muted text-left text-sm">
              <NotebookPen className="h-4 w-4 text-primary" /> Ver registros RPD
            </button>
            <button onClick={() => { setSheetOpen(false); void sendRpdLinkToPatient(s); }} className="flex items-center gap-3 w-full px-4 py-3 rounded-xl bg-amber-50 text-amber-700 hover:bg-amber-100 text-left text-sm font-medium">
              <Link2 className="h-4 w-4" /> Enviar link RPD ao paciente
            </button>
          </>
        )}
        <div className="px-4 pt-3 pb-1 text-xs font-semibold text-foreground/70">Status da sessão</div>
        <button onClick={() => { setSheetOpen(false); updateStatus(s.id, "completed"); }} className="flex items-center gap-3 w-full px-4 py-3 rounded-xl hover:bg-muted text-left text-sm">
          <Check className="h-4 w-4 text-emerald-600" /> Realizada
        </button>
        <button onClick={() => { setSheetOpen(false); updateStatus(s.id, "no_show"); }} className="flex items-center gap-3 w-full px-4 py-3 rounded-xl hover:bg-muted text-left text-sm">
          <X className="h-4 w-4 text-amber-600" /> Falta
        </button>
        <button onClick={() => { setSheetOpen(false); updateStatus(s.id, "rescheduled"); }} className="flex items-center gap-3 w-full px-4 py-3 rounded-xl hover:bg-muted text-left text-sm">
          <RotateCcw className="h-4 w-4 text-sky-600" /> Remarcada
        </button>
        <button onClick={() => { setSheetOpen(false); updateStatus(s.id, "cancelled"); }} className="flex items-center gap-3 w-full px-4 py-3 rounded-xl hover:bg-muted text-left text-sm">
          <X className="h-4 w-4 text-muted-foreground" /> Cancelada
        </button>
        {!isSupervisionCard && (
          <>
            <div className="px-4 pt-3 pb-1 text-xs font-semibold text-foreground/70">Pagamento</div>
            <button onClick={() => { setSheetOpen(false); updatePaymentStatus(s.id, "paid"); }} className="flex items-center gap-3 w-full px-4 py-3 rounded-xl hover:bg-muted text-left text-sm text-emerald-700">
              <Check className="h-4 w-4" /> Marcar como pago
            </button>
            <button onClick={() => { setSheetOpen(false); sendWhatsAppReminder(s); }} className="flex items-center gap-3 w-full px-4 py-3 rounded-xl hover:bg-muted text-left text-sm text-green-700">
              <MessageCircle className="h-4 w-4" /> Cobrar via WhatsApp
            </button>
          </>
        )}
        <div className="h-px bg-border my-2" />
        <button onClick={() => { setSheetOpen(false); promptDelete(s.id); }} className="flex items-center gap-3 w-full px-4 py-3 rounded-xl hover:bg-destructive/10 text-left text-sm text-destructive">
          <Trash2 className="h-4 w-4" /> Excluir
        </button>
      </>
    );

    const accentClass = isSupervisionCard
      ? "before:bg-serene"
      : s.status === "cancelled" ? "before:bg-destructive/70"
        : s.status === "no_show" ? "before:bg-amber-500"
          : s.status === "rescheduled" ? "before:bg-orange-500"
            : s.status === "completed" ? "before:bg-teal-500"
              : s.status === "confirmed" ? "before:bg-emerald-500"
                : s.status === "scheduled" ? "before:bg-sky-500"
                  : "before:bg-border";


    const modalityOnline = (s as any).modality === "online";

    return (
      <div
        onClick={() => openEdit(s)}
        title={isSupervisionCard ? "Supervisão" : statusLabel[s.status]}
        className={cn(
          "relative min-w-0 overflow-hidden rounded-xl border border-border bg-card group transition-colors cursor-pointer hover:ring-2 hover:ring-primary/15",
          compact ? "py-1.5 pr-2 pl-3" : "p-3 pl-4",
          "before:absolute before:left-0 before:top-0 before:h-full before:w-1.5 before:content-['']",
          accentClass,
          hasNewPatientRpd && "border-sky-300 ring-1 ring-sky-200 bg-sky-50/40"
        )}
      >
        <div className="flex min-w-0 items-start justify-between gap-2">
          <div className="flex flex-1 items-center gap-x-2 gap-y-1 min-w-0 flex-wrap pr-1">
            <p className="shrink-0 font-display text-sm font-semibold text-foreground">
              {showDate ? (
                <span className="capitalize">{format(new Date(s.scheduled_at), "EEE dd/MM", { locale: ptBR })} · </span>
              ) : (
                <span className="sm:hidden">{format(new Date(s.scheduled_at), "dd/MM")} · </span>
              )}
              {format(new Date(s.scheduled_at), "HH:mm")}
            </p>
            {(() => {
              const StatusIcon = isSupervisionCard ? GraduationCap : statusIcon[s.status];
              const label = isSupervisionCard ? "Supervisão" : statusLabel[s.status];
              return (
                <span
                  role="status"
                  aria-label={`Status: ${label}`}
                  className={cn("inline-flex items-center gap-1 text-[11px] font-semibold", isSupervisionCard ? "text-foreground/70" : statusTextClass[s.status])}
                >
                  <StatusIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {label}
                </span>
              );
            })()}

            <span className="text-border">·</span>
            <span className="inline-flex items-center gap-1 text-[11px] text-foreground/70" title={modalityOnline ? "Atendimento online" : "Atendimento presencial"}>
              {modalityOnline ? <Video className="h-3 w-3" /> : <MapPin className="h-3 w-3" />}
              {modalityOnline ? "Online" : "Presencial"}
            </span>
            {!isSupervisionCard && s.price != null && (
              <>
                <span className="text-border">·</span>
                <span
                  className={cn(
                    "inline-flex min-w-0 items-center gap-1 text-[11px] font-medium break-words",
                    s.payment_status === "paid" ? "text-emerald-700" : "text-amber-700"
                  )}
                  title={`Pagamento ${paymentStatusLabel[s.payment_status].toLowerCase()} · R$ ${Number(s.price).toFixed(2)}`}
                >
                  <Bell className="h-3 w-3 text-current" />
                  <span className={cn("h-1.5 w-1.5 rounded-full", s.payment_status === "paid" ? "bg-emerald-500" : "bg-amber-500")} />
                  {paymentStatusLabel[s.payment_status]}
                  <span className="text-border">·</span>
                  <DollarSign className="h-3 w-3 text-current" />
                  R$ {Number(s.price).toFixed(2)}
                </span>
                <span className={cn("inline-flex max-w-full items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold leading-snug shadow-sm", /Plano \d+ sess/i.test(s.notes ?? "") ? "border-primary/40 bg-primary/15 text-foreground" : "border-gold/50 bg-gold/15 text-foreground")}>
                  {/Plano \d+ sess/i.test(s.notes ?? "") ? `Plano de atendimento${s.notes?.match(/\((\d+\/\d+)\)/)?.[1] ? ` · Sessão ${s.notes.match(/\((\d+\/\d+)\)/)![1]}` : ""}` : "Sessão avulsa"}
                </span>
              </>
            )}
          </div>
          {/* Seletor de status rápido por evento */}
          {(
            <div onClick={(e) => e.stopPropagation()} className="shrink-0 flex items-center gap-1.5">
              <Select value={s.status} onValueChange={(v) => updateStatus(s.id, v as Status)} disabled={statusSaveState[s.id] === "saving"}>
                <SelectTrigger
                  aria-label={`Status da sessão ${format(new Date(s.scheduled_at), "HH:mm")}`}
                  onClick={(e) => e.stopPropagation()}
                  className={cn(
                    "h-8 w-[8.5rem] gap-1 text-[11px] font-medium transition-colors",
                    compact && "h-7 w-[7.5rem]",
                    isMobile && "w-[6.5rem]",
                    statusSaveState[s.id] === "saved" && "border-emerald-500 text-emerald-700",
                    statusSaveState[s.id] === "error" && "border-destructive text-destructive"
                  )}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent onClick={(e) => e.stopPropagation()}>
                  {(Object.keys(statusLabel) as Status[]).map((st) => (
                    <SelectItem key={st} value={st} className="text-xs">
                      {statusLabel[st]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {statusSaveState[s.id] === "saving" && (
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label="Salvando status" />
              )}
              {statusSaveState[s.id] === "saved" && (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-label="Status salvo" />
              )}
              {statusSaveState[s.id] === "error" && (
                <AlertCircle className="h-4 w-4 text-destructive" aria-label="Erro ao salvar status" />
              )}
            </div>
          )}
          {isMobile ? (
            <>
              <Button variant="outline" size="sm" className="h-8 w-8 shrink-0 p-0" aria-label="Ações da sessão" onClick={(e) => { e.stopPropagation(); setSheetOpen(true); }}>
                <ChevronDown className="h-4 w-4" />
              </Button>
              <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
                <SheetContent side="bottom" className="rounded-t-3xl max-h-[85vh] overflow-y-auto p-0" onClick={(e) => e.stopPropagation()}>
                  <SheetHeader className="px-5 pt-5 pb-2 text-left">
                    <SheetTitle className="font-display text-base">
                      {format(new Date(s.scheduled_at), "HH:mm")} · {s.patient_name || (isSupervisionCard ? "Supervisão" : "Sessão")}
                    </SheetTitle>
                    <SheetDescription className="text-xs">Escolha uma ação para esta sessão</SheetDescription>
                  </SheetHeader>
                  <div className="px-3 pb-6 pt-2">{actions}</div>
                </SheetContent>
              </Sheet>
            </>
          ) : (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className={cn("gap-1 text-xs font-medium shrink-0", compact ? "h-7 w-7 p-0" : "h-8 px-2.5")} aria-label="Ações da sessão" onClick={(e) => e.stopPropagation()}>
                  <ChevronDown className="h-4 w-4" /> {!compact && "Ações"}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                {!isSupervisionCard && s.patient_id && (
                  <DropdownMenuItem onClick={() => setReadOpen(true)}><Eye className="h-4 w-4" /> Visualizar sessão</DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={() => openEdit(s)}><Pencil className="h-4 w-4" /> Editar sessão</DropdownMenuItem>
                <DropdownMenuItem onClick={() => void openStatusHistory(s)}><History className="h-4 w-4" /> Histórico de status</DropdownMenuItem>
                {!isSupervisionCard && (
                  <DropdownMenuItem onClick={() => copyConfirmationLink(s)}><Link2 className="h-4 w-4" /> Enviar confirmação no WhatsApp</DropdownMenuItem>
                )}
                {!isSupervisionCard && s.patient_id && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => setRpdOpen(true)}><NotebookPen className="h-4 w-4" /> Ver registros RPD</DropdownMenuItem>
                    <DropdownMenuItem onClick={() => void sendRpdLinkToPatient(s)} className="text-amber-600 font-medium">
                      <Link2 className="h-4 w-4" /> Enviar link RPD ao paciente
                    </DropdownMenuItem>
                  </>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => updateStatus(s.id, "completed")}><Check className="h-4 w-4" /> Realizada</DropdownMenuItem>
                <DropdownMenuItem onClick={() => updateStatus(s.id, "no_show")}><X className="h-4 w-4" /> Falta</DropdownMenuItem>
                <DropdownMenuItem onClick={() => updateStatus(s.id, "rescheduled")}><RotateCcw className="h-4 w-4" /> Remarcada</DropdownMenuItem>
                <DropdownMenuItem onClick={() => updateStatus(s.id, "cancelled")}>Cancelada</DropdownMenuItem>
                <DropdownMenuSeparator />
                {!isSupervisionCard && (
                  <>
                    <DropdownMenuItem onClick={() => updatePaymentStatus(s.id, "paid")} className="text-emerald-600">
                      <Check className="h-4 w-4" /> Marcar como pago
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => sendWhatsAppReminder(s)} className="text-green-600">
                      <MessageCircle className="h-4 w-4" /> Cobrar via WhatsApp
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                  </>
                )}
                <DropdownMenuItem onClick={() => promptDelete(s.id)} className="text-destructive">
                  <Trash2 className="h-4 w-4" /> Excluir
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
        <div className={cn("min-w-0", compact ? "mt-0.5 flex items-center gap-2" : "mt-1.5")}>
          {isSupervisionCard ? (
            <p className={cn("text-foreground", compact ? "text-xs" : "text-sm font-medium")}>
              Supervisão
              {s.discussed_patient_name && <span className="text-muted-foreground"> · {s.discussed_patient_name}</span>}
            </p>
          ) : s.patient_id && s.patient_name ? (
            <>
              <p className={cn("text-left font-display font-semibold text-foreground hover:text-primary hover:underline transition-colors cursor-pointer min-w-0 break-words", compact ? "text-xs leading-snug truncate" : "text-sm leading-snug sm:text-base sm:truncate")}
                 onClick={(e) => { e.stopPropagation(); openPatientDrawer(s.patient_id!); }}>
                {s.patient_name}
              </p>
              {(() => {
                if (compact) return null;
                const svcName = s.service_id
                  ? services.find(sv => sv.id === s.service_id)?.name
                  : null;
                const category = patients.find(pt => pt.id === s.patient_id)?.category;
                const supervision = isSupervisionKind(svcName, category);
                return (
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                    <SessionKindTag supervision={supervision} />
                    {!isGenericKindName(svcName) && (
                      <span className="text-xs text-foreground/60">{svcName}</span>
                    )}
                  </div>
                );
              })()}
            </>
          ) : (
            <p className={cn("text-foreground", compact ? "text-xs" : "text-sm font-medium")}>Paciente</p>
          )}
          {compact && (
            <div className="ml-auto flex items-center gap-1.5 shrink-0">
              {sessionMood && (
                <span className={cn("inline-flex items-center gap-0.5 rounded-full border px-1.5 text-[10px] font-semibold", moodTone)} title={moodTitle} aria-label={moodTitle}>
                  <span aria-hidden="true">{moodEmoji}</span>{sessionMood.score.toFixed(0)}
                </span>
              )}
              {registroPendente && (
                <span className="text-amber-600" title="Sessão realizada sem registro clínico" aria-label="Registro pendente">
                  <AlertCircle className="h-3.5 w-3.5" />
                </span>
              )}
              {registroFeito && (
                <span className="text-foreground/45" title="Registro clínico concluído" aria-label="Registro feito">
                  <Check className="h-3.5 w-3.5" />
                </span>
              )}
              {modalityOnline && (s as any).meeting_link && (
                <a href={(s as any).meeting_link} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="text-primary" title="Entrar na sala online" aria-label="Entrar na sala online">
                  <Link2 className="h-3.5 w-3.5" />
                </a>
              )}
              {homeworkSentAt && (
                <span className="text-emerald-600" title="Plano entre sessões enviado" aria-label="Plano entre sessões enviado">
                  <ClipboardList className="h-3.5 w-3.5" />
                </span>
              )}
              {!isSupervisionCard && s.patient_id && (
                <>
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); setReadOpen(true); }}
                    className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-border bg-card text-foreground/70 hover:bg-muted transition-colors"
                    title="Visualizar sessão"
                    aria-label="Visualizar sessão"
                  >
                    <Eye className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); void openEdit(s); }}
                    className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-border bg-card text-foreground/70 hover:bg-muted transition-colors"
                    title="Registro da sessão"
                    aria-label="Registro da sessão"
                  >
                    <Pencil className="h-3 w-3" />
                  </button>
                </>
              )}
            </div>
          )}
        </div>
        {!compact && sessionSummary && (
          <p className="mt-1.5 text-xs text-foreground/75 line-clamp-2 break-words" title={sessionSummary}>
            {sessionSummary}
          </p>
        )}
        {/* Sinalizadores discretos (ícones com tooltip) */}
        {!compact && (
          <div className="flex items-center gap-2 mt-2 flex-wrap">
            {sessionMood && (
              <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold", moodTone)} title={moodTitle}>
                <span aria-hidden="true">{moodEmoji}</span> Humor {sessionMood.score.toFixed(0)}/10
              </span>
            )}
            {registroPendente && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700" title="Sessão realizada sem registro clínico">
                <AlertCircle className="h-3.5 w-3.5" /> Registro pendente
              </span>
            )}
            {registroFeito && (
              <span className="inline-flex items-center gap-1 text-[11px] text-foreground/60" title="Registro clínico concluído">
                <Check className="h-3.5 w-3.5" /> Registro feito
              </span>
            )}
            {hasNewPatientRpd && (
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); setRpdOpen(true); }}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-800 bg-sky-100 border border-sky-300 rounded-full px-2 py-0.5 hover:bg-sky-200 transition-colors"
                title={`RPD preenchido pelo paciente em ${format(new Date(patientRpdAt!), "dd/MM 'às' HH:mm")} — toque para ler`}
              >
                <NotebookPen className="h-3 w-3" /> Novo RPD do paciente
              </button>
            )}
            {!isSupervisionCard && s.patient_id && (
              patientRpdInviteAt ? (
                <span
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-300/70 rounded-full px-2 py-0.5"
                  title={`Último link de RPD enviado em ${format(new Date(patientRpdInviteAt), "dd/MM/yyyy 'às' HH:mm")}`}
                >
                  <Link2 className="h-3 w-3" /> RPD enviado {format(new Date(patientRpdInviteAt), "dd/MM")}
                </span>
              ) : (
                <span
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground bg-muted/60 border border-border rounded-full px-2 py-0.5"
                  title="Nenhum link de RPD enviado a este paciente ainda"
                >
                  <NotebookPen className="h-3 w-3" /> RPD não enviado
                </span>
              )
            )}
            {modalityOnline && (s as any).meeting_link && (
              <a href={(s as any).meeting_link} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline" title="Entrar na sala online">
                <Link2 className="h-3.5 w-3.5" /> Entrar
              </a>
            )}
            {s.confirmation_sent_at && (
              <span
                className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-700 bg-sky-50 border border-sky-200 rounded-full px-2 py-0.5"
                title={`Lembrete enviado em ${format(new Date(s.confirmation_sent_at), "dd/MM 'às' HH:mm")}`}
              >
                <Bell className="h-3 w-3" /> Lembrete enviado
              </span>
            )}
            {s.billing_sent_at && (
              <span
                className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2 py-0.5"
                title={`Cobrança enviada em ${format(new Date(s.billing_sent_at), "dd/MM 'às' HH:mm")}`}
              >
                <DollarSign className="h-3 w-3" /> Cobrança enviada
              </span>
            )}
            {homeworkSentAt && (
              <span className="text-emerald-600" title={`Plano entre sessões enviado em ${format(new Date(homeworkSentAt), "dd/MM 'às' HH:mm")}`} aria-label="Plano entre sessões enviado">
                <ClipboardList className="h-3.5 w-3.5" />
              </span>
            )}
          </div>
        )}

        {/* Planejamento desta sessão: objetivo e retomar (resumido + olhinho) */}
        {!compact && planning && (
          <div className="mt-2 rounded-lg border border-border bg-muted/40 px-2.5 py-2">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1 space-y-1.5">
                {planning.carried && (
                  <p className="text-xs font-semibold text-foreground/70">
                    Planejado na sessão anterior
                  </p>
                )}
                {planning.objetivo && (
                  <div>
                    <p className="text-xs font-semibold text-foreground/70 flex items-center gap-1">
                      <Target className="h-3 w-3" /> Objetivo da próxima sessão
                    </p>
                    <p className="text-[15px] leading-[1.5] text-foreground/85 mt-0.5 break-words whitespace-pre-line line-clamp-2">{planning.objetivo}</p>
                  </div>
                )}
                {planning.retomar && (
                  <div>
                    <p className="text-xs font-semibold text-foreground/70 flex items-center gap-1">
                      <RotateCcw className="h-3 w-3" /> Retomar / Continuidade
                    </p>
                    <p className="text-[15px] leading-[1.5] text-foreground/85 mt-0.5 break-words whitespace-pre-line line-clamp-2">{planning.retomar}</p>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); setPlanOpen(true); }}
                className="shrink-0 inline-flex items-center justify-center h-7 w-7 rounded-full border border-border bg-background text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                aria-label="Ler planejamento completo"
                title="Ler planejamento completo"
              >
                <Eye className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Contexto clínico rápido: combinado / próximo passo da sessão anterior */}
        {!compact && prevPlan && (
          <div className="mt-2 rounded-lg border border-primary/15 bg-primary/[0.04] px-2.5 py-1.5">
            <p className="text-xs font-semibold text-primary/90 flex items-center gap-1">
              <Target className="h-3 w-3" /> Combinado / próximo passo
            </p>
            <p className="text-[15px] leading-[1.5] text-foreground/85 line-clamp-2 mt-0.5 break-words">{prevPlan}</p>
          </div>
        )}

        {/* Ação principal + grupo de ações secundárias */}
        {!compact && !isSupervisionCard && s.patient_id && (
          <div className="mt-3 grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center">
            <Button
              size="sm"
              className="h-8 w-full rounded-lg px-3 text-xs font-semibold gap-1.5 sm:w-auto"
              onClick={(e) => { e.stopPropagation(); void openEdit(s); }}
            >
              <Pencil className="h-3.5 w-3.5" /> Registro da sessão
            </Button>

            <Button
              size="sm"
              variant="outline"
              className="h-8 w-full rounded-lg px-3 text-xs font-semibold gap-1.5 sm:w-auto"
              onClick={(e) => { e.stopPropagation(); setReadOpen(true); }}
              aria-label="Visualizar sessão"
            >
              <Eye className="h-3.5 w-3.5" /> Visualizar
            </Button>

            <div className="grid w-full min-w-0 grid-cols-2 overflow-hidden rounded-lg border border-border divide-x divide-y divide-border sm:inline-flex sm:w-auto sm:divide-y-0">
              <button
                onClick={(e) => { e.stopPropagation(); setHistoryOpen(true); }}
                className="inline-flex min-w-0 items-center justify-center gap-1.5 px-2 h-9 text-[11px] font-medium text-foreground/75 bg-card hover:bg-muted transition-colors sm:h-8 sm:justify-start sm:px-2.5"
              >
                <ClipboardList className="h-3.5 w-3.5" /> Sessões
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); openPatientDrawer(s.patient_id!); }}
                className="inline-flex min-w-0 items-center justify-center gap-1.5 px-2 h-9 text-[11px] font-medium text-foreground/75 bg-card hover:bg-muted transition-colors sm:h-8 sm:justify-start sm:px-2.5"
              >
                <DollarSign className="h-3.5 w-3.5" /> Financeiro
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); void openHomeworkForSession(s); }}
                className="inline-flex min-w-0 items-center justify-center gap-1.5 px-2 h-9 text-center text-[11px] leading-tight font-medium text-foreground/75 bg-card hover:bg-muted transition-colors sm:h-8 sm:justify-start sm:px-2.5 sm:text-left"
              >
                <ClipboardList className="h-3.5 w-3.5" /> Plano entre sessões
              </button>
              <Link
                to={`/app/plano-tratamento?patient=${s.patient_id}`}
                onClick={(e) => e.stopPropagation()}
                className="inline-flex min-w-0 items-center justify-center gap-1.5 px-2 h-9 text-center text-[11px] leading-tight font-medium text-foreground/75 bg-card hover:bg-muted transition-colors sm:h-8 sm:justify-start sm:px-2.5 sm:text-left"
                aria-label={`Abrir plano de tratamento de ${s.patient_name || "paciente"}`}
              >
                <Target className="h-3.5 w-3.5" /> Plano de tratamento
              </Link>
              <button
                onClick={(e) => { e.stopPropagation(); setRpdOpen(true); }}
                className={cn(
                  "inline-flex min-w-0 items-center justify-center gap-1.5 px-2 h-9 text-center text-[11px] leading-tight font-medium transition-colors sm:h-8 sm:justify-start sm:px-2.5 sm:text-left",
                  hasNewPatientRpd
                    ? "text-sky-800 bg-sky-100 hover:bg-sky-200 font-semibold"
                    : "text-foreground/75 bg-card hover:bg-muted"
                )}
                aria-label={`Ver registros RPD de ${s.patient_name || "paciente"}`}
              >
                <NotebookPen className="h-3.5 w-3.5" /> Ver RPD
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); void sendRpdLinkToPatient(s); }}
                className="inline-flex min-w-0 items-center justify-center gap-1.5 px-2 h-9 text-center text-[11px] leading-tight font-semibold transition-colors sm:h-8 sm:justify-start sm:px-2.5 sm:text-left rounded-lg border border-amber-300/70 bg-amber-50 text-amber-700 hover:bg-amber-100"
                aria-label={`Enviar link de RPD para ${s.patient_name || "paciente"}`}
                title="Enviar link de RPD para o paciente"
              >
                <Link2 className="h-3.5 w-3.5" /> Enviar link RPD
              </button>
            </div>
          </div>
        )}

        {!isSupervisionCard && s.patient_id && (
          <div onClick={(e) => e.stopPropagation()}>
            <SessionReadView
              open={readOpen}
              onOpenChange={setReadOpen}
              sessionId={s.id}
              patientId={s.patient_id}
              patientName={s.patient_name}
              scheduledAt={s.scheduled_at}
              durationMinutes={s.duration_minutes}
              status={s.status}
              modality={(s as any).modality}
              price={s.price}
              paymentStatus={s.payment_status}
              notes={s.notes}
              serviceName={s.service_id ? services.find((sv) => sv.id === s.service_id)?.name : "Atendimento clínico"}
            />
          </div>
        )}

        {!isSupervisionCard && s.patient_id && (
          <Sheet open={historyOpen} onOpenChange={setHistoryOpen}>

            <SheetContent side="right" className="w-screen max-w-none sm:max-w-none h-[100dvh] border-0 rounded-none overflow-y-auto overflow-x-hidden p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:p-8" onClick={(e) => e.stopPropagation()}>
              <SheetHeader className="mb-4">
                <SheetTitle className="font-display text-xl">Sessões</SheetTitle>
                <SheetDescription>{s.patient_name}</SheetDescription>
              </SheetHeader>
              {(() => {
                const patientSessions = sessions.filter((x) => x.patient_id === s.patient_id && x.session_type !== "supervision");
                const now = new Date();
                const past = patientSessions.filter((x) => new Date(x.scheduled_at) <= now).sort((a, b) => +new Date(b.scheduled_at) - +new Date(a.scheduled_at));
                const future = patientSessions.filter((x) => new Date(x.scheduled_at) > now).sort((a, b) => +new Date(a.scheduled_at) - +new Date(b.scheduled_at));
                const lastDate = past[0]?.scheduled_at ?? null;
                const nextDate = future[0]?.scheduled_at ?? null;
                const totalRecords = patientSessions.filter((x) => sessionRecordIds.has(x.id)).length;
                return (
                  <PatientSessionsQuickView
                    patientId={s.patient_id!}
                    nextDate={nextDate}
                    lastDate={lastDate}
                    totalRecords={totalRecords}
                    onOpenFullHistory={() => setHistoryOpen(false)}
                    onNavigateAway={() => setHistoryOpen(false)}
                  />
                );
              })()}
            </SheetContent>
          </Sheet>
        )}

        {!isSupervisionCard && s.patient_id && (
          <Sheet open={rpdOpen} onOpenChange={setRpdOpen}>
            <SheetContent side="right" className="w-screen max-w-none sm:max-w-none h-[100dvh] border-0 rounded-none overflow-y-auto overflow-x-hidden p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:p-8" onClick={(e) => e.stopPropagation()}>
              <SheetHeader className="mb-4">
                <SheetTitle className="font-display text-xl">Registros RPD</SheetTitle>
                <SheetDescription>{s.patient_name}</SheetDescription>
              </SheetHeader>
              {rpdOpen && <TccRecords patientId={s.patient_id} readOnly />}
            </SheetContent>
          </Sheet>
        )}

        {/* Sheet com o planejamento completo da sessão */}
        {!isSupervisionCard && planning && (
          <Sheet open={planOpen} onOpenChange={setPlanOpen}>
            <SheetContent side="right" className="w-screen max-w-none sm:max-w-none h-[100dvh] border-0 rounded-none overflow-y-auto overflow-x-hidden p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:p-8" onClick={(e) => e.stopPropagation()}>
              <SheetHeader className="mb-4">
                <SheetTitle className="font-display text-xl">Planejamento da sessão</SheetTitle>
                <SheetDescription>{s.patient_name}</SheetDescription>
              </SheetHeader>
              <div className="space-y-4">
                {planning.carried && (
                  <p className="text-xs font-semibold text-foreground/70">
                    Planejado na sessão anterior
                  </p>
                )}
                {planning.objetivo && (
                  <div className="rounded-lg border border-border bg-muted/40 p-3">
                    <p className="text-xs font-semibold text-foreground/70 flex items-center gap-1 mb-1">
                      <Target className="h-3 w-3" /> Objetivo da próxima sessão
                    </p>
                    <p className="text-[15px] leading-[1.5] text-foreground/90 break-words whitespace-pre-line">{planning.objetivo}</p>
                  </div>
                )}
                {planning.retomar && (
                  <div className="rounded-lg border border-border bg-muted/40 p-3">
                    <p className="text-xs font-semibold text-foreground/70 flex items-center gap-1 mb-1">
                      <RotateCcw className="h-3 w-3" /> Retomar / Continuidade
                    </p>
                    <p className="text-[15px] leading-[1.5] text-foreground/90 break-words whitespace-pre-line">{planning.retomar}</p>
                  </div>
                )}
                {!planning.objetivo && !planning.retomar && (
                  <p className="text-sm text-muted-foreground">Nenhum planejamento registrado para esta sessão.</p>
                )}
              </div>
            </SheetContent>
          </Sheet>
        )}
      </div>
    );
  };

  // ── Seleção de sessões do dia (status em lote, sempre com confirmação) ──
  const renderDaySelectionButton = (dayKey: string, daySessions: Session[]) => (
    <Button
      variant="outline"
      size="sm"
      aria-pressed={selectDayKey === dayKey}
      className={cn(
        "h-8 px-2.5 rounded-[40px] font-display font-semibold text-xs shrink-0 gap-1.5 border-primary/30 text-primary hover:bg-accent/10 hover:text-accent",
        selectDayKey === dayKey && "bg-primary/10",
      )}
      onClick={() => toggleDaySelectMode(dayKey, daySessions)}
    >
      <ListChecks className="h-3.5 w-3.5" />
      {selectDayKey === dayKey ? "Cancelar" : "Selecionar"}
    </Button>
  );

  const renderDaySelectionBar = (dayKey: string, daySessions: Session[]) => {
    if (selectDayKey !== dayKey || daySessions.length === 0) return null;
    const allSelected = selectedIds.size === daySessions.length;
    return (
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-primary/30 bg-primary/5 px-3 py-2">
        <Checkbox
          checked={allSelected ? true : selectedIds.size > 0 ? "indeterminate" : false}
          onCheckedChange={() =>
            setSelectedIds(allSelected ? new Set() : new Set(daySessions.map((s) => s.id)))
          }
          aria-label="Selecionar todas as sessões do dia"
        />
        <span className="text-xs font-display font-semibold text-primary">
          {selectedIds.size} de {daySessions.length} selecionadas
        </span>
        <div className="flex-1" />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="accent" size="sm" disabled={selectedIds.size === 0} className="h-8 rounded-[40px] font-display font-semibold text-xs gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5" /> Alterar status ({selectedIds.size})
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {(Object.keys(statusLabel) as Status[]).map((st) => (
              <DropdownMenuItem key={st} onClick={() => updateStatusBulk(daySessions.filter((s) => selectedIds.has(s.id)), st, "selecionadas do dia")}>
                {statusLabel[st]}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    );
  };

  const renderDaySessionItem = (s: Session, selecting: boolean) =>
    selecting ? (
      <div key={s.id} className="flex items-start gap-1">
        <div className="pl-1 pt-3 shrink-0">
          <Checkbox
            checked={selectedIds.has(s.id)}
            onCheckedChange={() => toggleSessionSelected(s.id)}
            aria-label={`Selecionar sessão das ${format(new Date(s.scheduled_at), "HH:mm")}`}
          />
        </div>
        <div className="flex-1 min-w-0">
          <SessionCard s={s} compact={dense} />
        </div>
      </div>
    ) : (
      <SessionCard key={s.id} s={s} compact={dense} />
    );

  return (
    <div className="min-w-0 space-y-6 overflow-x-clip animate-fade-up">
      <HelpCard
        id="agenda"
        title="Agenda"
        description="A Agenda organiza seus atendimentos e permite acompanhar sessões, confirmações, pagamentos e acessar rapidamente a ficha do paciente."
        sections={[
          { label: "Quando usar", content: "No início do dia para conferir a rotina e ao longo da semana para agendar, confirmar ou reagendar sessões." },
          { label: "Conexões", content: "Sessões geram lembretes ao paciente, entradas no Google Calendar e linhas no Financeiro. Ao editar uma sessão, o Registro Clínico da sessão pode ser preenchido no mesmo modal." },
        ]}
      />
      {/* FAB Nova sessão (mobile) — compacto, acima da bottom nav */}
      <button
        type="button"
        onClick={() => openNew()}
        aria-label="Nova sessão"
        title="Nova sessão"
        className="md:hidden fixed right-3 bottom-24 z-40 inline-flex h-12 w-12 items-center justify-center rounded-full bg-accent/95 text-accent-foreground shadow-elegant backdrop-blur active:scale-95 transition-all"
      >
        <Plus className="h-5 w-5" />
        <span className="sr-only">Nova sessão</span>
      </button>


      <header className="flex min-w-0 max-w-full flex-wrap items-end justify-between gap-3 sticky top-16 md:static z-30 -mx-4 px-4 sm:-mx-6 sm:px-6 -mt-4 pt-4 sm:-mt-6 sm:pt-6 md:m-0 md:p-0 bg-background/95 backdrop-blur md:bg-transparent md:backdrop-blur-none pb-3 md:pb-0">
        <div className="flex items-start gap-3 sm:gap-4 min-w-0">
          <span className="hidden sm:flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent/15 text-accent">
            <CalendarIcon className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground/70">Clínica</p>
            <h1 className="font-display text-2xl sm:text-3xl md:text-4xl font-semibold tracking-tight text-foreground">Agenda</h1>
            <p className="mt-1.5 hidden sm:block text-sm md:text-base text-muted-foreground max-w-2xl">Visualize e organize seus atendimentos. Sessões marcadas aqui viram lembretes para o paciente, entradas no Google Calendar e linhas no Financeiro.</p>
          </div>
        </div>
        <div className="flex w-full min-w-0 items-center gap-2 overflow-x-auto no-scrollbar sm:w-auto sm:flex-wrap sm:overflow-visible">

          <RefreshButton />
          <Button
            type="button"
            variant={gcalConnected ? "outline" : "secondary"}
            size="sm"
            onClick={gcalConnected ? disconnectGcal : connectGcal}
            disabled={gcalLoading}
             className="shrink-0 min-w-0 rounded-[40px] font-display font-semibold sm:flex-none"

            title={gcalConnected ? "Google Calendar conectado — clique para desconectar" : "Conectar Google Calendar"}
          >
            {gcalLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : gcalConnected ? (
              <CheckCircle2 className="h-4 w-4 text-green-600" />
            ) : (
              <CalendarIcon className="h-4 w-4" />
            )}
            <span className="hidden sm:inline">{gcalConnected ? "Google Calendar" : "Conectar Google"}</span>
            <span className="sm:hidden">{gcalConnected ? "Conectado" : "Google"}</span>
          </Button>
          {gcalConnected && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={syncAllExistingToGcal}
              disabled={bulkSyncing}
              className="shrink-0 min-w-0 rounded-[40px] font-display font-semibold sm:flex-none"
              title="Cria eventos no Google Calendar para todas as sessões futuras ainda não sincronizadas"
            >
              {bulkSyncing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              <span className="hidden sm:inline">
                {bulkSyncing && bulkProgress ? `Sincronizando ${bulkProgress.done}/${bulkProgress.total}` : "Sincronizar existentes"}
              </span>
              <span className="sm:hidden">{bulkSyncing ? "..." : "Sincronizar"}</span>
            </Button>
          )}
        <Button
          variant="outline"
          size="sm"
          onClick={() => { setEditingPersonalEvent(null); setPersonalEventOpen(true); }}
          className="hidden rounded-[40px] font-display font-semibold border-amber-300 text-amber-800 hover:bg-amber-50 hover:text-amber-900 sm:inline-flex"
        >
          <Plus className="h-4 w-4" /> Compromisso pessoal
        </Button>
        <Dialog open={open} onOpenChange={(v) => { if (!v) { newGuard.guardClose(() => { clearSessionDraft(); setNewSessionExpanded(false); setOpen(false); }, () => { setNewSessionExpanded(false); setOpen(false); }); } else { setOpen(true); } }}>

          <DialogTrigger asChild>
            <Button variant="accent" size="sm" onClick={() => openNew()} className="hidden rounded-[40px] font-display font-semibold w-full sm:inline-flex sm:w-auto sm:size-default">
              <Plus className="h-4 w-4" /> Nova sessão
            </Button>
          </DialogTrigger>
          <DialogContent
            className={cn(
              "overflow-x-hidden overflow-y-auto p-4 sm:p-6 transition-all duration-200",
              newSessionExpanded
                ? "w-screen max-w-[100vw] h-[100dvh] max-h-[100dvh] rounded-none border-0"
                : "w-[calc(100vw-1rem)] max-w-2xl max-h-[90dvh]"
            )}
            onPointerDownOutside={(e) => e.preventDefault()}
            onInteractOutside={(e) => e.preventDefault()}
          >
            <DialogHeader className="flex flex-row items-center justify-between gap-4">
              <div className="text-left">
                <DialogTitle className="font-display text-2xl">Nova sessão</DialogTitle>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="shrink-0"
                aria-label={newSessionExpanded ? "Sair da tela cheia" : "Expandir para tela cheia"}
                title={newSessionExpanded ? "Sair da tela cheia" : "Expandir para tela cheia"}
                onClick={() => setNewSessionExpanded((v) => !v)}
              >
                {newSessionExpanded ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}
              </Button>
            </DialogHeader>
            {draftRestored && (
              <div className="rounded-lg bg-accent/20 border border-accent/30 px-3 py-2 text-sm text-muted-foreground flex items-center justify-between gap-2">
                <span>📝 Rascunho recuperado. Continue de onde parou.</span>
                <Button variant="ghost" size="sm" className="h-auto py-1 px-2 text-xs" onClick={() => { clearSessionDraft(); setFormRaw({ ...emptySessionForm, date: form.date }); }}>Descartar</Button>
              </div>
            )}
            {patients.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6">Cadastre um paciente ativo antes de agendar.</p>
            ) : (
              <form onSubmit={handleSave} className="space-y-4">
                <div className="space-y-2">
                  <Label>Tipo de compromisso</Label>
                  <Select value={form.service_id || form.session_type} onValueChange={(v) => {
                    if (v === "clinical" || v === "supervision") {
                      setForm({ ...form, session_type: v as SessionType, service_id: "" });
                    } else {
                      const svc = services.find(s => s.id === v);
                      const svcPrice = svc ? Number(svc.price) : 0;
                      setForm({
                        ...form,
                        session_type: "clinical",
                        service_id: v,
                        // Só sobrescreve o valor se o serviço tiver preço cadastrado (> 0).
                        // Assim, mudar de serviço não zera o valor digitado manualmente.
                        price: svcPrice > 0 ? String(svcPrice) : form.price,
                      });
                    }
                  }}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="clinical">Automático (Atendimento clínico)</SelectItem>
                      {services.length > 0 && services.map(svc => (
                        <SelectItem key={svc.id} value={svc.id}>
                          {svc.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {form.session_type === "clinical" && (
                  <div className="space-y-2">
                    <Label>Paciente *</Label>
                    <Select value={form.patient_id} onValueChange={(v) => setForm({ ...form, patient_id: v })}>
                      <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                      <SelectContent>{patients.map((p) => <SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>)}</SelectContent>
                    </Select>
                    {patientMonthCount && (
                      <div className="rounded-xl bg-muted/50 border border-border p-3 text-sm space-y-1">
                        <p className="font-medium text-foreground">
                          {patientMonthCount.count === 0 ? "Nenhuma sessão neste mês — sessão única" : `${patientMonthCount.count} ${patientMonthCount.count === 1 ? "sessão" : "sessões"} neste mês`}
                          {patientMonthCount.count > 0 && <span className="text-muted-foreground font-normal"> (esta será a {patientMonthCount.count + 1}ª)</span>}
                        </p>
                        {patientMonthCount.dates.length > 0 && <p className="text-xs text-muted-foreground">Dias: {patientMonthCount.dates.join(", ")}</p>}
                      </div>
                    )}
                  </div>
                )}
                {form.session_type === "supervision" && (
                  <div className="space-y-2">
                    <Label>Paciente discutido (opcional)</Label>
                    <Select value={form.discussed_patient_id} onValueChange={(v) => setForm({ ...form, discussed_patient_id: v })}>
                      <SelectTrigger><SelectValue placeholder="Nenhum" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="">Nenhum</SelectItem>
                        {patients.map((p) => <SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="date">Data *</Label>
                    <Input id="date" type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="time">Horário *</Label>
                    <Input id="time" type="time" required value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Tipo de agendamento</Label>
                  <Select value={form.recurrence} onValueChange={(v) => setForm({ ...form, recurrence: v as "single" | "recurring" })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="single">Sessão única</SelectItem>
                      <SelectItem value="recurring">Sessões recorrentes</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {form.recurrence === "single" ? (
                  <div className="rounded-xl border border-border bg-muted/40 px-3 py-2.5">
                    <p className="text-xs font-medium text-foreground">Data prevista de pagamento</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      No dia da sessão{form.date ? ` — ${format(parse(form.date, "yyyy-MM-dd", new Date()), "dd/MM/yyyy")}` : ""}
                    </p>
                  </div>
                ) : null}
                {form.recurrence === "recurring" && (
                  <div className="rounded-xl bg-muted/50 border border-border p-3 space-y-3">
                    <div className="space-y-2">
                      <Label htmlFor="payment_due_date">Data prevista de pagamento</Label>
                      <Input
                        id="payment_due_date"
                        type="date"
                        value={form.payment_due_date}
                        onChange={(e) => setForm({ ...form, payment_due_date: e.target.value })}
                      />
                      <p className="text-[11px] text-muted-foreground">
                        Se deixar em branco, cada sessão usa a própria data.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <Label htmlFor="rec_count">Quantidade</Label>
                        <Input id="rec_count" type="number" min="2" max="52" value={form.recurrence_count} onChange={(e) => setForm({ ...form, recurrence_count: Math.max(2, Number(e.target.value)) })} />
                      </div>
                      <div className="space-y-2">
                        <Label>Intervalo</Label>
                        <Select value={form.recurrence_interval} onValueChange={(v) => setForm({ ...form, recurrence_interval: v as "weekly" | "biweekly" })}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="weekly">Semanal</SelectItem>
                            <SelectItem value="biweekly">Quinzenal</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>Forma de pagamento do plano</Label>
                      <Select value={form.payment_plan} onValueChange={(v) => setForm({ ...form, payment_plan: v as "per_session" | "single_payment" })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="per_session">Por sessão</SelectItem>
                          <SelectItem value="single_payment">Pagamento único</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    {(() => {
                      const patient = patients.find((p) => p.id === form.patient_id);
                      const unitPrice = form.price ? Number(form.price) : (patient?.session_price ?? 0);
                      const total = unitPrice * form.recurrence_count;
                      const dates = Array.from({ length: form.recurrence_count }, (_, i) => {
                        const custom = form.custom_dates?.[i];
                        return custom
                          ? parse(custom, "yyyy-MM-dd", new Date())
                          : addDays(parse(`${form.date} ${form.time}`, "yyyy-MM-dd HH:mm", new Date()), i * (form.recurrence_interval === "biweekly" ? 14 : 7));
                      });
                      return (
                        <div className="rounded-lg bg-card border border-border p-3 text-sm space-y-1.5">
                          <p className="font-medium text-foreground">📋 {form.recurrence_count} sessões — Total: <span className="text-accent font-bold">R$ {total.toFixed(2)}</span></p>
                          <p className="text-xs text-muted-foreground">
                            {form.payment_plan === "single_payment"
                              ? `💳 1 lançamento financeiro de R$ ${total.toFixed(2)}`
                              : `💳 ${form.recurrence_count}x R$ ${unitPrice.toFixed(2)}`}
                          </p>
                          <p className="text-xs text-muted-foreground">📅 Toque em uma data para trocar o dia:</p>
                          <div className="flex flex-wrap gap-1.5">
                            {dates.map((d, i) => (
                              <Popover key={i}>
                                <PopoverTrigger asChild>
                                  <button type="button" className={cn("rounded-md border px-2 py-1 text-xs font-medium hover:bg-muted", form.custom_dates?.[i] ? "border-accent text-accent" : "border-border text-foreground")}>
                                    {format(d, "dd/MM")}
                                  </button>
                                </PopoverTrigger>
                                <PopoverContent className="w-auto p-0" align="start">
                                  <Calendar
                                    mode="single"
                                    selected={d}
                                    defaultMonth={d}
                                    locale={ptBR}
                                    onSelect={(nd) => {
                                      if (!nd) return;
                                      setForm((f) => ({ ...f, custom_dates: { ...(f.custom_dates || {}), [i]: format(nd, "yyyy-MM-dd") } }));
                                    }}
                                    initialFocus
                                    className={cn("p-3 pointer-events-auto")}
                                  />
                                </PopoverContent>
                              </Popover>
                            ))}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>Modalidade</Label>
                    <Select value={form.modality} onValueChange={(v) => setForm({ ...form, modality: v as "presencial" | "online" })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="presencial"><span className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" /> Presencial</span></SelectItem>
                        <SelectItem value="online"><span className="flex items-center gap-1.5"><Video className="h-3.5 w-3.5" /> Online</span></SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {form.modality === "online" && (
                    <div className="space-y-2">
                      <Label htmlFor="meeting_link">Link da sessão</Label>
                      <Input id="meeting_link" type="url" placeholder="https://meet.google.com/..." value={form.meeting_link} onChange={(e) => setForm({ ...form, meeting_link: e.target.value })} />
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="dur">Duração (min)</Label>
                    <Input id="dur" type="number" min="10" max="480" value={form.duration_minutes} onChange={(e) => setForm({ ...form, duration_minutes: Number(e.target.value) })} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="price">Valor (R$)</Label>
                    <Input id="price" type="number" step="0.01" min="0" placeholder="Auto" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="notes">Observações</Label>
                  <Textarea id="notes" rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                </div>
                {form.session_type === "clinical" && (
                  <ClinicalV2Block
                    value={{
                      wellbeing_score: form.wellbeing_score,
                      wellbeing_source: form.wellbeing_source,
                      patient_context: form.patient_context,
                      clinical_observation: form.clinical_observation,
                      emotions: form.emotions,
                      attention_flag: form.attention_flag,
                      themes: form.themes,
                      engagement: form.engagement,
                      private_notes: form.private_notes,
                    }}
                    onChange={(patch) => setForm({ ...form, ...patch })}
                  />
                )}

                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => newGuard.guardClose(() => { clearSessionDraft(); setOpen(false); }, () => setOpen(false))}>Cancelar</Button>
                  <Button type="submit" variant="accent" disabled={saving}>
                    {saving && <Loader2 className="h-4 w-4 animate-spin" />} Agendar
                  </Button>
                </DialogFooter>
              </form>
            )}
          </DialogContent>
        </Dialog>
        </div>
      </header>

      {/* ── Painel do período (topo) ── */}
      <div className="mt-3 sm:mt-4">
          {/* ── Resumo do período (segue o dia/mês selecionado) ── */}
          {(() => {
            const summary = agendaSummary;
            const cutoffLabel = format(summary.cutoff, "dd/MM");
            const periodLabel = `até ${cutoffLabel}`;

            const Item = ({ icon: Icon, label, value, tone, onClick }: { icon: any; label: string; value: number; tone: string; onClick?: () => void }) => {
              const Tag: any = onClick ? "button" : "div";
              return (
                <Tag
                  onClick={onClick}
                  type={onClick ? "button" : undefined}
                  className={cn(
                    "flex min-h-16 min-w-0 w-full items-center gap-2 rounded-xl border border-border bg-card px-2.5 py-2.5 text-left sm:gap-3 sm:px-3",
                    onClick && "transition-colors hover:bg-muted/60 hover:border-primary/30 cursor-pointer"
                  )}
                >
                  <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg", tone)}>
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium leading-tight text-foreground/70 break-words">{label}</p>
                    <p className="mt-1 font-display text-lg font-semibold text-foreground leading-none">{value}</p>
                  </div>
                </Tag>
              );
            };

            const allZero = summary.todayCount === 0 && summary.pendingRecords === 0 && summary.pendingPayments === 0 && summary.moodCount === 0;

            return (
              <>
                {loading || loadingPending ? (
                  <MetricSkeleton count={4} className="mb-2 lg:grid-cols-4" />
                ) : (
                  <div className="grid min-w-0 grid-cols-2 gap-2 mb-2 lg:grid-cols-4">
                    <Item icon={CalendarCheck} label={summary.labels.sessions} value={summary.todayCount} tone="bg-primary/10 text-primary" onClick={() => { goToDate(selectedDate); setViewTab("day"); }} />
                    <Item icon={AlertCircle} label={`${summary.labels.pendingRecords} (${periodLabel})`} value={summary.pendingRecords} tone="bg-amber-100 text-amber-700" onClick={() => setPendingRecordsOpen(true)} />
                    <Item icon={Wallet} label={`${summary.labels.pendingPayments} (${periodLabel})`} value={summary.pendingPayments} tone="bg-emerald-100 text-emerald-700" onClick={() => setPendingPaymentsOpen(true)} />
                    <Item icon={HeartPulse} label={summary.labels.mood} value={summary.moodCount} tone="bg-lilac/40 text-foreground" />
                  </div>
                )}
                {!loading && !loadingPending && allZero && (
                  <div className="mb-4 rounded-xl border border-dashed border-border bg-muted/30 px-4 py-3 text-center text-sm text-muted-foreground">
                    Nenhuma sessão ou pendência para este período.
                    <button
                      type="button"
                      onClick={() => openNew(selectedDate)}
                      className="ml-1 inline font-medium text-primary underline-offset-2 hover:underline"
                    >
                      Agendar uma sessão
                    </button>
                  </div>
                )}
                <Sheet open={pendingRecordsOpen} onOpenChange={setPendingRecordsOpen}>
                  <SheetContent side="right" className="w-full sm:max-w-lg overflow-y-auto">
                    <SheetHeader className="mb-4">
                      <SheetTitle className="font-display text-xl">Registros pendentes</SheetTitle>
                      <SheetDescription>
                        Sessões realizadas que ainda não têm registro clínico ({periodLabel})
                      </SheetDescription>
                    </SheetHeader>
                    {summary.pendingRecordList.length === 0 ? (
                      <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-muted/30 px-4 py-8 text-center">
                        <ClipboardList className="h-8 w-8 text-muted-foreground/60" />
                        <div>
                          <p className="text-sm font-medium text-foreground">Tudo em dia por aqui ✨</p>
                          <p className="text-xs text-muted-foreground mt-1">Nenhum registro pendente {periodLabel}.</p>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {summary.pendingRecordList.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => { setPendingRecordsOpen(false); navigate(`/app/registro-sessao?patient=${s.patient_id}&session=${s.id}${agendaReturnParam()}`); }}
                            className="w-full text-left rounded-xl border border-border bg-card px-3 py-2.5 hover:bg-muted/60 hover:border-primary/30 transition-colors"
                          >
                            <p className="font-display text-sm font-semibold text-foreground">{s.patient_name || "Paciente"}</p>
                            <p className="text-xs text-foreground/70">{format(new Date(s.scheduled_at), "dd/MM/yyyy 'às' HH:mm")}</p>
                          </button>
                        ))}
                      </div>
                    )}
                  </SheetContent>
                </Sheet>
                <Sheet open={pendingPaymentsOpen} onOpenChange={setPendingPaymentsOpen}>
                  <SheetContent side="right" className="w-full sm:max-w-lg overflow-y-auto">
                    <SheetHeader className="mb-4">
                      <SheetTitle className="font-display text-xl">Pagamentos pendentes</SheetTitle>
                      <SheetDescription>
                        Sessões já realizadas com pagamento em aberto ({periodLabel})
                      </SheetDescription>
                    </SheetHeader>
                    {summary.pendingPaymentList.length === 0 ? (
                      <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-muted/30 px-4 py-8 text-center">
                        <Wallet className="h-8 w-8 text-muted-foreground/60" />
                        <div>
                          <p className="text-sm font-medium text-foreground">Nenhum pagamento pendente ✨</p>
                          <p className="text-xs text-muted-foreground mt-1">Todas as sessões {periodLabel} estão quitadas.</p>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {summary.pendingPaymentList.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => { setPendingPaymentsOpen(false); navigate(`/app/financeiro?filter=atrasados`); }}
                            className="w-full text-left rounded-xl border border-border bg-card px-3 py-2.5 hover:bg-muted/60 hover:border-primary/30 transition-colors flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="font-display text-sm font-semibold text-foreground truncate">{s.patient_name || "Paciente"}</p>
                              <p className="text-xs text-foreground/70">{format(new Date(s.scheduled_at), "dd/MM/yyyy 'às' HH:mm")}</p>
                            </div>
                            {s.price != null && (
                              <span className="font-display text-sm font-semibold text-foreground shrink-0">R$ {Number(s.price).toFixed(2)}</span>
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </SheetContent>
                </Sheet>
              </>
            );

          })()}
      </div>

      {/* ── ZONA SUPERIOR: Calendar + day sessions ── */}
      <div className="space-y-4 pb-5" style={{ borderBottom: "0.5px solid hsl(var(--border))" }}>
        <div className="space-y-4">

          {/* Patient banner */}
          {selectedPatientName && (
            <div className="flex items-center gap-2.5 rounded-2xl bg-primary/8 border border-primary/20 px-4 py-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
                <User className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-foreground/70">Paciente selecionado</p>
                <p className="font-display text-base font-semibold text-foreground truncate">{selectedPatientName}</p>
              </div>
              <button
                onClick={() => setPatientFilter("all")}
                className="ml-auto shrink-0 inline-flex items-center gap-1 text-xs font-display font-semibold text-primary hover:underline"
              >
                <X className="h-3.5 w-3.5" /> Limpar filtro
              </button>
            </div>
          )}

          {/* Toggle de filtros — apenas mobile */}
          {isMobile && (
            <button
              type="button"
              onClick={() => setFiltersOpen((v) => !v)}
              className="flex w-full items-center justify-between rounded-full border border-border bg-card px-4 py-2 text-xs font-display font-semibold text-muted-foreground"
            >
              <span className="inline-flex items-center gap-2">
                <Filter className="h-3.5 w-3.5" />
                Filtros
                {(serviceFilter !== "all" || patientFilter !== "all" || reminderFilter || billingFilter || statusFilter !== "all") && (
                  <span className="rounded-full bg-accent px-1.5 py-0.5 text-[10px] text-accent-foreground">
                    {(serviceFilter !== "all" ? 1 : 0) + (patientFilter !== "all" ? 1 : 0) + (reminderFilter ? 1 : 0) + (billingFilter ? 1 : 0) + (statusFilter !== "all" ? 1 : 0)}
                  </span>
                )}
              </span>
              <ChevronDown className={cn("h-4 w-4 transition-transform", filtersOpen && "rotate-180")} />
            </button>
          )}

          {/* ── Filtros ── */}
          <div className={cn("overflow-hidden rounded-2xl border border-border bg-card shadow-card", isMobile && !filtersOpen && "hidden")}>
            <div className="hidden items-center gap-2 border-b border-border/70 bg-muted/30 px-4 py-2 sm:flex">
              <Filter className="h-3.5 w-3.5 text-muted-foreground" />
              <p className="text-[11px] font-display font-semibold text-muted-foreground">Filtros</p>
            </div>

            <div className="border-b border-border/70 px-3 py-3 sm:px-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
                <span className="shrink-0 text-[11px] font-semibold text-muted-foreground sm:w-32">Período</span>
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  {patients.length > 0 && (
                    <Select value={patientFilter} onValueChange={setPatientFilter}>
                      <SelectTrigger className="h-9 w-full min-w-0 rounded-full text-xs font-display font-semibold sm:w-60">
                        <SelectValue placeholder="Filtrar por paciente" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Todos os pacientes</SelectItem>
                        {patients.map((p) => (
                          <SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                  <Select
                    value={String(currentMonth.getMonth() + 1)}
                    onValueChange={(v) => {
                      const newMonth = new Date(currentMonth.getFullYear(), Number(v) - 1, 1);
                      goToMonth(newMonth);
                    }}
                  >
                    <SelectTrigger disabled={loading} className="h-9 w-full min-w-0 rounded-full text-xs font-display font-semibold sm:w-36">
                      <SelectValue placeholder="Mês" />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.from({ length: 12 }, (_, i) => (
                        <SelectItem key={i + 1} value={String(i + 1)}>
                          {format(new Date(2024, i, 1), "MMMM", { locale: ptBR })}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select
                    value={String(currentMonth.getFullYear())}
                    onValueChange={(v) => {
                      const newMonth = new Date(Number(v), currentMonth.getMonth(), 1);
                      goToMonth(newMonth);
                    }}
                  >
                    <SelectTrigger disabled={loading} className="h-9 w-full min-w-0 rounded-full text-xs font-display font-semibold sm:w-24">
                      <SelectValue placeholder="Ano" />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.from({ length: 11 }, (_, i) => {
                        const year = new Date().getFullYear() - 5 + i;
                        return <SelectItem key={year} value={String(year)}>{year}</SelectItem>;
                      })}
                    </SelectContent>
                  </Select>
                  {patientFilter !== "all" && (
                    <button
                      onClick={() => setPatientFilter("all")}
                      className="shrink-0 px-3 py-1.5 rounded-full text-xs font-display font-semibold border border-border text-muted-foreground hover:bg-muted"
                    >
                      Limpar
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="border-b border-border/70 px-3 py-3 sm:px-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
                <span className="shrink-0 text-[11px] font-semibold text-muted-foreground sm:w-32">Tipo de atendimento</span>
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <button
                    onClick={() => setServiceFilter("all")}
                    className={cn(
                      "shrink-0 whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-display font-semibold transition-colors border",
                      serviceFilter === "all"
                        ? "bg-accent text-accent-foreground border-accent"
                        : "bg-background text-muted-foreground border-border hover:bg-muted"
                    )}
                  >
                    Todos
                  </button>
                  {services.map((svc) => (
                    <button
                      key={svc.id}
                      onClick={() => setServiceFilter(svc.id)}
                      className={cn(
                        "shrink-0 max-w-[78vw] truncate whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-display font-semibold transition-colors border sm:max-w-none",
                        serviceFilter === svc.id
                          ? "bg-accent text-accent-foreground border-accent"
                          : "bg-background text-muted-foreground border-border hover:bg-muted"
                      )}
                    >
                      {svc.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="border-b border-border/70 px-3 py-3 sm:px-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
                <span className="shrink-0 text-[11px] font-semibold text-muted-foreground sm:w-32">Status</span>
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <button
                    onClick={() => setStatusFilter("all")}
                    className={cn(
                      "shrink-0 whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-display font-semibold transition-colors border",
                      statusFilter === "all"
                        ? "bg-accent text-accent-foreground border-accent"
                        : "bg-background text-muted-foreground border-border hover:bg-muted"
                    )}
                  >
                    Todos os status
                  </button>
                  {(Object.keys(statusLabel) as Status[]).map((st) => (
                    <button
                      key={st}
                      onClick={() => setStatusFilter(statusFilter === st ? "all" : st)}
                      className={cn(
                        "shrink-0 whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-display font-semibold transition-colors border",
                        statusFilter === st
                          ? statusClass[st]
                          : "bg-background text-muted-foreground border-border hover:bg-muted"
                      )}
                    >
                      {statusLabel[st]}
                    </button>
                  ))}
                  {statusFilter !== "all" && (
                    <button
                      onClick={() => setStatusFilter("all")}
                      className="shrink-0 whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-display font-semibold border border-border text-muted-foreground hover:bg-muted"
                    >
                      Limpar
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="px-3 py-3 sm:px-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
                <span className="shrink-0 text-[11px] font-semibold text-muted-foreground sm:w-32">Comunicação</span>
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <button
                    onClick={() => setReminderFilter((v) => !v)}
                    className={cn(
                      "shrink-0 inline-flex items-center gap-1.5 whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-display font-semibold transition-colors border",
                      reminderFilter
                        ? "bg-sky-100 text-sky-800 border-sky-300"
                        : "bg-background text-muted-foreground border-border hover:bg-muted"
                    )}
                  >
                    <Bell className="h-3.5 w-3.5" />
                    Lembrete enviado
                  </button>
                  <button
                    onClick={() => setBillingFilter((v) => !v)}
                    className={cn(
                      "shrink-0 inline-flex items-center gap-1.5 whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-display font-semibold transition-colors border",
                      billingFilter
                        ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                        : "bg-background text-muted-foreground border-border hover:bg-muted"
                    )}
                  >
                    <DollarSign className="h-3.5 w-3.5" />
                    Cobrança enviada
                  </button>
                  {(reminderFilter || billingFilter) && (
                    <button
                      onClick={() => { setReminderFilter(false); setBillingFilter(false); }}
                      className="shrink-0 whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-display font-semibold border border-border text-muted-foreground hover:bg-muted"
                    >
                      Limpar
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>




          <Tabs value={viewTab} onValueChange={setViewTab}>
            {/* Cabeçalho unificado: visão + navegação de data + nova sessão */}
            {(() => {
              const goPrev = () => {
                if (viewTab === "month") goToMonth(subMonths(currentMonth, 1));
                else if (viewTab === "week") goToWeek(addWeeks(weekStart, -1));
                else goToDate(addDays(selectedDate, -1));
              };
              const goNext = () => {
                if (viewTab === "month") goToMonth(addMonths(currentMonth, 1));
                else if (viewTab === "week") goToWeek(addWeeks(weekStart, 1));
                else goToDate(addDays(selectedDate, 1));
              };
              const label = viewTab === "month"
                ? format(currentMonth, "MMMM yyyy", { locale: ptBR })
                : viewTab === "week"
                  ? `${format(weekStart, "dd/MM")} — ${format(addDays(weekStart, 6), "dd/MM")}`
                  : format(selectedDate, "EEE, dd 'de' MMM 'de' yyyy", { locale: ptBR });

              return (
                <div className="mb-3 grid min-w-0 grid-cols-1 gap-2 overflow-hidden rounded-2xl bg-card border border-border shadow-card px-2.5 py-2 sm:flex sm:flex-wrap sm:items-center">
                  <TabsList className="grid w-full grid-cols-3 bg-muted/60 gap-0.5 p-0.5 h-8 rounded-[40px] sm:flex sm:w-auto sm:shrink-0">
                    <TabsTrigger value="day" className="h-7 min-w-0 px-1.5 rounded-[40px] text-xs font-display font-semibold text-muted-foreground data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-none sm:px-2.5"><CalendarCheck className="h-3.5 w-3.5 mr-1 inline shrink-0" /> Dia</TabsTrigger>
                    <TabsTrigger value="week" className="h-7 min-w-0 px-1.5 rounded-[40px] text-xs font-display font-semibold text-muted-foreground data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-none sm:px-2.5"><CalendarRange className="h-3.5 w-3.5 mr-1 inline shrink-0" /> Semana</TabsTrigger>
                    <TabsTrigger value="month" className="h-7 min-w-0 px-1.5 rounded-[40px] text-xs font-display font-semibold text-muted-foreground data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-none sm:px-2.5"><CalendarDays className="h-3.5 w-3.5 mr-1 inline shrink-0" /> Mês</TabsTrigger>
                  </TabsList>

                  <div className="flex w-full items-center gap-1 sm:flex-1">
                    <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label="Anterior" onClick={goPrev}>
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <p className="min-w-0 flex-1 truncate text-center font-display text-[11px] font-semibold capitalize sm:text-left sm:text-sm">{label}</p>
                    <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label="Próximo" onClick={goNext}>
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                    <Button variant="outline" size="sm" title="Redefinir para hoje" aria-label="Redefinir para hoje" className="h-8 px-3 text-xs rounded-[40px] font-display font-semibold bg-primary/5 border-primary/25 text-primary hover:bg-primary/10 hover:text-primary shrink-0" onClick={resetToToday}>
                      Hoje
                    </Button>

                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    aria-pressed={dense}
                    title={dense ? "Modo compacto ativo — mostrar cards completos" : "Modo compacto — ver mais atendimentos por tela"}
                    className={cn(
                      "hidden h-8 px-2.5 text-xs rounded-[40px] font-display font-semibold shrink-0 gap-1.5 sm:inline-flex",
                      dense && "bg-primary/10 border-primary/30 text-primary hover:bg-primary/15 hover:text-primary"
                    )}
                    onClick={toggleDense}
                  >
                    <Rows3 className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Compacto</span>
                  </Button>

                  <Button variant="accent" size="sm" className="hidden h-8 rounded-[40px] font-display font-semibold shrink-0 sm:inline-flex" onClick={() => openNew(selectedDate)}>
                    <Plus className="h-3.5 w-3.5" /> Nova sessão
                  </Button>

                  {/* Status em massa: aplica a todas as sessões do período visível */}
                  {(() => {
                    const bulkTargets = viewTab === "day" ? selectedDaySessions
                      : viewTab === "week" ? weekSessions
                      : monthFilteredSessions;
                    if (bulkTargets.length === 0) return null;
                    return (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="outline" size="sm" className="h-8 px-2.5 text-xs rounded-[40px] font-display font-semibold shrink-0 gap-1.5 w-full sm:w-auto">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Status em todas ({bulkTargets.length})
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {(Object.keys(statusLabel) as Status[]).map((st) => (
                            <DropdownMenuItem key={st} onClick={() => updateStatusBulk(bulkTargets, st, viewTab === "day" ? "do dia" : viewTab === "week" ? "da semana" : "do mês")}>
                              {statusLabel[st]}
                            </DropdownMenuItem>
                          ))}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    );
                  })()}

                  {/* Desfaz a última alteração de status em lote, restaurando os status anteriores */}
                  {lastBulkUndo && lastBulkUndo.length > 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={undoSaving}
                      onClick={() => undoLastBulk()}
                      className="h-8 px-2.5 text-xs rounded-[40px] font-display font-semibold shrink-0 gap-1.5 border-amber-500/40 text-amber-700 hover:bg-amber-500/10"
                    >
                      {undoSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Undo2 className="h-3.5 w-3.5" />}
                      Desfazer em lote ({lastBulkUndo.length})
                    </Button>
                  )}
                </div>
              );
            })()}


            {/* ── MONTH VIEW ── */}
            <TabsContent value="month">
              <div className="space-y-4">

                {loading ? (
                  <CalendarSkeleton mode="month" />
                ) : (
                  <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-[1fr_1fr] [&>*]:min-w-0">
                    {/* Calendar grid */}
                     <div className="min-w-0 rounded-2xl bg-card border border-border shadow-card p-2.5 sm:p-4">
                      <div className="grid grid-cols-7 gap-1 mb-2">
                        {WEEKDAY_NAMES.map((d) => (
                          <div key={d} className="text-center text-[11px] font-medium text-foreground/70 py-1">{d}</div>
                        ))}
                      </div>
                      <div className="grid grid-cols-7 gap-1">
                        {monthGrid.map((cell, i) => {
                          if (!cell) return <div key={`empty-${i}`} className="aspect-square" />;
                          const dateKey = format(cell, "yyyy-MM-dd");
                          const hasSessions = daysWithSessions.has(dateKey);
                          const isSelected = isSameDay(cell, selectedDate);
                          const isToday = isSameDay(cell, new Date());
                          const dayCount = sessionsByDay(cell).length;
                          const hasPersonal = personalEventsForDay(cell).length > 0;
                          return (
                             <button
                              key={dateKey}
                              onClick={() => goToDate(cell)}
                              className={cn(
                                 "aspect-square min-w-0 rounded-lg sm:rounded-xl flex flex-col items-center justify-center gap-0.5 transition-all text-xs sm:text-sm leading-none",
                                isSelected ? "bg-accent text-accent-foreground ring-2 ring-accent/40 font-bold"
                                  : isToday ? "bg-primary/10 text-primary font-semibold"
                                    : "hover:bg-muted/50 text-foreground"
                              )}
                            >
                              <span>{format(cell, "d")}</span>
                              {hasSessions || hasPersonal ? (
                                <span className="flex items-center gap-0.5 h-3">
                                  {hasSessions && (
                                    <span className={cn(
                                      "w-1.5 h-1.5 rounded-full shrink-0",
                                      isSelected ? "bg-accent-foreground" : "bg-primary"
                                    )} />
                                  )}
                                  {hasPersonal && <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-amber-500" />}
                                  {dayCount > 1 && <span className={cn("text-[8px] leading-none", isSelected ? "text-accent-foreground" : "text-primary")}>{dayCount}</span>}
                                </span>
                              ) : (
                                <span className="h-3" />
                              )}

                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Day detail */}
                     <div className="min-w-0 rounded-2xl bg-card border border-border shadow-card p-3 sm:p-4">
                      <div className="flex min-w-0 items-center justify-between gap-2 mb-4">
                        <div className="min-w-0">
                          <p className="truncate font-display text-lg font-semibold capitalize">
                            {format(selectedDate, "EEEE", { locale: ptBR })}
                          </p>
                          <p className="text-sm text-muted-foreground">{format(selectedDate, "dd 'de' MMMM", { locale: ptBR })}</p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <DayBulkStatusMenu targets={selectedDaySessions} onPick={(st) => updateStatusBulk(selectedDaySessions, st, "do dia")} />
                          {renderDaySelectionButton("month-day", selectedDaySessions)}
                          <Button variant="accent" size="sm" className="rounded-[40px] font-display font-semibold" onClick={() => openNew(selectedDate)}>
                            <Plus className="h-3.5 w-3.5" /> Nova
                          </Button>
                        </div>
                      </div>
                      {renderDaySelectionBar("month-day", selectedDaySessions)}
                      {selectedDayTimeline.length === 0 ? (
                        <div className="py-8 text-center text-muted-foreground">
                          <CalendarIcon className="h-10 w-10 mx-auto mb-2 opacity-30" />
                          <p className="text-sm">
                            {selectedPatientName
                              ? `${selectedPatientName} não tem sessões neste dia`
                              : "Nenhuma sessão neste dia"}
                          </p>
                          <Button variant="ghost" size="sm" className="mt-2" onClick={() => openNew(selectedDate)}>
                            + Agendar sessão
                          </Button>
                        </div>
                      ) : (
                        <div className="space-y-2 max-h-[50vh] overflow-y-auto">
                          {dayWindow.visible.map((item) =>
                            item.kind === "session"
                              ? renderDaySessionItem(item.session!, selectDayKey === "month-day")
                              : <PersonalEventCard key={`pe-${item.event!.id}-${item.at}`} event={item.event!} compact onClick={() => openPersonalEvent(item.event!)} />
                          )}
                          {dayWindow.hasMore && (
                            <div ref={dayWindow.sentinelRef} className="py-2 text-center text-xs text-muted-foreground">
                              Carregando mais…
                            </div>
                          )}
                        </div>
                      )}
                      <div className="mt-3 border-t border-border pt-3">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="w-full text-xs text-amber-800 hover:bg-amber-50"
                          onClick={() => openPersonalEvent(null)}
                        >
                          <Plus className="h-3.5 w-3.5" /> Compromisso pessoal
                        </Button>
                      </div>
                    </div>


                    {/* Lista do mês para o paciente filtrado */}
                    {selectedPatientName && (
                      <div className="xl:col-span-2 rounded-2xl bg-card border border-border shadow-card p-4">
                        <div className="flex items-center justify-between mb-3">
                          <p className="font-display text-sm font-semibold text-foreground">
                            Sessões de {selectedPatientName} em {format(currentMonth, "MMMM yyyy", { locale: ptBR })}
                          </p>
                          <span className="text-xs text-muted-foreground">
                            {monthFilteredSessions.length} {monthFilteredSessions.length === 1 ? "sessão" : "sessões"}
                          </span>
                        </div>
                        {monthFilteredSessions.length === 0 ? (
                          <p className="text-sm text-muted-foreground py-4 text-center">
                            Nenhuma sessão deste paciente neste mês.
                          </p>
                        ) : (
                          <div className="space-y-2 max-h-[50vh] overflow-y-auto">
                            {monthSessionsWindow.visible.map((s) => <SessionCard key={s.id} s={s} compact={dense} showDate />)}
                            {monthSessionsWindow.hasMore && (
                              <div ref={monthSessionsWindow.sentinelRef} className="py-2 text-center text-xs text-muted-foreground">
                                Carregando mais sessões…
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </TabsContent>

            {/* ── WEEK VIEW ── */}
            <TabsContent value="week">
              <div className="space-y-4">

                {loading ? (
                  <CalendarSkeleton mode="week" />
                ) : isMobile ? (
                  /* ── COMPACT MOBILE WEEK ── */
                  <div className="space-y-3">
                    {/* Weekday strip */}
                    <div className="grid w-full min-w-0 grid-cols-7 gap-0.5 rounded-2xl bg-card border border-border shadow-card p-1.5 sm:gap-1 sm:p-2">
                      {weekDays.map((day) => {
                        const items = sessionsByDay(day);
                        const isToday = isSameDay(day, new Date());
                        const isSelected = isSameDay(day, selectedDate);
                        return (
                          <button
                            key={day.toISOString()}
                            onClick={() => goToDate(day)}
                            className={cn(
                              "flex flex-col items-center gap-0.5 py-1.5 rounded-xl transition-colors",
                              isSelected ? "bg-accent text-accent-foreground" :
                                isToday ? "bg-accent/15 text-accent" : "hover:bg-secondary/40 text-foreground"
                            )}
                            aria-label={format(day, "EEEE dd/MM", { locale: ptBR })}
                          >
                            <span className="text-[11px] font-medium opacity-80">
                              {format(day, "EEEEEE", { locale: ptBR })}
                            </span>
                            <span className="text-base font-display font-bold leading-none">
                              {format(day, "dd")}
                            </span>
                            <span className={cn(
                              "mt-0.5 h-1.5 w-1.5 rounded-full",
                              items.length === 0 ? "bg-transparent" :
                                isSelected ? "bg-accent-foreground" : "bg-accent"
                            )} />
                          </button>
                        );
                      })}
                    </div>

                    {/* Selected day header + add */}
                    <div className="flex items-center justify-between gap-2 px-1">
                      <p className="font-display text-sm font-semibold capitalize text-foreground truncate">
                        {format(selectedDate, "EEEE, dd 'de' MMM", { locale: ptBR })}
                      </p>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <DayBulkStatusMenu targets={selectedDaySessions} onPick={(st) => updateStatusBulk(selectedDaySessions, st, "do dia")} />
                        {renderDaySelectionButton("week-day", selectedDaySessions)}
                        <Button variant="accent" size="sm" className="h-8 px-3 rounded-[40px] font-display font-semibold text-xs" onClick={() => openNew(selectedDate)}>
                          <Plus className="h-3.5 w-3.5" /> Nova
                        </Button>
                      </div>
                    </div>
                    {renderDaySelectionBar("week-day", selectedDaySessions)}

                    {/* Linha do tempo do dia (sessões + compromissos pessoais) */}
                    {selectedDayTimeline.length === 0 ? (
                      <button
                        onClick={() => openNew(selectedDate)}
                        className="w-full rounded-2xl border border-dashed border-border bg-card/50 py-8 text-sm text-muted-foreground hover:text-accent hover:border-accent/40 transition-colors text-center"
                      >
                        Dia livre — toque para agendar
                      </button>
                    ) : (
                      <div className="space-y-2">
                        {dayWindow.visible.map((item) =>
                          item.kind === "session"
                            ? renderDaySessionItem(item.session!, selectDayKey === "week-day")
                            : <PersonalEventCard key={`pe-${item.event!.id}-${item.at}`} event={item.event!} compact onClick={() => openPersonalEvent(item.event!)} />
                        )}
                        {dayWindow.hasMore && (
                          <div ref={dayWindow.sentinelRef} className="py-2 text-center text-xs text-muted-foreground">
                            Carregando mais…
                          </div>
                        )}
                      </div>
                    )}

                    <div className="space-y-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full rounded-[40px] border-amber-300 text-amber-800 hover:bg-amber-50 text-xs"
                        onClick={() => openPersonalEvent(null)}
                      >
                        <Plus className="h-3.5 w-3.5" /> Compromisso pessoal
                      </Button>
                    </div>
                  </div>

                ) : (
                  <div className="space-y-2">
                    {weekDays.map((day) => {
                      const items = sessionsByDay(day);
                      const isToday = isSameDay(day, new Date());
                      return (
                        <div key={day.toISOString()} className="rounded-2xl bg-card border border-border shadow-card overflow-hidden">
                          {/* Day header */}
                          <div className={cn(
                            "flex items-center justify-between gap-2 px-3 sm:px-5 py-2 sm:py-3 border-b",
                            isToday ? "bg-accent/10 border-accent/20" : "bg-secondary/30 border-border"
                          )}>
                            <p className={cn("font-display font-semibold capitalize text-sm sm:text-base truncate", isToday ? "text-accent" : "text-foreground")}>
                              {format(day, "EEEE", { locale: ptBR })}, {format(day, "dd/MM")}
                            </p>
                            <div className="flex items-center gap-1 shrink-0">
                              <DayBulkStatusMenu targets={items} onPick={(st) => updateStatusBulk(items, st, "do dia")} />
                              {renderDaySelectionButton(`wk-${format(day, "yyyy-MM-dd")}`, items)}
                              <Button variant="ghost" size="sm" className="text-xs text-muted-foreground hover:text-accent shrink-0 px-2" onClick={() => openNew(day)}>
                                <Plus className="h-3.5 w-3.5 sm:mr-1" /> <span className="hidden sm:inline">adicionar</span>
                              </Button>
                            </div>
                          </div>
                          {renderDaySelectionBar(`wk-${format(day, "yyyy-MM-dd")}`, items)}
                          {/* Sessions rows */}
                          {items.length === 0 ? (
                            <button onClick={() => openNew(day)} className="w-full text-sm text-muted-foreground/50 hover:text-accent py-4 transition-colors text-center">
                              Nenhuma sessão — clique para agendar
                            </button>
                          ) : (
                            <div className="divide-y divide-border">
                              {items.map((s) => {
                                const isSupervisionRow = s.session_type === "supervision";
                                const svcName = s.service_id
                                  ? services.find(sv => sv.id === s.service_id)?.name
                                  : (isSupervisionRow ? null : "Atendimento clínico");
                                const selectingRow = selectDayKey === `wk-${format(day, "yyyy-MM-dd")}`;
                                return (
                                  <div
                                    key={s.id}
                                    onClick={() => (selectingRow ? toggleSessionSelected(s.id) : openEdit(s))}
                                    className={cn(
                                      "flex items-center gap-2 sm:gap-3 px-3 sm:px-5 py-2.5 sm:py-3 hover:bg-secondary/30 cursor-pointer transition-colors group",
                                      selectingRow && selectedIds.has(s.id) && "bg-primary/5",
                                    )}
                                  >
                                    {selectingRow && (
                                      <Checkbox
                                        className="shrink-0"
                                        checked={selectedIds.has(s.id)}
                                        onCheckedChange={() => toggleSessionSelected(s.id)}
                                        onClick={(e) => e.stopPropagation()}
                                        aria-label={`Selecionar sessão das ${format(new Date(s.scheduled_at), "HH:mm")}`}
                                      />
                                    )}
                                    {/* Time */}
                                    <span className="font-display text-xs sm:text-sm font-semibold text-primary w-10 sm:w-12 shrink-0">
                                      {format(new Date(s.scheduled_at), "HH:mm")}
                                    </span>
                                    {/* Divider */}
                                    <div className="w-px h-8 bg-border shrink-0 hidden sm:block" />
                                    {/* Name + type */}
                                    <div className="flex-1 min-w-0">
                                      <p className="font-medium text-xs sm:text-sm text-foreground truncate">
                                        {isSupervisionRow ? "Supervisão" : s.patient_name || "Paciente"}
                                        {isSupervisionRow && s.discussed_patient_name && <span className="text-muted-foreground"> · {s.discussed_patient_name}</span>}
                                      </p>
                                      <div className="mt-0.5 flex min-w-0 items-center gap-1.5">
                                        <SessionKindTag
                                          supervision={isSupervisionRow || isSupervisionKind(svcName, patients.find(pt => pt.id === s.patient_id)?.category)}
                                          className="px-2 py-0 text-[10px] leading-4"
                                        />
                                        {svcName && !isSupervisionRow && !isGenericKindName(svcName) && (
                                          <span className="text-[10px] sm:text-xs text-muted-foreground truncate">{svcName}</span>
                                        )}
                                      </div>
                                    </div>
                                    {/* Status + Payment */}
                                    <div className="flex min-w-0 flex-wrap items-center justify-end gap-1">
                                      {(() => {
                                        const StatusIcon = isSupervisionRow ? GraduationCap : statusIcon[s.status];
                                        const label = isSupervisionRow ? "Supervisão" : statusLabel[s.status];
                                        return (
                                          <span
                                            role="status"
                                            aria-label={`Status: ${label}`}
                                            className={cn(PILL_COMPACT, "gap-1", isSupervisionRow ? "bg-serene/20 text-serene border-serene/30" : statusClass[s.status])}
                                          >
                                            <StatusIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                                            {label}
                                          </span>
                                        );
                                      })()}
                                      {!isSupervisionRow && s.price != null && (() => {
                                        const PayIcon = paymentStatusIcon[s.payment_status];
                                        return (
                                          <span
                                            aria-label={`Pagamento: ${paymentStatusLabel[s.payment_status]}`}
                                            className={cn(PILL_COMPACT, "gap-1", paymentStatusClass[s.payment_status])}
                                          >
                                            <PayIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                                            {paymentStatusLabel[s.payment_status]}
                                          </span>
                                        );
                                      })()}
                                      {!isSupervisionRow && s.price != null && <span className={cn("inline-flex max-w-full items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold leading-snug shadow-sm", /Plano \d+ sess/i.test(s.notes ?? "") ? "border-primary/40 bg-primary/15 text-foreground" : "border-gold/50 bg-gold/15 text-foreground")}>{/Plano \d+ sess/i.test(s.notes ?? "") ? `Plano de atendimento${s.notes?.match(/\((\d+\/\d+)\)/)?.[1] ? ` · Sessão ${s.notes.match(/\((\d+\/\d+)\)/)![1]}` : ""}` : "Sessão avulsa"}</span>}
                                      {s.confirmation_sent_at && (
                                        <span
                                          className="inline-flex items-center gap-1 text-[10px] font-medium text-sky-700 bg-sky-50 border border-sky-200 rounded-full px-1.5 py-0.5"
                                          title={`Lembrete enviado em ${format(new Date(s.confirmation_sent_at), "dd/MM 'às' HH:mm")}`}
                                        >
                                          <Bell className="h-3 w-3" /> Lembrete
                                        </span>
                                      )}
                                      {s.billing_sent_at && (
                                        <span
                                          className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-1.5 py-0.5"
                                          title={`Cobrança enviada em ${format(new Date(s.billing_sent_at), "dd/MM")}`}
                                        >
                                          <DollarSign className="h-3 w-3" /> Cobrança
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                          {/* Compromissos pessoais do dia */}
                          {personalEventsForDay(day).length > 0 && (
                            <div className="space-y-1.5 border-t border-amber-200/60 bg-amber-50/20 p-2">
                              {personalEventsForDay(day).map((ev) => (
                                <PersonalEventCard key={ev.id} event={ev} compact onClick={() => openPersonalEvent(ev)} />
                              ))}
                            </div>
                          )}
                        </div>

                      );
                    })}
                  </div>
                )}
              </div>
            </TabsContent>

            {/* ── DAY VIEW ── */}
            <TabsContent value="day">
              <div className="space-y-4">

                {loading ? (
                  <ListSkeleton count={5} />
                ) : selectedDayTimeline.length === 0 ? (
                          <div className="rounded-2xl border border-dashed border-border bg-card/50 px-4 py-10 text-center sm:p-14">
                    <CalendarIcon className="h-12 w-12 mx-auto text-muted-foreground/40" />
                    <p className="mt-4 font-display text-lg font-medium text-foreground/70">
                      {selectedPatientName ? "Sem sessões" : "Dia livre"}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {selectedPatientName
                        ? `${selectedPatientName} não tem sessões agendadas para este dia.`
                        : "Nenhuma sessão agendada para este dia."}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex justify-end">
                      {renderDaySelectionButton("day-view", selectedDaySessions)}
                    </div>
                    {renderDaySelectionBar("day-view", selectedDaySessions)}
                    {dayWindow.visible.map((item) =>
                      item.kind === "session"
                        ? renderDaySessionItem(item.session!, selectDayKey === "day-view")
                        : <PersonalEventCard key={`pe-${item.event!.id}-${item.at}`} event={item.event!} onClick={() => openPersonalEvent(item.event!)} />
                    )}
                    {dayWindow.hasMore && (
                      <div ref={dayWindow.sentinelRef} className="py-2 text-center text-xs text-muted-foreground">
                        Carregando mais…
                      </div>
                    )}
                  </div>
                )}

                <Button
                  variant="outline"
                  size="sm"
                  className="w-full rounded-[40px] border-amber-300 text-amber-800 hover:bg-amber-50 text-xs"
                  onClick={() => openPersonalEvent(null)}
                >
                  <Plus className="h-3.5 w-3.5" /> Compromisso pessoal
                </Button>
              </div>
            </TabsContent>

          </Tabs>
        </div>
      </div>

      {/* "Sessões do Mês" foi movido para o módulo Financeiro (menu Financeiro). */}

      {/* ── Histórico de status da sessão ── */}
      <Dialog open={!!historySession} onOpenChange={(v) => { if (!v) setHistorySession(null); }}>
        <DialogContent className="w-full max-w-md mx-auto p-4 sm:p-6 max-sm:fixed max-sm:bottom-0 max-sm:top-auto max-sm:left-0 max-sm:right-0 max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-t-2xl max-sm:rounded-b-none max-sm:border-b-0 max-sm:w-full max-sm:max-h-[85dvh] max-sm:data-[state=open]:slide-in-from-bottom max-sm:data-[state=closed]:slide-out-to-bottom">
          <DialogHeader>
            <DialogTitle className="font-display text-xl flex items-center gap-2">
              <History className="h-5 w-5 text-primary" /> Histórico de status
            </DialogTitle>
            <DialogDescription>
              {historySession && `${format(new Date(historySession.scheduled_at), "dd/MM/yyyy 'às' HH:mm")} · ${historySession.patient_name || "Sessão"}`}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-wrap gap-2">
            {([["all", "Todo o período"], ["7", "Últimos 7 dias"], ["30", "Últimos 30 dias"], ["90", "Últimos 90 dias"]] as const).map(([key, label]) => (
              <Button
                key={key}
                type="button"
                size="sm"
                variant={historyPeriod === key ? "secondary" : "outline"}
                className="h-8 text-xs"
                aria-pressed={historyPeriod === key}
                onClick={() => setHistoryPeriod(key)}
              >
                {label}
              </Button>
            ))}
          </div>
          <div className="max-h-[50vh] overflow-y-auto">
            {historyLoading ? (
              <div className="flex items-center justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
            ) : historyLogs.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">Nenhuma mudança de status registrada ainda para esta sessão.</p>
            ) : historyFiltered.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">Nenhuma mudança de status no período selecionado.</p>
            ) : (
              <ul className="space-y-2 py-1">
                {historyFiltered.map((log) => (
                  <li key={log.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl border border-border px-3 py-2.5">
                    <div className="text-sm min-w-0">
                      <span className="text-muted-foreground">{log.from_status ? statusLabel[log.from_status as Status] ?? log.from_status : "—"}</span>
                      <span className="mx-1.5 text-muted-foreground">→</span>
                      <span className="font-medium text-foreground">{statusLabel[log.to_status as Status] ?? log.to_status}</span>
                    </div>
                    <span className="text-xs text-muted-foreground shrink-0">{format(new Date(log.changed_at), "dd/MM/yyyy HH:mm")}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Edit Session Dialog ── */}
      <Dialog open={editOpen} onOpenChange={(v) => { if (!v) { editGuard.guardClose(() => setEditOpen(false), () => setEditOpen(false)); } else { setEditOpen(true); } }}>
        <DialogContent className="inset-0 w-auto max-w-none h-[100dvh] max-h-[100dvh] rounded-none border-0 translate-x-0 translate-y-0 p-0 gap-0 grid grid-rows-[auto_minmax(0,1fr)] overflow-hidden" onPointerDownOutside={(e) => e.preventDefault()} onInteractOutside={(e) => e.preventDefault()}>
          <DialogHeader className="px-4 sm:px-8 pt-4 pb-3 pr-12 border-b border-border bg-background text-left">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <DialogTitle className="font-display text-lg sm:text-2xl leading-tight">Editar sessão</DialogTitle>
                {(() => {
                  const session = sessions.find((s) => s.id === editSessionId);
                  if (!session?.patient_name) return null;
                  return <p className="text-sm text-muted-foreground truncate">{session.patient_name}</p>;
                })()}
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label="Visualizar registro da sessão"
                className="shrink-0 gap-1.5 mr-8 h-9 w-9 p-0 sm:h-9 sm:w-auto sm:px-3"
                title="Visualizar registro da sessão (formato documento)"
                onClick={() => setEditReadOpen(true)}
                disabled={!editSessionId}
              >
                <Eye className="h-4 w-4" />
                <span className="hidden sm:inline">Visualizar</span>
              </Button>
            </div>
          </DialogHeader>
          {(() => {
            const session = sessions.find((s) => s.id === editSessionId);
            return (
              <SessionReadView
                open={editReadOpen}
                onOpenChange={setEditReadOpen}
                sessionId={editSessionId}
                patientId={session?.patient_id ?? null}
                patientName={session?.patient_name ?? null}
                scheduledAt={session?.scheduled_at ?? null}
                durationMinutes={session?.duration_minutes ?? null}
                status={session?.status ?? null}
                modality={session?.modality ?? null}
                price={session?.price ?? null}
                paymentStatus={session?.payment_status ?? null}
                notes={session?.notes ?? null}
              />
            );
          })()}

          <form onSubmit={handleEditSave} className="flex flex-col min-h-0 overflow-hidden">
            <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain [-webkit-overflow-scrolling:touch] [&>*]:w-full [&>*]:max-w-[1100px] [&>*]:mx-auto px-4 sm:px-8 pt-4 pb-6 space-y-4">
            <div className="flex sm:hidden gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => document.getElementById("edit-plano-entre-sessoes")?.scrollIntoView({ behavior: "smooth", block: "start" })}
                className="shrink-0 rounded-full border border-border bg-card px-3 py-1.5 text-[11px] font-medium text-foreground/75"
              >
                Ir para Plano entre Sessões
              </button>
            </div>

            {/* Tipo de compromisso / Serviço */}
            <div className="space-y-2">
              <Label>Tipo de compromisso</Label>
              <Select value={editForm.service_id || editForm.session_type} onValueChange={(v) => {
                if (v === "clinical" || v === "supervision") {
                  setEditForm({ ...editForm, session_type: v as SessionType, service_id: "" });
                } else {
                  const svc = services.find(s => s.id === v);
                  const svcPrice = svc ? Number(svc.price) : 0;
                  setEditForm({
                    ...editForm,
                    session_type: "clinical",
                    service_id: v,
                    // Mantém o valor digitado quando o serviço não tem preço cadastrado.
                    price: svcPrice > 0 ? String(svcPrice) : editForm.price,
                  });
                }
              }}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="clinical">Automático (Atendimento clínico)</SelectItem>
                  
                  
                  {services.length > 0 && services.map(svc => (
                    <SelectItem key={svc.id} value={svc.id}>
                      {svc.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {/* Data e horário */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="edit-session-date">Data</Label>
                <Popover open={editDatePickerOpen} onOpenChange={setEditDatePickerOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      id="edit-session-date"
                      type="button"
                      variant="outline"
                      className="w-full min-w-0 justify-between font-normal text-left px-3"
                      aria-label="Alterar data da sessão"
                    >
                      <span>{editForm.date ? format(parse(editForm.date, "yyyy-MM-dd", new Date()), "dd/MM/yyyy") : "Escolher data"}</span>
                      <CalendarIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto max-w-[calc(100vw-2rem)] p-2 pointer-events-auto" align="start">
                    <div className="flex items-center gap-2 px-1 pt-1">
                      <select
                        aria-label="Mês da sessão"
                        value={editCalendarMonth.getMonth()}
                        onChange={(e) => setEditCalendarMonth(new Date(editCalendarMonth.getFullYear(), Number(e.target.value), 1))}
                        className="h-9 min-w-0 flex-1 rounded-md border border-input bg-background px-2 text-sm text-foreground"
                      >
                        {Array.from({ length: 12 }, (_, month) => (
                          <option key={month} value={month}>{format(new Date(2024, month, 1), "MMMM", { locale: ptBR })}</option>
                        ))}
                      </select>
                      <select
                        aria-label="Ano da sessão"
                        value={editCalendarMonth.getFullYear()}
                        onChange={(e) => setEditCalendarMonth(new Date(Number(e.target.value), editCalendarMonth.getMonth(), 1))}
                        className="h-9 w-20 rounded-md border border-input bg-background px-2 text-sm text-foreground"
                      >
                        {Array.from({ length: 101 }, (_, index) => 2000 + index).map((year) => (
                          <option key={year} value={year}>{year}</option>
                        ))}
                      </select>
                    </div>
                    <Calendar
                      mode="single"
                      selected={editForm.date ? parse(editForm.date, "yyyy-MM-dd", new Date()) : undefined}
                      month={editCalendarMonth}
                      onMonthChange={setEditCalendarMonth}
                      onSelect={(date) => {
                        if (date) {
                          setEditForm({ ...editForm, date: format(date, "yyyy-MM-dd") });
                          setEditDatePickerOpen(false);
                        }
                      }}
                      locale={ptBR}
                      className="p-3 pointer-events-auto"
                    />
                  </PopoverContent>
                </Popover>
              </div>
              <div className="space-y-2">
                <Label>Horário</Label>
                <Input type="time" value={editForm.time} onChange={(e) => setEditForm({ ...editForm, time: e.target.value })} />
              </div>
            </div>
            {/* Tipo de agendamento */}
            <div className="space-y-2">
              <Label>Tipo de agendamento</Label>
              <Select value={editForm.recurrence} onValueChange={(v) => setEditForm({ ...editForm, recurrence: v as "single" | "recurring" })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="single">Sessão única</SelectItem>
                  <SelectItem value="recurring">Sessões recorrentes</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {editForm.recurrence === "recurring" && (
              <div className="rounded-xl bg-muted/50 border border-border p-3 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>Quantidade</Label>
                    <Input type="number" min="2" max="52" value={editForm.recurrence_count} onChange={(e) => setEditForm({ ...editForm, recurrence_count: Math.max(2, Number(e.target.value)) })} />
                  </div>
                  <div className="space-y-2">
                    <Label>Intervalo</Label>
                    <Select value={editForm.recurrence_interval} onValueChange={(v) => setEditForm({ ...editForm, recurrence_interval: v as "weekly" | "biweekly" })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="weekly">Semanal</SelectItem>
                        <SelectItem value="biweekly">Quinzenal</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Forma de pagamento do plano</Label>
                  <Select value={editForm.payment_plan} onValueChange={(v) => setEditForm({ ...editForm, payment_plan: v as "per_session" | "single_payment" })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="per_session">Por sessão</SelectItem>
                      <SelectItem value="single_payment">Pagamento único</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Status</Label>
                <Select value={editForm.status} onValueChange={(v) => setEditForm({ ...editForm, status: v as Status })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(Object.entries(statusLabel) as [Status, string][]).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Pagamento</Label>
                <Select value={editForm.payment_status} onValueChange={(v) => setEditForm({ ...editForm, payment_status: v as PaymentStatus })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">Pendente</SelectItem>
                    <SelectItem value="paid">Pago</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Modalidade</Label>
                <Select value={editForm.modality} onValueChange={(v) => setEditForm({ ...editForm, modality: v as "presencial" | "online" })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="presencial"><span className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" /> Presencial</span></SelectItem>
                    <SelectItem value="online"><span className="flex items-center gap-1.5"><Video className="h-3.5 w-3.5" /> Online</span></SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {editForm.modality === "online" && (
                <div className="space-y-2 col-span-2 sm:col-span-1">
                  <Label>Link da sessão</Label>
                  <Input type="url" placeholder="https://meet.google.com/..." value={editForm.meeting_link} onChange={(e) => setEditForm({ ...editForm, meeting_link: e.target.value })} />
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Duração (min)</Label>
                <Input type="number" min="10" max="480" value={editForm.duration_minutes} onChange={(e) => setEditForm({ ...editForm, duration_minutes: Number(e.target.value) })} />
              </div>
              <div className="space-y-2">
                <Label>Valor (R$)</Label>
                <Input type="number" step="0.01" min="0" value={editForm.price} onChange={(e) => setEditForm({ ...editForm, price: e.target.value })} />
              </div>
            </div>
            {(() => {
              const session = sessions.find((s) => s.id === editSessionId);
              if (session?.session_type === "supervision") return null;
              return (
                <div className="space-y-3">
                  {editProgressId && (
                    <div className="flex justify-end">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-destructive text-xs h-7 px-2"
                        onClick={async () => {
                          await supabase.from("patient_progress").delete().eq("id", editProgressId);
                          setEditProgressId(null);
                          setEditFormRaw((prev) => ({
                            ...prev,
                            wellbeing_score: "", wellbeing_source: "",
                            patient_context: "", clinical_observation: "",
                            emotions: [], attention_flag: "not_assessed",
                            legacy_mood: null, legacy_note: "",
                          }));
                          toast.success("Registro clínico excluído");
                        }}
                      >
                        <Trash2 className="h-3 w-3 mr-1" /> Excluir registro
                      </Button>
                    </div>
                  )}
                  <ClinicalV2Block
                    value={{
                      wellbeing_score: editForm.wellbeing_score,
                      wellbeing_source: editForm.wellbeing_source,
                      patient_context: editForm.patient_context,
                      clinical_observation: editForm.clinical_observation,
                      emotions: editForm.emotions,
                      attention_flag: editForm.attention_flag,
                      themes: editForm.themes,
                      engagement: editForm.engagement,
                      private_notes: editForm.private_notes,
                    }}
                    onChange={(patch) => setEditForm({ ...editForm, ...patch })}
                    legacyMood={editForm.legacy_mood}
                    legacyNote={editForm.legacy_note}
                    legacyDate={session?.scheduled_at ?? null}
                    dataModel={editForm.data_model}
                  />
                  <TherapistActivation
                    patientId={session?.patient_id ?? null}
                    sessionDate={editForm.date || format(new Date(), "yyyy-MM-dd")}
                  />
                </div>
              );
            })()}
            <div className="space-y-2">
              <Label>Observações</Label>
              <Textarea rows={3} value={editForm.notes} onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })} />
            </div>

            {(() => {
              const session = sessions.find((s) => s.id === editSessionId);
              if (!session?.patient_id || session.session_type === "supervision") return null;
              return (
                <>
                  {/* ── Planejamento da Próxima Sessão (inline) ── */}
                  <section
                    className="rounded-xl border p-4 space-y-3"
                    style={{ borderColor: "hsl(var(--border))", background: "hsl(var(--card))", borderLeft: "3px solid hsl(var(--gold))" }}
                  >
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-2">
                        <Target className="h-4 w-4" style={{ color: "hsl(var(--gold))" }} />
                        <div>
                          <h3 className="font-display text-sm font-semibold text-foreground">Planejamento da Próxima Sessão</h3>
                          <p className="text-xs text-muted-foreground">
                            {planningTargetSessionId
                              ? "Vinculado à próxima sessão futura já agendada deste paciente."
                              : "Sem próxima sessão agendada. Ao preencher a data, uma nova será criada ao salvar."}
                          </p>
                        </div>
                      </div>
                    </div>
                    <SessionPlanningForm
                      value={planningValue}
                      onChange={(patch) => setPlanningValue((prev) => ({ ...prev, ...patch }))}
                      planGoals={planningPlanGoals}
                      planTechniques={planningPlanTechniques}
                      scheduledAtLocked={!!planningTargetSessionId}
                      linkedToSession={!!planningTargetSessionId}
                      onSave={planningPatientId ? () => savePlanningFromSheet({ silent: true }) : undefined}
                      onAutoSave={() => savePlanningFromSheet({ silent: true })}
                      savedAt={planningSavedAt}
                      saving={planningSaving}
                      autoSave
                      helperText={
                        planningTargetSessionId
                          ? "Este planejamento fica vinculado à próxima sessão já agendada e aparece automaticamente quando ela for aberta."
                          : "Sem próxima sessão agendada. O planejamento fica salvo como pendente e será vinculado quando você agendar."
                      }
                    />

                  </section>

                  {/* ── Plano entre Sessões (inline, atrelado à sessão atual) ── */}
                  <section
                    id="edit-plano-entre-sessoes"
                    className="rounded-xl border p-3 sm:p-4 space-y-3 min-w-0 overflow-hidden scroll-mt-4"
                    style={{ borderColor: "hsl(var(--border))", background: "hsl(var(--card))", borderLeft: "3px solid hsl(var(--moss))" }}
                  >

                    <div className="flex items-start gap-2 min-w-0">
                      <NotebookPen className="h-4 w-4 shrink-0 mt-0.5" style={{ color: "hsl(var(--moss))" }} />
                      <div className="min-w-0">
                        <h3 className="font-display text-sm font-semibold text-foreground">Plano entre Sessões</h3>
                        <p className="text-xs text-muted-foreground">Combinados e ações do paciente até a próxima sessão. Salva automaticamente.</p>
                      </div>
                    </div>
                    {(() => {
                      const p = patients.find((pp) => pp.id === session.patient_id);
                      return (
                        <HomeworkPlanForm
                          patientId={session.patient_id}
                          sessionId={session.id}
                          initialTask={homeworkTask}
                          hideFooter
                          showRecordPicker={false}
                          patientName={p?.full_name ?? session.patient_name ?? null}
                          patientPhone={p?.phone ?? null}
                          homeworkToken={p?.homework_token ?? null}
                          onSaved={(t) => { setHomeworkTask(t); setHomeworkExists(true); }}
                        />
                      );
                    })()}
                  </section>
                </>
              );
            })()}
            </div>
            <DialogFooter className="flex-row items-center gap-2 shrink-0 z-20 px-4 sm:px-8 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] bg-background border-t border-border !max-w-none">

              <Button
                type="button" variant="ghost" size="icon"
                className="text-destructive shrink-0 h-10 w-10 sm:mr-auto sm:w-auto sm:px-3"
                aria-label="Excluir sessão"
                onClick={() => { if (editSessionId) { promptDelete(editSessionId); } }}
              >
                <Trash2 className="h-4 w-4" /> <span className="hidden sm:inline">Excluir sessão</span>
              </Button>
              <Button type="button" variant="outline" className="flex-1 sm:flex-none h-10" onClick={() => editGuard.guardClose(() => setEditOpen(false))}>Cancelar</Button>
              <Button type="submit" variant="accent" className="flex-1 sm:flex-none h-10" disabled={editSaving || loadingEditProgress}>
                {(editSaving || loadingEditProgress) && <Loader2 className="h-4 w-4 animate-spin" />} Salvar
              </Button>
            </DialogFooter>
            </form>
        </DialogContent>
      </Dialog>

      {/* ── Plano entre Sessões (vinculado à sessão atual) ── */}
      <Dialog open={homeworkOpen} onOpenChange={setHomeworkOpen}>
        <DialogContent
          className={
            homeworkFullscreen
              ? "w-screen max-w-none h-[100dvh] max-h-[100dvh] rounded-none border-0 translate-x-0 translate-y-0 left-0 top-0 overflow-y-auto overflow-x-hidden p-4 sm:p-8"
              : "w-[95vw] max-w-[900px] max-h-[90vh] overflow-y-auto overflow-x-hidden p-4 sm:p-6"
          }
        >
          <DialogHeader>
            <DialogTitle className="font-display text-xl sm:text-2xl flex items-center gap-2 pr-20">
              <NotebookPen className="h-5 w-5 shrink-0 text-primary" />
              <span className="min-w-0">{homeworkTask ? "Editar Plano entre Sessões" : "Novo Plano entre Sessões"}</span>
            </DialogTitle>
          </DialogHeader>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setHomeworkFullscreen((v) => !v)}
            className="absolute right-12 top-3 h-9 gap-1.5 px-2 text-muted-foreground hover:text-foreground"
            aria-label={homeworkFullscreen ? "Sair da tela cheia" : "Tela cheia"}
          >
            {homeworkFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            <span className="hidden sm:inline text-xs">{homeworkFullscreen ? "Sair da tela cheia" : "Tela cheia"}</span>
          </Button>
          {(() => {
            const fromEdit = sessions.find((s) => s.id === editSessionId);
            const patientId = homeworkPatientId ?? fromEdit?.patient_id ?? null;
            const sessionId = homeworkSessionId ?? fromEdit?.id ?? null;
            if (!patientId) return null;
            const p = patients.find((pp) => pp.id === patientId);
            return (
              <HomeworkPlanForm
                patientId={patientId}
                sessionId={sessionId}
                initialTask={homeworkTask}
                showRecordPicker={false}
                submitLabel="Salvar e fechar"
                patientName={p?.full_name ?? null}
                patientPhone={p?.phone ?? null}
                homeworkToken={p?.homework_token ?? null}
                onSaved={(saved) => { setHomeworkTask(saved); setHomeworkExists(true); }}
                onClose={() => setHomeworkOpen(false)}
              />
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* ── Planejar próxima sessão (Sheet reutilizando SessionPlanningForm) ── */}
      <Sheet open={planningOpen} onOpenChange={setPlanningOpen}>
        <SheetContent side="right" className="w-full sm:max-w-xl overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Planejar próxima sessão</SheetTitle>
            <SheetDescription>
              O planejamento salvo aparece no Plano Terapêutico e no Registro de Sessão.
            </SheetDescription>
          </SheetHeader>
          <div className="py-4">
            <SessionPlanningForm
              value={planningValue}
              onChange={(patch) => setPlanningValue((v) => ({ ...v, ...patch }))}
              planGoals={planningPlanGoals}
              planTechniques={planningPlanTechniques}
              linkedToSession={!!planningTargetSessionId}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setPlanningOpen(false)}>Cancelar</Button>
            <Button variant="accent" onClick={() => void savePlanningFromSheet()} disabled={planningSaving}>
              {planningSaving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Salvar planejamento
            </Button>
          </div>
        </SheetContent>
      </Sheet>


      {/* ── Delete Confirmation Modal ── */}
      <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
          <DialogContent className="w-[calc(100vw-2rem)] max-w-sm sm:max-w-md mx-auto p-4 sm:p-6 overflow-hidden">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">Excluir sessão</DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              Escolha o que deseja excluir:
            </DialogDescription>
          </DialogHeader>
          {(() => {
            const current = deleteSessionId
              ? (sessions.find((s) => s.id === deleteSessionId)
                || pendingSessions.find((s) => s.id === deleteSessionId)
                || pendingPackageSessions.find((s) => s.id === deleteSessionId))
              : null;
            const pkg = current ? getPackageInfo(current.notes) : null;
            const currentGid = current ? getGroupId(current.notes) : null;
            const allKnown = [...sessions, ...pendingSessions, ...pendingPackageSessions]
              .filter((it, i, l) => l.findIndex((c) => c.id === it.id) === i);
            const seriesSessions = (current && pkg)
              ? (currentGid
                  ? allKnown.filter((s) => s.patient_id === current.patient_id && getGroupId(s.notes) === currentGid)
                  : allKnown.filter((s) => {
                      const info = getPackageInfo(s.notes);
                      return s.patient_id === current.patient_id && info?.total === pkg.total && !getGroupId(s.notes);
                    }))
              : [];
            const seriesCount = seriesSessions.length || (pkg?.total ?? 0);
            const sorted = [...seriesSessions].sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime());
            const firstDate = sorted[0] ? new Date(sorted[0].scheduled_at).toLocaleDateString("pt-BR") : null;
            const lastDate = sorted[sorted.length - 1] ? new Date(sorted[sorted.length - 1].scheduled_at).toLocaleDateString("pt-BR") : null;
            return (
              <div className="space-y-3 py-2">
                <Button
                  variant="outline"
                  className="w-full justify-start items-start gap-3 h-auto py-3 text-left whitespace-normal overflow-hidden"
                  disabled={deleting}
                  onClick={() => executeDelete(false)}
                >
                  <Trash2 className="h-4 w-4 text-muted-foreground shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-sm text-foreground">Excluir apenas a sessão</p>
                    <p className="text-xs text-muted-foreground leading-snug break-words">Remove a sessão, progresso e eventos vinculados</p>
                  </div>
                </Button>
                <Button
                  variant="outline"
                  className="w-full justify-start items-start gap-3 h-auto py-3 text-left whitespace-normal overflow-hidden border-destructive/30 hover:bg-destructive/5"
                  disabled={deleting}
                  onClick={() => executeDelete(true)}
                >
                  <DollarSign className="h-4 w-4 text-destructive shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-sm text-destructive">Excluir sessão + lançamento financeiro</p>
                    <p className="text-xs text-muted-foreground leading-snug break-words">{pkg ? "Remove a sessão e tira o valor dela do pacote (fica com uma sessão a menos)" : "Remove a sessão, progresso, eventos vinculados e o lançamento financeiro"}</p>
                  </div>
                </Button>
                {pkg && (
                  <>
                    <div className="pt-2 border-t border-border">
                      <p className="text-xs font-semibold text-foreground/70 mb-1">
                        Sequência (pacote de {pkg.total} sessões)
                      </p>
                      <p className="text-[11px] text-muted-foreground leading-snug">
                        Esta ação afeta apenas <strong>{seriesCount}</strong> sessão(ões) deste pacote
                        {firstDate && lastDate ? <> ({firstDate} → {lastDate})</> : null}.
                        {currentGid
                          ? " Outros pacotes e o histórico de meses anteriores deste paciente serão preservados."
                          : " Pacote legado: agrupamento por ordem cronológica."}
                      </p>
                    </div>

                    <Button
                      variant="outline"
                      className="w-full justify-start items-start gap-3 h-auto py-3 text-left whitespace-normal overflow-hidden"
                      disabled={deleting}
                      onClick={() => executeDeleteSeries(false)}
                    >
                      <Users className="h-4 w-4 text-primary shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-sm text-foreground">Excluir toda a sequência</p>
                        <p className="text-xs text-muted-foreground leading-snug break-words">Cancela todas as sessões do pacote (mantém o financeiro)</p>
                      </div>
                    </Button>
                    <Button
                      variant="outline"
                      className="w-full justify-start items-start gap-3 h-auto py-3 text-left whitespace-normal overflow-hidden border-destructive/30 hover:bg-destructive/5"
                      disabled={deleting}
                      onClick={() => executeDeleteSeries(true)}
                    >
                      <DollarSign className="h-4 w-4 text-destructive shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-sm text-destructive">Excluir sequência + financeiro</p>
                        <p className="text-xs text-muted-foreground leading-snug break-words">Remove todas as sessões do pacote e seus lançamentos</p>
                      </div>
                    </Button>
                  </>
                )}
              </div>
            );
          })()}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDeleteConfirmOpen(false)} disabled={deleting}>Cancelar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Reschedule Recurring Modal ── */}
      <Dialog open={rescheduleModalOpen} onOpenChange={setRescheduleModalOpen}>
        <DialogContent className="max-w-[90vw] sm:max-w-sm mx-auto p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">Remarcar sessão de pacote</DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              {editForm.date && editForm.time ? (
                <>
                  Nova data: <span className="font-semibold text-foreground">{format(parse(editForm.date, "yyyy-MM-dd", new Date()), "dd/MM/yyyy")} às {editForm.time}</span>.
                  {" "}Esta sessão faz parte de um pacote recorrente. Como deseja remarcar?
                </>
              ) : (
                "Esta sessão faz parte de um pacote recorrente. Como deseja remarcar?"
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <Button
              variant="outline"
              className="w-full justify-start gap-3 h-auto py-3 text-left"
              disabled={editSaving}
              onClick={() => {
                setRescheduleModalOpen(false);
                if (pendingEditEvent) handleEditSave(pendingEditEvent, false);
              }}
            >
              <CalendarIcon className="h-4 w-4 text-primary shrink-0" />
              <div>
                <p className="font-medium text-sm">Alterar apenas esta sessão</p>
                <p className="text-xs text-muted-foreground">Só esta sessão será remarcada</p>
              </div>
            </Button>
            <Button
              variant="outline"
              className="w-full justify-start gap-3 h-auto py-3 text-left border-primary/30 hover:bg-primary/5"
              disabled={editSaving}
              onClick={() => {
                setRescheduleModalOpen(false);
                if (pendingEditEvent) handleEditSave(pendingEditEvent, true);
              }}
            >
              <Users className="h-4 w-4 text-primary shrink-0" />
              <div>
                <p className="font-medium text-sm">Alterar todas as próximas sessões</p>
                <p className="text-xs text-muted-foreground">Remarca esta e todas as futuras do pacote mantendo o intervalo</p>
              </div>
            </Button>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setRescheduleModalOpen(false)} disabled={editSaving}>Cancelar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
          <SheetHeader className="mb-4">
            <SheetTitle className="font-display text-xl flex items-center gap-2">
              <User className="h-5 w-5 text-accent" />
              {drawerPatientData?.full_name ?? "Paciente"}
            </SheetTitle>
            <SheetDescription className="text-sm text-muted-foreground">
              Informações do paciente
            </SheetDescription>
          </SheetHeader>

          <Tabs value={drawerTab} onValueChange={setDrawerTab}>
            <TabsList className="w-full">
              <TabsTrigger value="sessions" className="flex-1 text-xs gap-1">
                <CalendarIcon className="h-3.5 w-3.5" /> Sessões
              </TabsTrigger>
              <TabsTrigger value="financial" className="flex-1 text-xs gap-1">
                <DollarSign className="h-3.5 w-3.5" /> Financeiro
              </TabsTrigger>
              <TabsTrigger value="info" className="flex-1 text-xs gap-1">
                <FileText className="h-3.5 w-3.5" /> Cadastro
              </TabsTrigger>
            </TabsList>

            {/* Sessions tab — mesmo formato da tela de Pacientes */}
            <TabsContent value="sessions" className="mt-4">
              {!drawerPatientId ? (
                <p className="text-sm text-muted-foreground text-center py-8">Nenhuma sessão encontrada.</p>
              ) : (() => {
                const patientSessions = drawerSessions.filter((x) => x.session_type !== "supervision");
                const now = new Date();
                const past = patientSessions
                  .filter((x) => new Date(x.scheduled_at) <= now)
                  .sort((a, b) => +new Date(b.scheduled_at) - +new Date(a.scheduled_at));
                const future = patientSessions
                  .filter((x) => new Date(x.scheduled_at) > now)
                  .sort((a, b) => +new Date(a.scheduled_at) - +new Date(b.scheduled_at));
                return (
                  <PatientSessionsQuickView
                    patientId={drawerPatientId}
                    nextDate={future[0]?.scheduled_at ?? null}
                    lastDate={past[0]?.scheduled_at ?? null}
                    totalRecords={patientSessions.filter((x) => sessionRecordIds.has(x.id)).length}
                    onOpenFullHistory={() => setDrawerOpen(false)}
                    onNavigateAway={() => setDrawerOpen(false)}
                  />
                );
              })()}
            </TabsContent>



            {/* Financial tab */}
            <TabsContent value="financial" className="mt-4">
              <div className="space-y-4">
                {drawerPatientId && <AttendanceStatementButton patientId={drawerPatientId} patientName={drawerPatientData?.full_name ?? "Paciente"} />}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-center">
                    <p className="text-xs font-medium text-emerald-700 mb-1">Total Pago</p>
                    <p className="font-display text-xl font-bold text-emerald-700">R$ {drawerFinancials.totalPaid.toFixed(2)}</p>
                  </div>
                  <div className="rounded-xl bg-accent/10 border border-accent/30 p-4 text-center">
                    <p className="text-xs font-medium text-accent mb-1">Total Pendente</p>
                    <p className="font-display text-xl font-bold text-accent">R$ {drawerFinancials.totalPending.toFixed(2)}</p>
                  </div>
                </div>
                <div className="space-y-4 max-h-[50vh] overflow-y-auto">
                  {(() => {
                    const paid = drawerSessions.filter((s) => s.price != null);
                    const groups = new Map<string, any[]>();
                    for (const s of paid) {
                      const notes: string = s.notes ?? "";
                      const m = notes.match(/Plano\s+(\d+)\s+sess[õo]es/i);
                      const idm = notes.match(/\[([a-z0-9]{6,8})\]/i);
                      const key = m ? `plan:${m[1]}:${idm?.[1] ?? ""}` : "avulsas";
                      if (!groups.has(key)) groups.set(key, []);
                      groups.get(key)!.push(s);
                    }
                    const entries = [...groups.entries()].map(([key, list]) => ({
                      key,
                      list: [...list].sort((a, b) => +new Date(a.scheduled_at) - +new Date(b.scheduled_at)),
                    }));
                    const plans = entries
                      .filter((e) => e.key !== "avulsas")
                      .sort((a, b) => +new Date(a.list[0].scheduled_at) - +new Date(b.list[0].scheduled_at));
                    const avulsas = entries.find((e) => e.key === "avulsas");
                    const blocks = [
                      ...plans.map((p, i) => ({ title: `Plano de Atendimento ${i + 1}`, list: p.list })),
                      ...(avulsas ? [{ title: "Sessões avulsas", list: avulsas.list }] : []),
                    ];
                    if (blocks.length === 0) {
                      return <p className="text-sm text-muted-foreground text-center py-6">Nenhum lançamento financeiro.</p>;
                    }
                    return blocks.map((b) => {
                      const total = b.list.reduce((sum, s) => sum + Number(s.price ?? 0), 0);
                      const pending = b.list.filter((s) => s.payment_status === "pending").length;
                      return (
                        <div key={b.title} className="rounded-xl border border-border bg-muted/30 p-3 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <p className="text-sm font-semibold text-foreground">{b.title}</p>
                              <p className="text-[11px] text-muted-foreground">
                                {b.list.length} sessõe{b.list.length === 1 ? "" : "s"}
                                {pending > 0 ? ` · ${pending} pendente${pending === 1 ? "" : "s"}` : " · quitado"}
                              </p>
                            </div>
                            <p className="font-display font-bold text-sm">R$ {total.toFixed(2)}</p>
                          </div>
                          <div className="space-y-2">
                            {b.list.map((s) => (
                              <div key={s.id} className="rounded-lg border border-border bg-background p-3 flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="text-sm">{format(new Date(s.scheduled_at), "dd/MM/yyyy")}</p>
                                  {s.payment_due_date && (
                                    <p className="text-[11px] text-muted-foreground">
                                      Pgto previsto: {format(parse(s.payment_due_date, "yyyy-MM-dd", new Date()), "dd/MM/yyyy")}
                                    </p>
                                  )}
                                  <span className={cn(PILL_BASE, "mt-1", paymentStatusClass[s.payment_status as PaymentStatus])}>
                                    {paymentStatusLabel[s.payment_status as PaymentStatus]}
                                  </span>
                                </div>
                                <p className="font-display font-bold text-sm">R$ {Number(s.price).toFixed(2)}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>
            </TabsContent>

            {/* Info tab */}
            <TabsContent value="info" className="mt-4">
              {drawerPatientData ? (
                <div className="space-y-4">
                  <div className="space-y-3">
                    {[
                      { label: "Nome completo", value: drawerPatientData.full_name },
                      { label: "Telefone", value: drawerPatientData.phone },
                      { label: "Email", value: drawerPatientData.email },
                      { label: "Data de nascimento", value: drawerPatientData.birth_date ? format(new Date(drawerPatientData.birth_date + "T12:00:00"), "dd/MM/yyyy") : null },
                      { label: "Valor da sessão", value: drawerPatientData.session_price ? `R$ ${Number(drawerPatientData.session_price).toFixed(2)}` : null },
                      { label: "Categoria", value: drawerPatientData.category === "individual" ? "Individual" : drawerPatientData.category === "couple" ? "Casal" : drawerPatientData.category },
                    ].map((item) => (
                      <div key={item.label} className="rounded-xl bg-muted/50 border border-border p-3">
                        <p className="text-xs font-medium text-foreground/70 mb-0.5">{item.label}</p>
                        <p className="text-sm text-foreground">{item.value || "—"}</p>
                      </div>
                    ))}
                  </div>
                  {drawerPatientData.notes && (
                    <div className="rounded-xl bg-muted/50 border border-border p-3">
                      <p className="text-xs font-medium text-foreground/70 mb-1">Observações</p>
                      <p className="text-[15px] leading-[1.5] text-foreground whitespace-pre-wrap">{drawerPatientData.notes}</p>
                    </div>
                  )}
                  {drawerPatientData.chief_complaint && (
                    <div className="rounded-xl bg-muted/50 border border-border p-3">
                      <p className="text-xs font-medium text-foreground/70 mb-1">Queixa principal</p>
                      <p className="text-[15px] leading-[1.5] text-foreground whitespace-pre-wrap">{drawerPatientData.chief_complaint}</p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="py-8 text-center"><Loader2 className="h-5 w-5 animate-spin mx-auto text-primary" /></div>
              )}
            </TabsContent>
          </Tabs>
        </SheetContent>
      </Sheet>
      <UnsavedGuardDialog open={newGuard.confirmOpen} onConfirm={newGuard.confirmLeave} onCancel={newGuard.cancelLeave} onSaveDraft={newGuard.saveDraftAndLeave} />
      <UnsavedGuardDialog open={editGuard.confirmOpen} onConfirm={editGuard.confirmLeave} onCancel={editGuard.cancelLeave} onSaveDraft={editGuard.saveDraftAndLeave} />
      <Dialog open={!!bulkPending} onOpenChange={(o) => { if (!o && !bulkSaving) setBulkPending(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Alterar status em lote</DialogTitle>
            <DialogDescription>
              {bulkPending && `Marcar ${bulkPending.targets.length} sessão(ões)${bulkPending.context ? ` — ${bulkPending.context}` : ""} como "${statusLabel[bulkPending.status]}"?`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" disabled={bulkSaving} onClick={() => setBulkPending(null)}>Cancelar</Button>
            <Button variant="accent" disabled={bulkSaving} onClick={() => void confirmStatusBulk()}>
              {bulkSaving ? "Aplicando..." : "Aplicar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PersonalEventDialog
        open={personalEventOpen}
        onOpenChange={setPersonalEventOpen}
        userId={user?.id}
        defaultDate={selectedDate}
        event={editingPersonalEvent}
        onSaved={reloadPersonalEvents}
      />


      {/* Revisão da mensagem antes de enviar no WhatsApp */}
      <Dialog open={!!confirmPreview} onOpenChange={(o) => !o && setConfirmPreview(null)}>
        <DialogContent className="w-[95vw] max-w-5xl min-h-[90vh] flex flex-col p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle>Revisar mensagem</DialogTitle>
            <DialogDescription>
              {confirmPreview
                ? `${confirmPreview.patientName} · sessão ${confirmPreview.modality}${confirmPreview.phone ? "" : " · sem telefone cadastrado"}`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="flex-1 flex flex-col gap-3 min-h-0">
            <WhatsAppNumberPreview
              phone={confirmPreview?.phone || null}
              patientId={confirmPreview?.patientId ?? null}
              onPhoneUpdated={(next) => {
                setConfirmPreview((p) => (p ? { ...p, phone: next } : p));
                const pid = confirmPreview?.patientId;
                if (pid) {
                  setPatients((prev) => prev.map((p) => (p.id === pid ? { ...p, phone: next } : p)));
                  if (user) invalidateCache(`patients:agenda:${user.id}`);
                }
              }}
            />
            <Textarea
              value={confirmPreview?.message ?? ""}
              onChange={(e) => setConfirmPreview((p) => (p ? { ...p, message: e.target.value } : p))}
              className="flex-1 min-h-[12rem] text-sm font-sans resize-y"
            />
            <p className="text-xs text-muted-foreground">
              {confirmPreview?.modality === "online"
                ? "O link da chamada está incluído na mensagem."
                : "O endereço de atendimento está incluído na mensagem."}
            </p>
            {confirmHistory.length > 0 && (
              <div className="rounded-xl border border-border bg-muted/40 p-3 space-y-1.5 max-h-48 overflow-y-auto">
                <p className="text-xs font-medium text-foreground">Envios anteriores</p>
                {confirmHistory.map((ev) => (
                  <p key={ev.id} className="text-xs text-muted-foreground">
                    {new Date(ev.created_at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" })}
                    {" · "}
                    {ev.modality === "online" ? "Online" : "Presencial"}
                    {" · "}
                    {ev.content_type === "meeting_link"
                      ? "link da chamada"
                      : ev.content_type === "clinic_address"
                        ? "endereço da clínica"
                        : "sem local"}
                    {" · "}
                    {ev.channel === "whatsapp" ? "WhatsApp" : "copiado"}
                  </p>
                ))}
              </div>
            )}
          </div>

          <DialogFooter className="gap-2 sm:gap-2 mt-4">
            <Button
              variant="ghost"
              onClick={() => setConfirmPreview((p) => (p ? { ...p, message: p.original } : p))}
            >
              Restaurar original
            </Button>
            <Button variant="outline" onClick={copyConfirmationPreview}>Copiar</Button>
            <Button onClick={sendConfirmationPreview} className="bg-[#25D366] hover:bg-[#1fb857] text-white">
              Enviar no WhatsApp
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmação do número final do WhatsApp antes de enviar cobrança / link RPD */}
      <Dialog open={!!waSendConfirm} onOpenChange={(o) => !o && setWaSendConfirm(null)}>
        <DialogContent className="w-[95vw] sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{waSendConfirm?.title ?? "Enviar pelo WhatsApp"}</DialogTitle>
            <DialogDescription>{waSendConfirm?.patientName ?? ""}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <WhatsAppNumberPreview
              phone={waSendConfirm?.phone || null}
              patientId={waSendConfirm?.patientId ?? null}
              field={waSendConfirm?.useResponsiblePhone ? "financial_responsible_phone" : "phone"}
              onPhoneUpdated={(next) => {
                setWaSendConfirm((p) => (p ? { ...p, phone: next } : p));
                const pid = waSendConfirm?.patientId;
                const respo = waSendConfirm?.useResponsiblePhone;
                if (pid) {
                  setPatients((prev) =>
                    prev.map((p) =>
                      p.id === pid
                        ? { ...p, ...(respo ? { financial_responsible_phone: next } : { phone: next }) }
                        : p
                    )
                  );
                  if (user) invalidateCache(`patients:agenda:${user.id}`);
                }
              }}
            />
            <div className="rounded-xl border border-border/60 bg-secondary/30 p-3">
              <p className="mb-1 text-xs font-medium text-foreground/70">Mensagem</p>
              <p className="whitespace-pre-wrap text-sm text-foreground max-h-48 overflow-y-auto">{waSendConfirm?.message}</p>
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-2 mt-4">
            <Button variant="outline" onClick={() => setWaSendConfirm(null)}>Cancelar</Button>
            <Button
              className="bg-[#25D366] hover:bg-[#1fb857] text-white"
              onClick={async () => {
                const action = waSendConfirm?.onConfirm;
                const finalPhone = waSendConfirm?.phone ?? "";
                setWaSendConfirm(null);
                if (action) await action(finalPhone);
              }}
            >
              Enviar no WhatsApp
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Agenda;
