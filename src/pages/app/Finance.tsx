import { RefreshButton } from "@/components/app/RefreshButton";
import { HelpCard } from "@/components/app/HelpCard";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useAutoRefresh } from "@/hooks/useAutoRefresh";
import { useIsMobile } from "@/hooks/use-mobile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip as RechartsTooltip, XAxis, YAxis } from "recharts";
import { BillingBadge } from "@/components/app/BillingBadge";
import {
  BILLING_LABEL,
  DUE_SOON_DAYS,
  computeBillingStatus,
  daysUntil,
  formatDue,
  type BillingInput,
  type BillingMode,
  type BillingStatus,
  isPendingCharge,
  isForecastCharge,
  isPlanNotes,
  planGroupIdOf,
} from "@/lib/billing";
import { Switch } from "@/components/ui/switch";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  TrendingUp,
  Wallet,
  Clock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Smartphone,
  CreditCard,
  Banknote,
  AlertTriangle,
  BellRing,
  Settings2,
  Users,
  ChevronDown,
  Sparkles,
  CalendarClock,
  BarChart3,
  Plus,
  FileWarning,
  PackageOpen,
  Receipt,
  MessageCircle,
  History as HistoryIcon,
  FileSearch,
  Info,
  Download,
  FileText,
  Search,
  Check,
  X,
  Loader2,
  Undo2,
} from "lucide-react";

import {
  startOfMonth,
  endOfMonth,
  addMonths,
  subMonths,
  format,
  formatDistanceToNow,
} from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";
import { PageIntro } from "@/components/app/PageIntro";
import { PatientFinancePanel } from "@/components/app/PatientFinancePanel";
import { summarizePatientFinance, groupSessionsByPatient } from "@/lib/patientFinance";
import { BillingAuditSheet } from "@/components/app/BillingAuditSheet";
import { logWhatsAppMessage } from "@/lib/whatsappLog";
import { logPaymentChange, type PaymentChangeAction } from "@/lib/paymentAudit";
import { normalizePhoneForWhatsApp } from "@/utils/phoneNormalize";
import { WhatsAppNumberPreview } from "@/components/app/WhatsAppNumberPreview";
import { cachedQuery, invalidateCache } from "@/lib/dataCache";
import { ListSkeleton } from "@/components/app/Skeletons";
import { notifySessionDataChanged } from "@/lib/dataEvents";
import { groupSessionSeries, sessionSeriesFor, indexSessionSeries } from "@/lib/sessionSeries";


type PaymentStatus = "pending" | "paid";
type PaymentMethod = "pix" | "card" | "cash";

type ReceitaSaudeStatus = "to_issue" | "issued";

interface PaymentChangeLog {
  id: string;
  patient_id: string | null;
  session_id: string | null;
  action: string;
  sessions_count: number;
  amount: number | string | null;
  label: string | null;
  actor_name: string | null;
  created_at: string;
}

interface Row {
  id: string;
  scheduled_at: string;
  status: string;
  payment_status: PaymentStatus;
  payment_method: PaymentMethod | null;
  payment_reference: string | null;
  receita_saude_status: ReceitaSaudeStatus | null;
  price: number | null;
  paid_at: string | null;
  session_type: string | null;
  notes: string | null;
  billing_sent_at: string | null;
  payment_due_date: string | null;
  patient: { id: string; full_name: string } | null;
  service: { name: string } | null;
}


// Recurrence detection (mirrors Agenda: recurring sessions are created with a
// "Plano N sessões (i/N)" marker in `notes`, and single-payment groups embed a
// short id as "[groupId]"). This is the only field that identifies a session
// created as recurring on the Agenda.
const isRecurringSession = (notes: string | null): boolean =>
  !!notes && /Plano \d+ sess/.test(notes);

const getSeriesKey = (row: { notes: string | null; patient?: { id: string } | null }): string | null => {
  const notes = row.notes;
  if (!notes) return null;
  const totalMatch = notes.match(/Plano (\d+) sess[õo]es/);
  if (!totalMatch) return null;
  const gidMatch = notes.match(/Pgto [úu]nico \[([^\]]+)\]/);
  if (gidMatch) return `gid::${gidMatch[1]}`;
  const pid = row.patient?.id ?? "—";
  return `pn::${pid}::${totalMatch[1]}`;
};

type ReceitaSaudeFilter = "all" | "to_issue" | "issued";

type FortnightFilter = "all" | "first" | "second";

const formatBRL = (n: number) => `R$ ${n.toFixed(2).replace(".", ",")}`;
// Versão compacta para telas estreitas: "R$ 1,2 mil" / "R$ 850"
const formatBRLCompact = (n: number) => {
  const abs = Math.abs(n);
  if (abs >= 1000) {
    const v = n / 1000;
    const txt = v >= 10 ? Math.round(v).toString() : v.toFixed(1).replace(".", ",");
    return `R$ ${txt} mil`;
  }
  return `R$ ${Math.round(n)}`;
};

// ── Status da cobrança ────────────────────────────────────────────────
// Regras compartilhadas com a Agenda (src/lib/billing.ts).
const billingStatusOf = (
  list: Row[],
  soonDays: number = DUE_SOON_DAYS,
  mode: BillingMode = "per_session"
) => computeBillingStatus(list as unknown as BillingInput[], soonDays, mode);




const METHOD_LABEL: Record<PaymentMethod, string> = {
  pix: "PIX",
  card: "Cartão",
  cash: "Dinheiro",
};

const MethodIcon = ({ method, className }: { method: PaymentMethod; className?: string }) => {
  if (method === "pix") return <Smartphone className={className} />;
  if (method === "card") return <CreditCard className={className} />;
  return <Banknote className={className} />;
};

type QuickAlert = "none" | "receita_saude" | "sem_pagamento" | "pix_sem_conf" | "pacotes_vencendo";

const Finance = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const [searchParams, setSearchParams] = useSearchParams();
  const [monthCursor, setMonthCursor] = useState<Date>(new Date());
  const [rawRows, setRawRows] = useState<Row[]>([]);
  // Todas as sessões (qualquer data) dos planos de atendimento ativos no mês —
  // usado para montar o card completo de cada plano, mesmo quando ele atravessa meses.
  const [planRowsAll, setPlanRowsAll] = useState<Row[]>([]);
  // Caixa: sessões pagas cujo pagamento (paid_at) caiu no mês, de qualquer mês de agendamento.
  const [cashRows, setCashRows] = useState<Row[]>([]);
  const [patientFilter, setPatientFilter] = useState<string>("all");
  const [patientPickerOpen, setPatientPickerOpen] = useState(false);
  // Cadastro completo de pacientes (fora da lixeira), em ordem alfabética — base do filtro.
  const [patientDirectory, setPatientDirectory] = useState<Array<{ id: string; name: string }>>([]);
  const rows = useMemo(
    () => (patientFilter === "all" ? rawRows : rawRows.filter((r) => r.patient?.id === patientFilter)),
    [rawRows, patientFilter]
  );
  const patientOptions = useMemo(() => {
    // Cadastro completo (ordem alfabética) + qualquer paciente presente no mês
    // que ainda não esteja no diretório (ex.: recém-arquivado).
    const map = new Map<string, string>(patientDirectory.map((p) => [p.id, p.name]));
    for (const r of rawRows) {
      if (r.patient?.id && r.patient?.full_name && !map.has(r.patient.id)) map.set(r.patient.id, r.patient.full_name);
    }
    return Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  }, [patientDirectory, rawRows]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Row | null>(null);
  const [financeHistory, setFinanceHistory] = useState<{ id: string; name: string } | null>(null);
  // Drawer de baixa financeira (aberto ao clicar no card / "Ver detalhes")
  const [settle, setSettle] = useState<{
    key: string;
    name: string;
    patientId: string | null;
    isPlan: boolean;
    planValue: number;
    pago: number;
    emAberto: number;
    planSessions: number;
    unitPrice?: number;
    sessions: Row[];
  } | null>(null);
  const [settleSelected, setSettleSelected] = useState<Set<string>>(new Set());
  const [settling, setSettling] = useState(false);
  const paymentCardsRef = useRef(new Map<string, HTMLLIElement>());
  const [paymentReturn, setPaymentReturn] = useState<NonNullable<typeof settle> | null>(null);
  const skipPaymentCloseFocusRef = useRef(false);
  const paymentHistoryOriginRef = useRef<{ id: string; name: string } | null>(null);

  // Pagamentos atrasados (vindo do Painel via ?filter=atrasados): sessões passadas,
  // não canceladas, com pagamento pendente — mesma regra usada no indicador do Painel.
  const [overdueOpen, setOverdueOpen] = useState(false);
  const [overdueRows, setOverdueRows] = useState<
    { id: string; scheduled_at: string; price: number | null; patient: { id: string; full_name: string } | null }[]
  >([]);
  const [overdueLoading, setOverdueLoading] = useState(false);
  const [fortnightFilter, setFortnightFilter] = useState<FortnightFilter>("all");
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [reminderWindow, setReminderWindow] = useState(24);
  const [groupByPatient, setGroupByPatient] = useState(false);
  const [groupSort, setGroupSort] = useState<"recent" | "oldest" | "value" | "count" | "name">("name");
  const [billingReminderEnabled, setBillingReminderEnabled] = useState(true);
  const [billingReminderDays, setBillingReminderDays] = useState(DUE_SOON_DAYS);
  const [prefsLoaded, setPrefsLoaded] = useState(false);

  const [savingPrefs, setSavingPrefs] = useState(false);
  const [expandedPatients, setExpandedPatients] = useState<Set<string>>(new Set());
  const [quickAlert, setQuickAlert] = useState<QuickAlert>("none");
  const [receitaSaudeFilter, setReceitaSaudeFilter] = useState<ReceitaSaudeFilter>("all");
  // Visualização principal em cards ("Sessões do Mês")
  const [billingFilter, setBillingFilter] = useState<"all" | "enviada" | "perto" | "vencida" | "a_enviar">("all");
  const PAYMENT_VIEW_KEY = "psireal:finance:paymentView";
  const [paymentView, setPaymentView] = useState<"all" | "paid" | "pending">(() => {
    try {
      const saved = localStorage.getItem(PAYMENT_VIEW_KEY);
      if (saved === "paid" || saved === "pending" || saved === "all") return saved;
    } catch { /* ignora storage indisponível */ }
    return "all";
  });
  useEffect(() => {
    try { localStorage.setItem(PAYMENT_VIEW_KEY, paymentView); } catch { /* ignora */ }
  }, [paymentView]);
  const [cardSort, setCardSort] = useState<"date" | "patient">("date");
  // Busca por nome dentro da lista de cobranças (não altera valores nem regras)
  const [billingSearch, setBillingSearch] = useState("");

  const notifiedIdsRef = useRef<Set<string>>(new Set());
  const billingNotifiedRef = useRef<Set<string>>(new Set());
  const billingSectionRef = useRef<HTMLElement | null>(null);

  // ── Histórico de lembretes de cobrança ───────────────────────────────
  type ReminderLog = {
    id: string;
    plan_key: string;
    plan_label: string | null;
    status: string;
    due_date: string | null;
    days_ahead: number | null;
    pending_value: number | string | null;
    channel: string;
    notified_at: string;
    is_resend?: boolean | null;
    sessions_label?: string | null;
  };
  const [reminderLogs, setReminderLogs] = useState<ReminderLog[]>([]);
  const [reminderLogsVersion, setReminderLogsVersion] = useState(0);
  const [reminderHistoryPlan, setReminderHistoryPlan] = useState<{ key: string; name: string } | null>(null);
  const [auditOpen, setAuditOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [totalBreakdownOpen, setTotalBreakdownOpen] = useState(false);
  const [itemList, setItemList] = useState<{ title: string; rows: Row[] } | null>(null);
  // Lista clicável (Pago, Em aberto, Previsto...) agrupada por paciente, em ordem alfabética
  const itemListGroups = useMemo(
    () => groupSessionsByPatient((itemList?.rows ?? []) as any),
    [itemList]
  );
  // Texto editável da cobrança na tela de conferência
  const [draftMessage, setDraftMessage] = useState("");
  const [sendingBillingKey, setSendingBillingKey] = useState<string | null>(null);

  // ── Tela de conferência antes de enviar cobrança ────────────────────────
  const [confirmSend, setConfirmSend] = useState<{
    key: string;
    name: string;
    patientId: string | null;
    sessions: Row[];
    isPlan: boolean;
    dueDate: string | null;
    status: BillingStatus;
    isResend: boolean;
  } | null>(null);

  // ── Dados para o envio de cobrança pelo WhatsApp (mesma lógica da Agenda) ──
  const [pixKey, setPixKey] = useState<string>("");
  const [psiName, setPsiName] = useState<string>("");
  const [psiCrp, setPsiCrp] = useState<string>("");
  type PatientContact = {
    phone: string | null;
    has_financial_responsible: boolean | null;
    financial_responsible_phone: string | null;
  };
  const [patientContacts, setPatientContacts] = useState<Record<string, PatientContact>>({});


  useEffect(() => {
    if (!user) return;
    (async () => {
      const [prof, pats] = await Promise.all([
        cachedQuery(`profile:contact:${user.id}`, async () =>
          await supabase.from("profiles").select("full_name, crp, pix_key").eq("id", user.id).maybeSingle()
        ),
        cachedQuery(`patients:contacts:${user.id}`, async () =>
          await supabase
            .from("patients")
            .select("id, full_name, phone, has_financial_responsible, financial_responsible_phone")
            .eq("user_id", user.id)
            .is("deleted_at", null)
        ),
      ]);
      if (prof.data) {
        setPsiName(prof.data.full_name ?? "");
        setPsiCrp(prof.data.crp ?? "");
        setPixKey(prof.data.pix_key ?? "");
      }
      if (pats.data) {
        const map: Record<string, PatientContact> = {};
        const directory: Array<{ id: string; name: string }> = [];
        for (const p of pats.data as any[]) {
          map[p.id] = {
            phone: p.phone ?? null,
            has_financial_responsible: p.has_financial_responsible ?? null,
            financial_responsible_phone: p.financial_responsible_phone ?? null,
          };
          if (p.full_name) directory.push({ id: p.id, name: p.full_name });
        }
        directory.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
        setPatientContacts(map);
        setPatientDirectory(directory);
      }
    })();
  }, [user]);


  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data, error } = await supabase
        .from("billing_reminder_logs")
        .select("id, plan_key, plan_label, status, due_date, days_ahead, pending_value, channel, notified_at, is_resend, sessions_label")
        .eq("user_id", user.id)
        .order("notified_at", { ascending: false })
        .limit(500);
      if (!error && data) setReminderLogs(data as any as ReminderLog[]);
    })();
  }, [user, reminderLogsVersion]);

  // Histórico de alterações financeiras (pago / desfeito / pago novamente)
  const [changeLogs, setChangeLogs] = useState<PaymentChangeLog[]>([]);
  const [changeLogsVersion, setChangeLogsVersion] = useState(0);
  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data, error } = await supabase
        .from("payment_change_logs")
        .select("id, patient_id, session_id, action, sessions_count, amount, label, actor_name, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(500);
      if (!error && data) setChangeLogs(data as any as PaymentChangeLog[]);
    })();
  }, [user, changeLogsVersion]);

  /** Registra pago / desfeito / pago novamente, com data e responsável. */
  const recordPaymentChange = async (ids: string[], action: "paid" | "undone") => {
    if (!user || ids.length === 0) return;
    const all = [...rawRows, ...planRowsAll];
    const missingIds = ids.filter((id) => !all.some((r) => r.id === id));
    if (missingIds.length > 0) {
      const { data } = await supabase.from("sessions")
        .select("id, scheduled_at, price, patient:patients!sessions_patient_id_fkey(id, full_name)")
        .eq("user_id", user.id).in("id", missingIds);
      all.push(...((data ?? []) as unknown as Row[]));
    }
    const picked = ids.map((id) => all.find((r) => r.id === id)).filter(Boolean) as Row[];
    const patientId = picked[0]?.patient?.id ?? null;
    const amount = picked.reduce((sum, r) => sum + Number(r.price ?? 0), 0);
    const wasUndone = changeLogs.some((l) => l.action === "undone" && l.session_id && ids.includes(l.session_id));
    const finalAction: PaymentChangeAction = action === "paid" && wasUndone ? "repaid" : action;
    const dates = picked
      .map((r) => format(new Date(r.scheduled_at), "dd/MM/yyyy", { locale: ptBR }))
      .join(", ");
    await logPaymentChange({
      userId: user.id,
      actorName: psiName || null,
      patientId,
      sessionIds: ids,
      action: finalAction,
      amount: amount || null,
      label: [picked[0]?.patient?.full_name, dates].filter(Boolean).join(" · ") || null,
    });
    setChangeLogsVersion((v) => v + 1);
  };

  const reminderLogsByPlan = useMemo(() => {
    const map = new Map<string, ReminderLog[]>();
    for (const l of reminderLogs) {
      const arr = map.get(l.plan_key) ?? [];
      arr.push(l);
      map.set(l.plan_key, arr);
    }
    return map;
  }, [reminderLogs]);



  const recentAlertRef = useRef<HTMLDivElement | null>(null);
  const sessionsSectionRef = useRef<HTMLElement | null>(null);

  // Distribuição de honorários (carteira ativa — independente do mês/filtros)
  type FeePatient = { id: string; name: string; price: number };
  const [feeBands, setFeeBands] = useState<{ low: FeePatient[]; mid: FeePatient[]; high: FeePatient[]; invalid: number; total: number }>({ low: [], mid: [], high: [], invalid: 0, total: 0 });
  const [feeBandOpen, setFeeBandOpen] = useState<null | "all" | "low" | "mid" | "high">(searchParams.get("view") === "honorarios" ? "all" : null);
  const feePatients = useMemo(() => feeBandOpen === "all"
    ? [...feeBands.low, ...feeBands.mid, ...feeBands.high].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
    : feeBandOpen ? feeBands[feeBandOpen] : [], [feeBandOpen, feeBands]);
  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data, error } = await cachedQuery(`patients:fees:${user.id}`, async () =>
        await supabase
          .from("patients")
          .select("id, full_name, session_price")
          .eq("user_id", user.id)
          .eq("is_active", true)
      );
      if (error || !data) return;
      const low: FeePatient[] = [], mid: FeePatient[] = [], high: FeePatient[] = [];
      let invalid = 0;
      const seen = new Set<string>();
      for (const p of data as Array<{ id: string; full_name: string | null; session_price: number | string | null }>) {
        if (seen.has(p.id)) continue;
        seen.add(p.id);
        const v = p.session_price == null ? NaN : Number(p.session_price);
        if (!Number.isFinite(v) || v <= 0) { invalid++; continue; }
        const entry: FeePatient = { id: p.id, name: p.full_name || "Paciente", price: v };
        if (v <= 100) low.push(entry);
        else if (v <= 180) mid.push(entry);
        else high.push(entry);
      }
      const byName = (a: FeePatient, b: FeePatient) => a.name.localeCompare(b.name, "pt-BR");
      low.sort(byName); mid.sort(byName); high.sort(byName);
      setFeeBands({ low, mid, high, invalid, total: seen.size });
    })();
  }, [user]);


  const monthStart = useMemo(() => startOfMonth(monthCursor), [monthCursor]);
  const monthEnd = useMemo(() => endOfMonth(monthCursor), [monthCursor]);

  const load = async (showLoading = false) => {
    if (!user) return;
    // Atualizações financeiras não desmontam a lista nem perdem sua posição.
    if (showLoading) setLoading(true);
    const selectCols = "id, scheduled_at, status, payment_status, payment_method, payment_reference, receita_saude_status, price, paid_at, is_expense, session_type, notes, billing_sent_at, payment_due_date, patient:patients!sessions_patient_id_fkey(id, full_name), service:services(name)";

    const { data, error } = await supabase
      .from("sessions")
      .select(selectCols)
      .eq("user_id", user.id)
      .gte("scheduled_at", monthStart.toISOString())
      .lte("scheduled_at", monthEnd.toISOString())
      .order("scheduled_at", { ascending: false });

    if (error) {
      toast.error("Erro ao carregar dados financeiros.");
      setLoading(false);
      return;
    }
    const monthRows = (data ?? []) as any[];
    setRawRows(monthRows);

    const { data: cashData } = await supabase
      .from("sessions")
      .select(selectCols)
      .eq("user_id", user.id)
      .eq("payment_status", "paid")
      .neq("status", "cancelled")
      .not("is_expense", "is", true)
      .gte("paid_at", monthStart.toISOString())
      .lte("paid_at", monthEnd.toISOString());
    setCashRows((cashData ?? []) as any);

    // Planos de atendimento podem atravessar meses (ex.: "Plano 2 sessões (1/2)" em
    // agosto e "(2/2)" em setembro). Para o card mostrar o plano completo, buscamos
    // TODAS as sessões dos planos que têm ao menos uma sessão no mês — agrupadas
    // pelo identificador único do plano presente nas notas ([xxxxxxxx]).
    const planPatientIds = Array.from(
      new Set(
        monthRows
          .filter((r) => isRecurringSession(r.notes))
          .map((r) => r.patient?.id)
          .filter((v): v is string => !!v)
      )
    );
    if (planPatientIds.length > 0) {
      const { data: planData, error: planError } = await supabase
        .from("sessions")
        .select(selectCols)
        .eq("user_id", user.id)
        .in("patient_id", planPatientIds)
        .ilike("notes", "%Plano %sess%");
      if (planError) toast.error("Não foi possível carregar todas as sessões dos planos. Tente atualizar.");
      setPlanRowsAll((planData ?? []) as any);
    } else {
      setPlanRowsAll([]);
    }
    setLoading(false);
  };

  useEffect(() => {
    load(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, monthCursor]);

  useAutoRefresh(() => { if (user) load(); }, { routePath: "/app/financeiro" });

  // ?filter=atrasados → abre a lista de pagamentos atrasados (todas as datas)
  useEffect(() => {
    if (searchParams.get("filter") === "atrasados") setOverdueOpen(true);
  }, [searchParams]);

  const loadOverdue = async () => {
    if (!user) return;
    setOverdueLoading(true);
    const { data } = await supabase
      .from("sessions")
      .select("id, scheduled_at, price, patient:patients!sessions_patient_id_fkey(id, full_name)")
      .eq("user_id", user.id)
      .eq("payment_status", "pending")
      .neq("status", "cancelled")
      .lt("scheduled_at", new Date().toISOString())
      .order("scheduled_at", { ascending: false });
    setOverdueRows((data ?? []) as any);
    setOverdueLoading(false);
  };

  useEffect(() => {
    if (overdueOpen) loadOverdue();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [overdueOpen, user]);


  // Load reminder preferences from profile
  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await cachedQuery(`profile:prefs:${user.id}`, async () =>
        await supabase
          .from("profiles")
          .select("reminder_enabled, reminder_window_hours, reminder_group_by_patient, reminder_group_sort, billing_reminder_enabled, billing_reminder_days")
          .eq("id", user.id)
          .maybeSingle()
      );
      if (data) {
        setReminderEnabled(data.reminder_enabled ?? true);
        setReminderWindow(data.reminder_window_hours ?? 24);
        setGroupByPatient(data.reminder_group_by_patient ?? false);
        setBillingReminderEnabled((data as any).billing_reminder_enabled ?? true);
        setBillingReminderDays((data as any).billing_reminder_days ?? DUE_SOON_DAYS);
        const sort = data.reminder_group_sort as typeof groupSort | null;
        if (sort) setGroupSort(sort);
      }
      setPrefsLoaded(true);
    })();
  }, [user]);

  const savePrefs = async (next: {
    enabled?: boolean;
    window?: number;
    group?: boolean;
    sort?: typeof groupSort;
    billingEnabled?: boolean;
    billingDays?: number;
  }) => {
    if (!user) return;
    const enabled = next.enabled ?? reminderEnabled;
    const windowH = next.window ?? reminderWindow;
    const group = next.group ?? groupByPatient;
    const sort = next.sort ?? groupSort;
    const billingEnabled = next.billingEnabled ?? billingReminderEnabled;
    const billingDays = next.billingDays ?? billingReminderDays;
    setSavingPrefs(true);
    const { error } = await supabase
      .from("profiles")
      .update({
        reminder_enabled: enabled,
        reminder_window_hours: windowH,
        reminder_group_by_patient: group,
        reminder_group_sort: sort,
        billing_reminder_enabled: billingEnabled,
        billing_reminder_days: billingDays,
      } as any)
      .eq("id", user.id);
    setSavingPrefs(false);
    if (error) {
      toast.error("Não foi possível salvar a preferência.");
      return;
    }
    invalidateCache(`profile:prefs:${user.id}`);
    // Reset notified set so toggling/changing window can re-notify
    notifiedIdsRef.current.clear();
    billingNotifiedRef.current.clear();
  };


  const billable = useMemo(() => rows.filter((r) => r.status === "completed"), [rows]);

  // ALL non-cancelled/no_show sessions = receita prevista (scheduled + confirmed + completed)
  const allValid = useMemo(
    () => rows.filter((r) => r.status !== "cancelled" && r.status !== "no_show"),
    [rows]
  );

  // Only scheduled/confirmed (not yet completed)
  const scheduled = useMemo(
    () => rows.filter((r) => r.status === "scheduled" || r.status === "confirmed"),
    [rows]
  );

  const fortnightFilter_ = (list: Row[]) => {
    if (fortnightFilter === "all") return list;
    return list.filter((r) => {
      const day = new Date(r.scheduled_at).getDate();
      return fortnightFilter === "first" ? day <= 15 : day > 15;
    });
  };

  const fortnightBillable = useMemo(() => fortnightFilter_(billable), [billable, fortnightFilter]);
  const fortnightScheduled = useMemo(() => fortnightFilter_(scheduled), [scheduled, fortnightFilter]);
  const fortnightAllValid = useMemo(() => fortnightFilter_(allValid), [allValid, fortnightFilter]);

  // Previsto = ALL non-cancelled sessions scheduled this month
  const totalPrevisto = fortnightAllValid.reduce((s, r) => s + Number(r.price ?? 0), 0);
  const totalFaturado = fortnightBillable.reduce((s, r) => s + Number(r.price ?? 0), 0);

  // 1) Recebido no período: pagamentos confirmados (payment_status='paid') cuja paid_at cai no período.
  //    Observação: usamos as linhas já carregadas (filtradas por scheduled_at no mês).
  //    Um pagamento antecipado feito em mês diferente do agendamento é contado no mês do agendamento.
  const monthStartMs = monthStart.getTime();
  const monthEndMs = monthEnd.getTime();
  const paidInPeriod = cashRows.filter((r) => {
    if (patientFilter !== "all" && r.patient?.id !== patientFilter) return false;
    if (fortnightFilter === "all") return true;
    const day = new Date(r.paid_at as string).getDate();
    return fortnightFilter === "first" ? day <= 15 : day > 15;
  });
  const totalRecebido = paidInPeriod.reduce((s, r) => s + Number(r.price ?? 0), 0);
  const sessoesPagas = paidInPeriod.length;

  // 2) Receita realizada: sessões com status "completed" no período (independente de pagamento).
  const totalReceitaRealizada = fortnightBillable.reduce((s, r) => s + Number(r.price ?? 0), 0);
  const sessoesRealizadas = fortnightBillable.length;

  // 3) Saldo pago a realizar: pagamentos confirmados vinculados a sessões futuras ainda não realizadas.
  const futurePaidRows = fortnightAllValid.filter(
    (r) => r.payment_status === "paid" && (r.status === "scheduled" || r.status === "confirmed")
  );
  const totalSaldoPagoARealizar = futurePaidRows.reduce((s, r) => s + Number(r.price ?? 0), 0);
  const sessoesFuturasPagas = futurePaidRows.length;

  // 4) A receber = cobranças EM ABERTO (mesma regra dos cards "Sessões do Mês"):
  //    plano/pacote com cobrança pendente + sessão avulsa já realizada e não paga.
  //    Sessão avulsa futura não paga entra em "Previsto", nunca em "A receber".
  const chargeBase = useMemo(
    () => fortnightFilter_(rows.filter((r) => r.status !== "cancelled")),
    [rows, fortnightFilter]
  );
  const pendingRows = useMemo(() => chargeBase.filter((r) => isPendingCharge(r as any)), [chargeBase]);
  const totalAReceber = pendingRows.reduce((s, r) => s + Number(r.price ?? 0), 0);
  const sessoesPendentes = pendingRows.length;
  const forecastRows = useMemo(() => chargeBase.filter((r) => isForecastCharge(r as any)), [chargeBase]);
  const totalPrevistoAvulso = forecastRows.reduce((s, r) => s + Number(r.price ?? 0), 0);

  // 5) Receita prevista do mês
  const sessoesAgendadas = fortnightAllValid.length;

  // legado (mantido para compat de UI existente)
  const totalPendente = totalFaturado - fortnightBillable.filter((r) => r.payment_status === "paid").reduce((s, r) => s + Number(r.price ?? 0), 0);

  // Weekly chart data for the month
  const weeklyChartData = useMemo(() => {
    const weeks: { label: string; previsto: number; recebido: number; pendente: number }[] = [];
    const monthDays = monthEnd.getDate();
    const ranges = [
      { start: 1, end: 7, label: "Sem 1" },
      { start: 8, end: 14, label: "Sem 2" },
      { start: 15, end: 21, label: "Sem 3" },
      { start: 22, end: monthDays, label: "Sem 4" },
    ];
    for (const range of ranges) {
      const inRange = (r: Row) => {
        const d = new Date(r.scheduled_at).getDate();
        return d >= range.start && d <= range.end;
      };
      const weekAllValid = allValid.filter(inRange);
      const weekBillable = billable.filter(inRange);
      weeks.push({
        label: range.label,
        previsto: weekAllValid.reduce((s, r) => s + Number(r.price ?? 0), 0),
        recebido: weekBillable.filter((r) => r.payment_status === "paid").reduce((s, r) => s + Number(r.price ?? 0), 0),
        pendente: weekBillable.filter((r) => r.payment_status === "pending").reduce((s, r) => s + Number(r.price ?? 0), 0),
      });
    }
    return weeks;
  }, [rows, monthStart, monthEnd]);

  // Quinzenas — Recebido (pagamentos efetivos, pela DATA DO PAGAMENTO) x A receber
  // (sessões não canceladas e não pagas, pela DATA DA SESSÃO — independente de realizada ou não).
  // Respeita o filtro de paciente e o mês selecionado; independente do filtro de quinzena.
  const quinzenaChartData = useMemo(() => {
    const inPatient = (r: Row) => patientFilter === "all" || r.patient?.id === patientFilter;
    const sum = (arr: Row[]) => arr.reduce((s, r) => s + Number(r.price ?? 0), 0);

    // Recebido = TODA sessão do mês já paga (inclusive pagamento antecipado feito em
    // outro mês). Antes filtrávamos por paid_at dentro do mês, o que fazia sumir do
    // gráfico as sessões pagas adiantado — a receita prevista do mês ficava menor.
    const recebidoBase = cashRows.filter((r) => inPatient(r));
    const aReceberBase = allValid.filter(
      (r) =>
        r.payment_status !== "paid" &&
        r.status !== "cancelled" &&
        r.status !== "no_show" &&
        inPatient(r)
    );

    const isFirst = (d: Date) => d.getDate() <= 15;
    const lastDay = monthEnd.getDate();
    // Quinzena do recebido: pela data do pagamento quando ela cai no mês; caso
    // contrário (pagamento antecipado), pela data da sessão.
    const refDate = (r: Row) => {
      if (r.paid_at) {
        const t = new Date(r.paid_at as string).getTime();
        if (t >= monthStartMs && t <= monthEndMs) return new Date(r.paid_at as string);
      }
      return new Date(r.scheduled_at);
    };
    const recebidoRows1 = recebidoBase.filter((r) => isFirst(refDate(r)));
    const recebidoRows2 = recebidoBase.filter((r) => !isFirst(refDate(r)));
    const aReceberRows1 = aReceberBase.filter((r) => isFirst(new Date(r.scheduled_at)));
    const aReceberRows2 = aReceberBase.filter((r) => !isFirst(new Date(r.scheduled_at)));
    const rec1 = sum(recebidoRows1);
    const rec2 = sum(recebidoRows2);
    const arec1 = sum(aReceberRows1);
    const arec2 = sum(aReceberRows2);
    return {
      bars: [
        { name: "1ª quinzena", periodo: "01 a 15", recebido: rec1, aReceber: arec1 },
        { name: "2ª quinzena", periodo: `16 a ${lastDay}`, recebido: rec2, aReceber: arec2 },
      ],
      rows: [
        { recebido: recebidoRows1, aReceber: aReceberRows1 },
        { recebido: recebidoRows2, aReceber: aReceberRows2 },
      ],
      totalRecebido: rec1 + rec2,
      totalAReceber: arec1 + arec2,
    };
  }, [allValid, cashRows, patientFilter, monthStartMs, monthEndMs, monthEnd]);

  // Detalhe da quinzena (clique no gráfico) — agrupa por paciente
  const [quinzenaDetail, setQuinzenaDetail] = useState<0 | 1 | null>(null);
  const quinzenaDetailData = useMemo(() => {
    if (quinzenaDetail === null) return null;
    const group = quinzenaChartData.rows[quinzenaDetail];
    const byPatient = new Map<string, {
      name: string;
      recebido: number; recebidoCount: number;
      aReceber: number; aReceberCount: number;
      earliest: number;
    }>();
    const ensure = (r: Row) => {
      const id = r.patient?.id ?? "sem-paciente";
      const name = r.patient?.full_name ?? "Sem paciente";
      let e = byPatient.get(id);
      if (!e) { e = { name, recebido: 0, recebidoCount: 0, aReceber: 0, aReceberCount: 0, earliest: Infinity }; byPatient.set(id, e); }
      return e;
    };
    group.recebido.forEach((r) => {
      const e = ensure(r);
      e.recebido += Number(r.price ?? 0);
      e.recebidoCount++;
      e.earliest = Math.min(e.earliest, new Date(r.scheduled_at).getTime());
    });
    group.aReceber.forEach((r) => {
      const e = ensure(r);
      e.aReceber += Number(r.price ?? 0);
      e.aReceberCount++;
      e.earliest = Math.min(e.earliest, new Date(r.scheduled_at).getTime());
    });
    return {
      title: quinzenaChartData.bars[quinzenaDetail].name,
      periodo: quinzenaChartData.bars[quinzenaDetail].periodo,
      patients: Array.from(byPatient.values()).sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
    };
  }, [quinzenaDetail, quinzenaChartData]);

  // Service breakdown — agrupa por serviço/atendimento separando previsto x realizado.
  // Previsto = todas as sessões não canceladas/no_show. Realizado = sessões concluídas.
  const serviceBreakdown = useMemo(() => {
    const labelFor = (r: Row) => {
      const svcName = (r.service as any)?.name as string | undefined;
      if (svcName) return svcName;
      if (r.session_type === "supervision") return "Supervisão";
      if (r.session_type === "clinical") return "Atendimento Clínico";
      return "Outros";
    };
    const map = new Map<string, {
      name: string;
      previstoTotal: number; previstoCount: number;
      realizadoTotal: number; realizadoCount: number;
    }>();
    const ensure = (name: string) => {
      let e = map.get(name);
      if (!e) { e = { name, previstoTotal: 0, previstoCount: 0, realizadoTotal: 0, realizadoCount: 0 }; map.set(name, e); }
      return e;
    };
    fortnightAllValid.forEach((r) => {
      const e = ensure(labelFor(r));
      e.previstoTotal += Number(r.price ?? 0);
      e.previstoCount++;
    });
    fortnightBillable.forEach((r) => {
      const e = ensure(labelFor(r));
      e.realizadoTotal += Number(r.price ?? 0);
      e.realizadoCount++;
    });
    return Array.from(map.values()).sort((a, b) => b.previstoTotal - a.previstoTotal);
  }, [fortnightAllValid, fortnightBillable]);

  const missingReference = useMemo(
    () =>
      billable.filter(
        (r) =>
          r.payment_status === "paid" &&
          (r.payment_method === "pix" || r.payment_method === "card") &&
          (!r.payment_reference || r.payment_reference.trim().length === 0)
      ),
    [billable]
  );

  const receitaSaudeToIssue = useMemo(
    () => fortnightAllValid.filter((r) => r.receita_saude_status === "to_issue"),
    [fortnightAllValid]
  );

  // Volume de atendimentos — sessões não canceladas no período/quinzena
  const volumeRows = useMemo(
    () => fortnightFilter_(rows.filter((r) => r.status !== "cancelled")),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, fortnightFilter]
  );

  // Planos de Atendimento no mês: séries recorrentes distintas com pelo
  // menos uma sessão no período (identificadas pelo marcador da Agenda em `notes`).
  const packagesStats = useMemo(() => {
    const seriesKeys = new Set<string>();
    let sessionsInPackages = 0;
    for (const r of volumeRows) {
      if (!isRecurringSession(r.notes)) continue;
      sessionsInPackages++;
      const key = getSeriesKey(r);
      if (key) seriesKeys.add(key);
    }
    return { count: seriesKeys.size, sessions: sessionsInPackages };
  }, [volumeRows]);

  // Sessões únicas no mês: agendamentos criados como sessão única na Agenda
  // (sem marcador de recorrência em `notes`).
  const avulsasStats = useMemo(() => {
    let count = 0;
    const patients = new Set<string>();
    for (const r of volumeRows) {
      if (isRecurringSession(r.notes)) continue;
      count++;
      const pid = r.patient?.id ?? r.patient?.full_name;
      if (pid) patients.add(pid);
    }
    return { count, patients: patients.size };
  }, [volumeRows]);



  const recentMissing = useMemo(() => {
    if (!reminderEnabled) return [];
    const cutoff = Date.now() - reminderWindow * 60 * 60 * 1000;
    return missingReference.filter((r) => {
      const ref = r.paid_at ?? r.scheduled_at;
      return ref ? new Date(ref).getTime() >= cutoff : false;
    });
  }, [missingReference, reminderEnabled, reminderWindow]);

  const olderMissing = useMemo(() => {
    const recentIds = new Set(recentMissing.map((r) => r.id));
    return missingReference.filter((r) => !recentIds.has(r.id));
  }, [missingReference, recentMissing]);

  // Group recent missing by patient + sort according to user preference
  const recentGrouped = useMemo(() => {
    const map = new Map<string, { name: string; rows: Row[] }>();
    for (const r of recentMissing) {
      const key = r.patient?.full_name ?? "—";
      const entry = map.get(key);
      if (entry) entry.rows.push(r);
      else map.set(key, { name: key, rows: [r] });
    }
    const enriched = Array.from(map.entries()).map(([key, v]) => {
      const totalValue = v.rows.reduce((s, r) => s + Number(r.price ?? 0), 0);
      const timestamps = v.rows.map((r) => new Date(r.paid_at ?? r.scheduled_at).getTime());
      return {
        key,
        name: v.name,
        rows: v.rows,
        totalValue,
        count: v.rows.length,
        latest: Math.max(...timestamps),
        earliest: Math.min(...timestamps),
      };
    });
    const sorted = [...enriched];
    switch (groupSort) {
      case "oldest":
        sorted.sort((a, b) => a.earliest - b.earliest);
        break;
      case "value":
        sorted.sort((a, b) => b.totalValue - a.totalValue || b.latest - a.latest);
        break;
      case "count":
        sorted.sort((a, b) => b.count - a.count || b.latest - a.latest);
        break;
      case "name":
        sorted.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
        break;
      case "recent":
      default:
        sorted.sort((a, b) => b.latest - a.latest);
    }
    return sorted;
  }, [recentMissing, groupSort]);

  const togglePatientExpanded = (key: string) => {
    setExpandedPatients((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  // Auto-reminder toast for paid PIX/card sessions in the configured window missing reference
  useEffect(() => {
    if (loading || !prefsLoaded || !reminderEnabled) return;
    const newOnes = recentMissing.filter((r) => !notifiedIdsRef.current.has(r.id));
    if (newOnes.length === 0) return;

    newOnes.forEach((r) => notifiedIdsRef.current.add(r.id));

    const windowLabel =
      reminderWindow === 24
        ? "24h"
        : reminderWindow < 24
        ? `${reminderWindow}h`
        : `${Math.round(reminderWindow / 24)}d`;

    if (groupByPatient) {
      // Group new ones by patient for the toast description
      const byPatient = new Map<string, number>();
      for (const r of newOnes) {
        const name = r.patient?.full_name ?? "Paciente";
        byPatient.set(name, (byPatient.get(name) ?? 0) + 1);
      }
      const summary = Array.from(byPatient.entries())
        .slice(0, 3)
        .map(([n, c]) => (c > 1 ? `${n} (${c})` : n))
        .join(", ");
      const extra = byPatient.size > 3 ? ` e mais ${byPatient.size - 3} paciente(s)` : "";

      toast.warning(
        byPatient.size === 1
          ? `Pagamentos sem referência: ${Array.from(byPatient.keys())[0]}`
          : `${byPatient.size} pacientes com pagamentos sem referência`,
        {
          description: `${summary}${extra} · ${newOnes.length} sessão(ões) nas últimas ${windowLabel} via PIX/cartão.`,
          duration: 8000,
          action: {
            label: "Revisar",
            onClick: () =>
              recentAlertRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }),
          },
        }
      );
    } else {
      const names = newOnes
        .slice(0, 2)
        .map((r) => r.patient?.full_name ?? "Paciente")
        .join(", ");
      const extra = newOnes.length > 2 ? ` e mais ${newOnes.length - 2}` : "";

      toast.warning(
        newOnes.length === 1
          ? "Pagamento recente sem referência"
          : `${newOnes.length} pagamentos recentes sem referência`,
        {
          description: `${names}${extra} · marcado(s) como pago(s) nas últimas ${windowLabel} via PIX/cartão.`,
          duration: 8000,
          action: {
            label: "Revisar",
            onClick: () =>
              recentAlertRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }),
          },
        }
      );
    }
  }, [recentMissing, loading, prefsLoaded, reminderEnabled, reminderWindow, groupByPatient]);


  const updatePayment = async (id: string, value: PaymentStatus) => {
    const { error } = await supabase
      .from("sessions")
      .update({
        payment_status: value,
        paid_at: value === "paid" ? new Date().toISOString() : null,
      })
      .eq("id", id);
    if (error) {
      toast.error("Não foi possível atualizar.");
      return;
    }
    toast.success(value === "paid" ? "Sessão marcada como paga." : "Sessão marcada como pendente.");
    load();
  };

  /** Dá baixa (ou reabre) o pagamento de todas as sessões da mesma cobrança. */
  const updatePaymentGroup = async (ids: string[], value: PaymentStatus) => {
    if (ids.length === 0) return;
    const { error } = await supabase
      .from("sessions")
      .update({
        payment_status: value,
        paid_at: value === "paid" ? new Date().toISOString() : null,
      })
      .in("id", ids);
    if (error) {
      toast.error("Não foi possível atualizar o pagamento.");
      return;
    }
    toast.success(
      value === "paid"
        ? ids.length > 1 ? `${ids.length} sessões marcadas como pagas.` : "Sessão marcada como paga."
        : "Pagamento marcado como pendente."
    );
    load();
  };

  /** Atualiza a situação da Receita Saúde de todas as sessões da cobrança. */
  const updateReceitaSaudeGroup = async (ids: string[], value: ReceitaSaudeStatus | null) => {
    if (ids.length === 0) return;
    const { error } = await supabase
      .from("sessions")
      .update({ receita_saude_status: value })
      .in("id", ids);
    if (error) {
      toast.error("Não foi possível atualizar a Receita Saúde.");
      return;
    }
    toast.success(
      value === "issued" ? "Receita Saúde marcada como emitida." :
      value === "to_issue" ? "Receita Saúde marcada como não emitida." :
      "Receita Saúde marcada como não se aplica."
    );
    load();
  };



  // ── Planos de Atendimento concluídos → cobrança ──────────────────────
  // Um plano é considerado concluído quando todas as sessões da série já
  // foram realizadas (e o total previsto no plano foi cumprido).
  type PlanBilling = {
    key: string;
    name: string;
    patientId: string | null;
    sessions: Row[];
    sessionsCount: number;
    totalDeclared: number;
    totalValue: number;
    pendingValue: number;
    status: BillingStatus;
    dueDate: string | null;
    sentAt: string | null;
    lastSessionAt: string;
  };

  const planBillings: PlanBilling[] = useMemo(() => {
    const base = fortnightFilter_(rows.filter((r) => r.status !== "cancelled" && isRecurringSession(r.notes)));
    const activeIds = new Set(base.map((r) => r.id));
    const history = new Map(planRowsAll.map((r) => [r.id, r]));
    for (const r of base) history.set(r.id, r);
    const out: PlanBilling[] = [];
    for (const series of groupSessionSeries([...history.values()])) {
      if (!series.some((r) => activeIds.has(r.id))) continue;
      const list = series.filter((r) => r.status !== "cancelled");
      if (!list.length) continue;
      const key = planGroupIdOf(list[0].notes) ? `gid::${planGroupIdOf(list[0].notes)}` : `series::${series[0].id}`;
      const declared = Number(list[0].notes?.match(/Plano (\d+) sess/)?.[1] ?? list.length);
      const allDone = list.every((r) => r.status === "completed");
      if (!allDone || list.length < declared) continue;
      const { status, dueDate, sentAt } = billingStatusOf(list, billingReminderDays, "plan");
      out.push({
        key,
        name: list[0].patient?.full_name ?? "—",
        patientId: list[0].patient?.id ?? null,
        sessions: list,
        sessionsCount: list.length,
        totalDeclared: declared,
        totalValue: list.reduce((s, r) => s + Number(r.price ?? 0), 0),
        pendingValue: list.filter((r) => r.payment_status === "pending").reduce((s, r) => s + Number(r.price ?? 0), 0),
        status,
        dueDate,
        sentAt,
        lastSessionAt: list[list.length - 1].scheduled_at,
      });
    }
    const order: Record<BillingStatus, number> = { vencida: 0, perto: 1, a_enviar: 2, enviada: 3, pago: 4, na: 5 };
    return out.sort((a, b) => order[a.status] - order[b.status] || a.name.localeCompare(b.name, "pt-BR"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, planRowsAll, fortnightFilter, billingReminderDays]);

  const planBillingStats = useMemo(() => {
    const count = (s: BillingStatus) => planBillings.filter((p) => p.status === s).length;
    return {
      enviadas: planBillings.filter((p) => p.status === "enviada" || p.status === "perto" || p.status === "vencida").length,
      perto: count("perto"),
      vencidas: count("vencida"),
      aEnviar: count("a_enviar"),
      pagos: count("pago"),
      emAberto: planBillings.reduce((s, p) => s + p.pendingValue, 0),
    };
  }, [planBillings]);

  // ── Lembrete automático de cobranças perto do vencimento ─────────────
  // Ao abrir o Financeiro, avisa (toast + notificação no sininho) sobre os
  // planos que vencem dentro da janela configurada ou já vencidos.
  // Cada plano é notificado uma vez por dia por vencimento.
  useEffect(() => {
    if (loading || !prefsLoaded || !billingReminderEnabled || !user) return;
    const alerts = planBillings.filter((p) => p.status === "perto" || p.status === "vencida");
    if (alerts.length === 0) return;

    const todayKey = new Date().toISOString().slice(0, 10);
    const storageKey = `psireal_billing_reminder_${user.id}`;
    let sent: Record<string, string> = {};
    try {
      sent = JSON.parse(localStorage.getItem(storageKey) ?? "{}");
    } catch {
      sent = {};
    }

    const novos = alerts.filter((p) => {
      const memo = `${todayKey}::${p.dueDate ?? "sem-data"}::${p.status}`;
      if (billingNotifiedRef.current.has(p.key)) return false;
      return sent[p.key] !== memo;
    });
    if (novos.length === 0) return;

    novos.forEach((p) => {
      billingNotifiedRef.current.add(p.key);
      sent[p.key] = `${todayKey}::${p.dueDate ?? "sem-data"}::${p.status}`;
    });
    try {
      localStorage.setItem(storageKey, JSON.stringify(sent));
    } catch {
      /* storage indisponível — o aviso ainda aparece nesta sessão */
    }

    const vencidas = novos.filter((p) => p.status === "vencida");
    const titulo = vencidas.length === novos.length
      ? `${novos.length} ${novos.length === 1 ? "cobrança vencida" : "cobranças vencidas"}`
      : `${novos.length} ${novos.length === 1 ? "cobrança perto do vencimento" : "cobranças perto do vencimento"}`;
    const detalhe = novos
      .map((p) => `${p.name}${p.dueDate ? ` · vence ${formatDue(p.dueDate)}` : ""}`)
      .slice(0, 4)
      .join(" · ");

    toast.warning(titulo, {
      description: detalhe + (novos.length > 4 ? ` · +${novos.length - 4}` : ""),
      duration: 9000,
      action: {
        label: "Ver cobranças",
        onClick: () => billingSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }),
      },
    });

    // Notificação persistente no sininho
    supabase
      .from("notifications")
      .insert(
        novos.map((p) => ({
          user_id: user.id,
          title: p.status === "vencida" ? "Cobrança vencida" : "Cobrança perto do vencimento",
          message: `${p.name} · Plano de ${p.totalDeclared} sessões · ${formatBRL(p.pendingValue)}${p.dueDate ? ` · vencimento ${formatDue(p.dueDate)}` : ""}`,
          type: "general" as const,
        }))
      )
      .then(({ error }) => {
        if (error) console.warn("Não foi possível registrar a notificação de cobrança:", error.message);
      });

    // Histórico de lembretes (quando avisou e com qual antecedência)
    logBillingReminders(novos, "auto");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planBillings, loading, prefsLoaded, billingReminderEnabled, billingReminderDays, user]);

  /** Grava no histórico cada aviso de cobrança disparado. */
  const logBillingReminders = async (plans: PlanBilling[], channel: "auto" | "manual") => {
    if (!user || plans.length === 0) return;
    const { error } = await supabase.from("billing_reminder_logs").insert(
      plans.map((p) => ({
        user_id: user.id,
        patient_id: p.patientId,
        plan_key: p.key,
        plan_label: `${p.name} · Plano de ${p.totalDeclared} sessões`,
        status: p.status,
        due_date: p.dueDate,
        days_ahead: p.dueDate ? daysUntil(p.dueDate) : null,
        pending_value: p.pendingValue,
        channel,
      }))
    );
    if (error) {
      console.warn("Não foi possível registrar o histórico do lembrete:", error.message);
      return;
    }
    setReminderLogsVersion((v) => v + 1);
  };

  const markBillingSent = async (plan: PlanBilling) => {
    const nowIso = new Date().toISOString();
    const pending = plan.sessions.filter((r) => r.payment_status === "pending");
    const ids = (pending.length ? pending : plan.sessions).map((r) => r.id);
    const due = new Date();
    due.setDate(due.getDate() + 7);
    const dueStr = plan.dueDate ?? due.toISOString().slice(0, 10);
    const { error } = await supabase
      .from("sessions")
      .update({ billing_sent_at: nowIso, payment_due_date: dueStr } as any)
      .in("id", ids);
    if (error) {
      toast.error("Não foi possível registrar o envio da cobrança.");
      return;
    }
    await logBillingReminders([{ ...plan, dueDate: dueStr }], "manual");
    notifySessionDataChanged();
    toast.success(`Cobrança registrada como enviada · vence em ${formatDue(dueStr)}`);
    load();
  };

  /**
   * Envio (ou reenvio) de cobrança pelo WhatsApp.
   * Reutiliza o mesmo modelo de mensagem da Agenda e o mesmo registro
   * financeiro (sessions.billing_sent_at + billing_reminder_logs).
   */
  const getBillingTarget = (list: Row[], isPlan: boolean) => {
    // Plano/pacote: cobra o valor do plano (inclui sessões futuras contratadas).
    // Sessão avulsa: permite cobrar antes ou depois da sessão — inclui
    // realizadas, agendadas e confirmadas (exclui canceladas e faltas).
    const cobravel = isPlan
      ? list.filter((r) => r.status !== "cancelled")
      : list.filter((r) => r.status === "completed" || r.status === "scheduled" || r.status === "confirmed");
    const pending = cobravel.filter((r) => r.payment_status === "pending");
    return pending.length ? pending : cobravel;
  };

  const prepareSeriesBilling = async (anchor: Row, context: { key: string; name: string; patientId: string | null }) => {
    if (!user || !context.patientId || sendingBillingKey) return;
    setSendingBillingKey(context.key);
    try {
      const { data, error } = await supabase.from("sessions")
        .select("id, scheduled_at, status, payment_status, payment_method, payment_reference, receita_saude_status, price, paid_at, session_type, notes, billing_sent_at, payment_due_date, patient:patients!sessions_patient_id_fkey(id, full_name), service:services(name)")
        .eq("user_id", user.id).eq("patient_id", context.patientId)
        .ilike("notes", "%Plano %sess%");
      if (error) throw error;
      const series = sessionSeriesFor((data ?? []) as Row[], anchor.id)
        .filter((r) => r.status !== "cancelled" && r.payment_status === "pending");
      if (!series.length) { toast.info("Este plano não tem sessões pendentes."); return; }
      const billing = billingStatusOf(series, billingReminderDays, "plan");
      setSettle(null);
      setConfirmSend({ key: `${context.patientId}::series-${anchor.id}`, name: context.name,
        patientId: context.patientId, sessions: series, isPlan: true,
        dueDate: billing.dueDate, status: billing.status, isResend: !!billing.sentAt });
    } catch {
      toast.error("Não foi possível carregar o plano completo. Tente novamente.");
    } finally { setSendingBillingKey(null); }
  };

  /**
   * Monta a mensagem de cobrança com todos os campos preenchidos
   * (paciente, sessões, valor, vencimento e forma de pagamento).
   * Usada tanto na pré-visualização editável quanto no envio.
   */
  const buildBillingMessage = (args: {
    name: string;
    sessions: Row[];
    isPlan?: boolean;
    dueDate: string | null;
  }) => {
    const target = getBillingTarget(args.sessions, !!args.isPlan);
    const valueNumber = target.reduce((s, r) => s + Number(r.price ?? 0), 0);
    const value = valueNumber > 0 ? formatBRL(valueNumber) : "a combinar";
    const dates = target
      .slice()
      .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at))
      .map((r) => format(new Date(r.scheduled_at), "dd/MM/yyyy"));

    let dueStr = args.dueDate;
    if (!dueStr) {
      const d = new Date();
      d.setDate(d.getDate() + 7);
      dueStr = d.toISOString().slice(0, 10);
    }

    const firstName = psiName ? psiName.split(" ")[0] : "";
    const sessionLine =
      target.length === 0
        ? "Passando para lembrar do acerto do nosso atendimento."
        : target.length > 1
          ? `Passando para lembrar do acerto referente às nossas ${target.length} sessões de ${dates.join(", ")}.`
          : `Passando para lembrar do acerto referente à nossa sessão de ${dates[0]}.`;

    const message = [
      `Olá, ${args.name}! Aqui é a sua psi, ${firstName || "sua psicóloga"}.`,
      "",
      sessionLine,
      "",
      `Valor: ${value}`,
      `Vencimento: ${formatDue(dueStr)}`,
      pixKey
        ? `Chave Pix: ${pixKey}`
        : "Pagamento: me avise por aqui a forma que preferir que eu envio os dados.",
      "",
      "Assim que realizar, pode me enviar o comprovante por aqui. Qualquer dúvida, fico à disposição!",
      "",
      psiName || "",
      psiCrp ? `Psicóloga | CRP ${psiCrp}` : "Psicóloga",
    ]
      .filter(Boolean)
      .join("\n");

    return { message, target, dates, valueNumber, dueStr };
  };

  // Preenche o texto editável sempre que a conferência de cobrança abre.
  useEffect(() => {
    if (!confirmSend) return;
    setDraftMessage(
      buildBillingMessage({
        name: confirmSend.name,
        sessions: confirmSend.sessions,
        isPlan: confirmSend.isPlan,
        dueDate: confirmSend.dueDate,
      }).message
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [confirmSend, pixKey, psiName, psiCrp]);

  const sendBillingWhatsApp = async (args: {
    key: string;
    name: string;
    patientId: string | null;
    sessions: Row[];
    dueDate: string | null;
    status: BillingStatus;
    isResend: boolean;
    isPlan?: boolean;
    messageOverride?: string;
  }) => {
    const { key, name, patientId, sessions: list, isResend, isPlan } = args;
    if (!user || list.length === 0) return;
    setSendingBillingKey(key);

    const built = buildBillingMessage({ name, sessions: list, isPlan, dueDate: args.dueDate });
    const target = built.target;
    if (target.length === 0) {
      setSendingBillingKey(null);
      toast.info(
        isPlan
          ? "Nada a cobrar: este plano já está quitado."
          : "Nada a cobrar: não há sessões pendentes (realizadas ou agendadas)."
      );
      return;
    }
    const ids = target.map((r) => r.id);
    const valueNumber = built.valueNumber;
    const dates = built.dates;
    const dueStr = built.dueStr;
    const message = (args.messageOverride?.trim() ? args.messageOverride : built.message);


    const contact = patientId ? patientContacts[patientId] : undefined;
    const phone =
      (contact?.has_financial_responsible && contact?.financial_responsible_phone
        ? normalizePhoneForWhatsApp(contact.financial_responsible_phone)
        : normalizePhoneForWhatsApp(contact?.phone ?? null)) ?? "";

    let channel: "whatsapp" | "clipboard" = "whatsapp";
    if (phone) {
      window.open(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`, "_blank");
    } else {
      channel = "clipboard";
      try {
        await navigator.clipboard.writeText(message);
        toast.info("Paciente sem telefone cadastrado — mensagem copiada.");
      } catch {
        toast.error("Paciente sem telefone cadastrado.");
      }
    }

    const nowIso = new Date().toISOString();
    const { error } = await supabase
      .from("sessions")
      .update({ billing_sent_at: nowIso, payment_due_date: dueStr } as any)
      .in("id", ids);
    if (error) {
      setSendingBillingKey(null);
      toast.error("Não foi possível registrar o envio da cobrança.");
      return;
    }

    const { error: logError } = await supabase.from("billing_reminder_logs").insert({
      user_id: user.id,
      patient_id: patientId,
      plan_key: key,
      plan_label: `${name} · ${isPlan ? "Plano de atendimento" : "Sessão avulsa"} · ${target.length} ${target.length === 1 ? "sessão" : "sessões"}`,
      status: args.status,
      due_date: dueStr,
      days_ahead: daysUntil(dueStr),
      pending_value: valueNumber,
      channel,
      is_resend: isResend,
      session_ids: ids,
      sessions_label: dates.join(", "),
    } as any);
    if (logError) console.warn("Não foi possível registrar o histórico do envio:", logError.message);

    await logWhatsAppMessage({
      patientId,
      sessionId: ids.length === 1 ? ids[0] : null,
      type: "billing",
      phone: phone || null,
      detail: `${isPlan ? "Plano de atendimento" : "Sessão avulsa"} · ${dates.join(", ")}`,
      channel,
    });

    setReminderLogsVersion((v) => v + 1);
    notifySessionDataChanged();
    toast.success(isResend ? "Cobrança reenviada e registrada" : "Cobrança enviada e registrada", {
      description: `Vencimento ${formatDue(dueStr)}`,
    });
    setSendingBillingKey(null);
    load();
  };



  const updatePlanDueDate = async (plan: PlanBilling, value: string) => {
    const ids = plan.sessions.filter((r) => r.payment_status === "pending").map((r) => r.id);
    if (ids.length === 0) return;
    const { error } = await supabase
      .from("sessions")
      .update({ payment_due_date: value || null } as any)
      .in("id", ids);
    if (error) {
      toast.error("Não foi possível salvar o vencimento.");
      return;
    }
    load();
  };

  const markPlanPaid = async (plan: PlanBilling) => {
    const ids = plan.sessions.filter((r) => r.payment_status === "pending").map((r) => r.id);
    if (ids.length === 0) return;
    const { error } = await supabase
      .from("sessions")
      .update({ payment_status: "paid", paid_at: new Date().toISOString() })
      .in("id", ids);
    if (error) {
      toast.error("Não foi possível atualizar o pagamento.");
      return;
    }
    await recordPaymentChange(ids, "paid");
    toast.success("Plano de Atendimento marcado como pago.");
    notifySessionDataChanged();
    load();
  };

  /** Sessões que podem receber baixa: qualquer sessão pendente não cancelada
   *  (inclui sessões agendadas — pagamento antecipado é permitido). */
  const settleableSessions = (g: { isPlan: boolean; sessions: Row[] }) =>
    g.sessions
      .filter((r) => r.payment_status === "pending" && r.status !== "cancelled")
      .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));

  /** Baixa rápida direto no card.
   *  Só quita direto quando há UMA sessão pendente (ou quando é Plano de Atendimento,
   *  cujo pagamento é único). Com várias sessões avulsas pendentes, abre o painel
   *  para a psicóloga escolher exatamente qual sessão receber. */
  const [quickSettling, setQuickSettling] = useState<string | null>(null);
  const quickSettle = async (g: NonNullable<typeof settle>) => {
    const pendentes = settleableSessions(g);
    if (pendentes.length === 0) {
      toast.info("Não há sessões pendentes para dar baixa.");
      return;
    }
    if (!g.isPlan && pendentes.length > 1) {
      openSettle(g);
      toast.info("Escolha a sessão que foi paga.");
      return;
    }
    const ids = pendentes.map((r) => r.id);
    setQuickSettling(g.key);
    const { error } = await supabase
      .from("sessions")
      .update({ payment_status: "paid", paid_at: new Date().toISOString() })
      .in("id", ids)
      .eq("payment_status", "pending");
    setQuickSettling(null);
    if (error) {
      toast.error("Não foi possível dar baixa no pagamento.");
      return;
    }
    await recordPaymentChange(ids, "paid");
    toast.success(`Baixa registrada para ${g.name} (${ids.length} ${ids.length === 1 ? "sessão" : "sessões"}).`);
    notifySessionDataChanged();
    await load();
    setPaymentReturn(g);
  };


  const openSettle = (g: NonNullable<typeof settle>) => {
    setSettle(g);
    setSettleSelected(new Set(settleableSessions(g).map((r) => r.id)));
  };

  // Após a baixa, retorna ao mesmo paciente, mesmo se o filtro ocultar seu card.
  useEffect(() => {
    const target = paymentReturn;
    if (!target || loading || settle) return;
    setPaymentReturn(null);
    const origin = paymentHistoryOriginRef.current;
    paymentHistoryOriginRef.current = null;
    if (origin) {
      setFinanceHistory(origin);
      return;
    }
    const card = paymentCardsRef.current.get(target.key);
    if (card) {
      card.scrollIntoView({ block: "center", behavior: "instant" });
      card.focus({ preventScroll: true });
    } else if (target.patientId) {
      setFinanceHistory({ id: target.patientId, name: target.name });
    }
  }, [paymentReturn, loading, settle]);

  // ── Exportação (CSV / PDF) dos registros financeiros do mês ─────────────
  const SESSION_STATUS_LABEL: Record<string, string> = {
    scheduled: "Agendada",
    confirmed: "Confirmada",
    completed: "Realizada",
    cancelled: "Cancelada",
    no_show: "Falta",
  };
  const PAYMENT_METHOD_LABEL: Record<string, string> = { pix: "PIX", card: "Cartão", cash: "Dinheiro" };

  /** Linhas exportáveis: sessões do mês, sem canceladas nem despesas. */
  const exportRows = () =>
    rawRows
      .filter((r) => r.status !== "cancelled" && !(r as any).is_expense)
      .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));

  const monthLabel = () => format(monthCursor, "MMMM 'de' yyyy", { locale: ptBR });
  const monthSlug = () => format(monthCursor, "yyyy-MM");

  const exportCSV = () => {
    const rows = exportRows();
    if (rows.length === 0) {
      toast.info("Nenhum registro financeiro neste mês para exportar.");
      return;
    }
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const dt = (iso: string | null) =>
      iso ? format(new Date(iso), "dd/MM/yyyy HH:mm") : "";
    const dOnly = (iso: string | null) =>
      iso ? format(new Date(iso), "dd/MM/yyyy") : "";
    const header = [
      "Data da sessão", "Paciente", "Serviço", "Status da sessão", "Valor (R$)",
      "Pagamento", "Método", "Referência", "Data do pagamento", "Cobrança enviada em", "Vencimento",
    ].map(esc).join(";");
    const lines = rows.map((r) =>
      [
        dt(r.scheduled_at),
        r.patient?.full_name ?? "—",
        r.service?.name ?? "—",
        SESSION_STATUS_LABEL[r.status] ?? r.status,
        r.price != null ? Number(r.price).toFixed(2).replace(".", ",") : "",
        r.payment_status === "paid" ? "Pago" : "Pendente",
        r.payment_method ? PAYMENT_METHOD_LABEL[r.payment_method] ?? r.payment_method : "",
        r.payment_reference ?? "",
        dt(r.paid_at),
        dt(r.billing_sent_at),
        r.payment_due_date ? dOnly(`${r.payment_due_date}T12:00:00`) : "",
      ].map(esc).join(";")
    );
    // BOM para o Excel abrir com acentos corretos
    const blob = new Blob(["\uFEFF" + [header, ...lines].join("\r\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `financeiro-${monthSlug()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("CSV exportado com os registros do mês.");
  };

  const exportPDF = () => {
    const rows = exportRows();
    if (rows.length === 0) {
      toast.info("Nenhum registro financeiro neste mês para exportar.");
      return;
    }
    const escHtml = (v: string) =>
      v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const dt = (iso: string | null) =>
      iso ? format(new Date(iso), "dd/MM/yyyy HH:mm") : "—";
    const totalPago = rows
      .filter((r) => r.payment_status === "paid")
      .reduce((s, r) => s + (Number(r.price) || 0), 0);
    const totalAberto = rows
      .filter((r) => r.payment_status !== "paid")
      .reduce((s, r) => s + (Number(r.price) || 0), 0);
    const trs = rows
      .map((r) => {
        const pago = r.payment_status === "paid";
        return `<tr>
          <td>${dt(r.scheduled_at)}</td>
          <td>${escHtml(r.patient?.full_name ?? "—")}</td>
          <td>${escHtml(r.service?.name ?? "—")}</td>
          <td>${SESSION_STATUS_LABEL[r.status] ?? r.status}</td>
          <td class="num">${r.price != null ? formatBRL(Number(r.price)) : "—"}</td>
          <td><span class="pill ${pago ? "ok" : "pend"}">${pago ? "Pago" : "Pendente"}</span></td>
          <td>${r.payment_method ? PAYMENT_METHOD_LABEL[r.payment_method] ?? r.payment_method : "—"}</td>
          <td>${dt(r.paid_at)}</td>
          <td>${r.payment_due_date ? format(new Date(`${r.payment_due_date}T12:00:00`), "dd/MM/yyyy") : "—"}</td>
        </tr>`;
      })
      .join("");
    const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
      <title>Financeiro · ${monthLabel()}</title>
      <style>
        body{font-family:Inter,Arial,sans-serif;color:#333;margin:32px;font-size:12px}
        h1{font-size:18px;color:#A57164;margin:0}
        .sub{color:#777;margin:4px 0 16px}
        .totals{display:flex;gap:24px;margin-bottom:16px}
        .totals div{border:1px solid #e5e0d8;border-radius:8px;padding:8px 14px}
        .totals b{display:block;font-size:15px}
        .ok-c{color:#3D5C35}.pend-c{color:#b91c1c}
        table{width:100%;border-collapse:collapse}
        th{background:#A57164;color:#fff;text-align:left;padding:6px 8px;font-size:11px}
        td{border-bottom:1px solid #eee6de;padding:6px 8px;vertical-align:top}
        .num{text-align:right;white-space:nowrap}
        .pill{border-radius:999px;padding:1px 8px;font-size:10px;font-weight:600}
        .pill.ok{background:#e6efe3;color:#3D5C35}
        .pill.pend{background:#fdeaea;color:#b91c1c}
        footer{margin-top:20px;color:#999;font-size:10px}
        @media print{body{margin:12mm}}
      </style></head><body>
      <h1>Psi Real · Relatório financeiro</h1>
      <p class="sub">${monthLabel()} — gerado em ${format(new Date(), "dd/MM/yyyy 'às' HH:mm")}</p>
      <div class="totals">
        <div><span>Recebido</span><b class="ok-c">${formatBRL(totalPago)}</b></div>
        <div><span>Em aberto</span><b class="pend-c">${formatBRL(totalAberto)}</b></div>
        <div><span>Registros</span><b>${rows.length}</b></div>
      </div>
      <table><thead><tr>
        <th>Data</th><th>Paciente</th><th>Serviço</th><th>Status</th><th>Valor</th>
        <th>Pagamento</th><th>Método</th><th>Pago em</th><th>Vencimento</th>
      </tr></thead><tbody>${trs}</tbody></table>
      <footer>Documento gerado pelo Psi Real para conferência e controle interno.</footer>
      <script>window.onload=()=>window.print()</script>
      </body></html>`;
    const w = window.open("", "_blank");
    if (!w) {
      toast.error("Permita pop-ups para gerar o PDF.");
      return;
    }
    w.document.write(html);
    w.document.close();
  };

  /** Registra pagamento das sessões informadas (sem duplicar: só pendentes). */
  const settlePayment = async (ids: string[], label: string) => {
    if (ids.length === 0) return;
    setSettling(true);
    const { error } = await supabase
      .from("sessions")
      .update({ payment_status: "paid", paid_at: new Date().toISOString() })
      .in("id", ids)
      .eq("payment_status", "pending");
    setSettling(false);
    if (error) {
      toast.error("Não foi possível registrar o pagamento.");
      return;
    }
    await recordPaymentChange(ids, "paid");
    toast.success(label);
    const returnPatient = settle;
    notifySessionDataChanged();
    await load();
    skipPaymentCloseFocusRef.current = true;
    setPaymentReturn(returnPatient);
    setSettle(null);
    setSettleSelected(new Set());
  };

  /** Desfaz a baixa: volta as sessões informadas para "pendente". */
  const undoPayment = async (ids: string[], label: string) => {
    if (ids.length === 0) return;
    setSettling(true);
    const { error } = await supabase
      .from("sessions")
      .update({ payment_status: "pending", paid_at: null })
      .in("id", ids)
      .eq("payment_status", "paid");
    setSettling(false);
    if (error) {
      toast.error("Não foi possível desfazer a baixa.");
      return;
    }
    await recordPaymentChange(ids, "undone");
    toast.success(label);
    notifySessionDataChanged();
    setSettleSelected(new Set());
    load();
  };




  return (
    <div className="space-y-6 animate-fade-up">
      <HelpCard
        id="financeiro"
        title="Financeiro"
        description="Acompanhe pagamentos, sessões faturadas, cobranças e indicadores financeiros da clínica."
        sections={[
          { label: "Quando usar", content: "Semanalmente para conferir recebimentos, marcar pagamentos e enviar cobranças; mensalmente para conciliar a Receita Saúde." },
          { label: "Conexões", content: "Alimentado pelas sessões da Agenda e pelos valores cadastrados em cada paciente. As alterações refletem no histórico financeiro de cada ficha." },
        ]}
      />
      <header className="flex flex-col gap-5 rounded-2xl border border-primary/15 bg-gradient-to-br from-card to-primary/5 p-5 sm:p-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-3 sm:gap-4 min-w-0">
          <span className="hidden sm:flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent/15 text-accent">
            <Wallet className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h1 className="font-display text-3xl md:text-4xl font-semibold tracking-tight text-foreground">Financeiro</h1>
            <p className="mt-1.5 text-sm md:text-base text-muted-foreground max-w-2xl">
              Gestão de pagamentos, recebimentos e Receita Saúde.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 lg:justify-end">
          <RefreshButton />

          {/* Busca por paciente — pesquisável e em ordem alfabética */}
          <Popover open={patientPickerOpen} onOpenChange={setPatientPickerOpen}>
            <PopoverTrigger asChild>
              <Button
                id="patient-filter"
                variant="outline"
                role="combobox"
                aria-expanded={patientPickerOpen}
                aria-label="Buscar paciente no Financeiro"
                className="h-10 w-full justify-start gap-2 sm:w-[270px]"
              >
                <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate text-left font-normal">
                  {patientFilter === "all"
                    ? "Buscar paciente..."
                    : patientOptions.find((p) => p.id === patientFilter)?.name ?? "Buscar paciente..."}
                </span>
                {patientFilter !== "all" && (
                  <span
                    role="button"
                    tabIndex={0}
                    aria-label="Limpar paciente"
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground"
                    onClick={(event) => {
                      event.stopPropagation();
                      setPatientFilter("all");
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        event.stopPropagation();
                        setPatientFilter("all");
                      }
                    }}
                  >
                    <X className="h-3.5 w-3.5" />
                  </span>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-[min(340px,calc(100vw-2rem))] p-0">
              <Command>
                <CommandInput placeholder="Digite o nome do paciente" />
                <CommandList>
                  <CommandEmpty>Nenhum paciente encontrado.</CommandEmpty>
                  <CommandGroup heading={`${patientOptions.length} pacientes`}>
                    <CommandItem
                      value="Todos os pacientes"
                      onSelect={() => {
                        setPatientFilter("all");
                        setPatientPickerOpen(false);
                      }}
                      className="gap-2 py-2.5"
                    >
                      <Check className={`h-4 w-4 ${patientFilter === "all" ? "opacity-100" : "opacity-0"}`} />
                      Todos os pacientes
                    </CommandItem>
                    {patientOptions.map((patient) => (
                      <CommandItem
                        key={patient.id}
                        value={patient.name}
                        onSelect={() => {
                          setPatientFilter(patient.id);
                          setPatientPickerOpen(false);
                        }}
                        className="gap-2 py-2.5"
                      >
                        <Check className={`h-4 w-4 ${patientFilter === patient.id ? "opacity-100" : "opacity-0"}`} />
                        <span className="truncate">{patient.name}</span>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>

          {patientFilter !== "all" && (
            <Button
              type="button"
              variant="ghost"
              className="h-10 w-full gap-1.5 sm:w-auto"
              onClick={() => setPatientFilter("all")}
              aria-label="Limpar busca por paciente e manter o status selecionado"
            >
              <X className="h-4 w-4" />
              Limpar busca
            </Button>
          )}

          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className="gap-2">
                <BarChart3 className="h-4 w-4" />
                Filtros
                <ChevronDown className="h-3.5 w-3.5 opacity-70" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-80 space-y-4">
              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">Período do mês</Label>
                <Tabs value={fortnightFilter} onValueChange={(v) => setFortnightFilter(v as FortnightFilter)}>
                  <TabsList className="w-full">
                    <TabsTrigger className="flex-1" value="all">Mês todo</TabsTrigger>
                    <TabsTrigger className="flex-1" value="first">1ª quinz.</TabsTrigger>
                    <TabsTrigger className="flex-1" value="second">2ª quinz.</TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              <div className="space-y-2">
                <Label htmlFor="receita-saude-filter" className="text-xs text-muted-foreground">Receita Saúde</Label>
                <Select value={receitaSaudeFilter} onValueChange={(v) => setReceitaSaudeFilter(v as ReceitaSaudeFilter)}>
                  <SelectTrigger id="receita-saude-filter" className="h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos</SelectItem>
                    <SelectItem value="to_issue">A emitir</SelectItem>
                    <SelectItem value="issued">Emitido</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {(fortnightFilter !== "all" || receitaSaudeFilter !== "all" || patientFilter !== "all" || paymentView !== "all") && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full"
                  onClick={() => { setFortnightFilter("all"); setReceitaSaudeFilter("all"); setPatientFilter("all"); setPaymentView("all"); }}
                >
                  Limpar filtros
                </Button>
              )}
            </PopoverContent>
          </Popover>


          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="icon" title="Preferências do lembrete">
                <Settings2 className="h-4 w-4" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-80">
              <div className="space-y-4">
                <div>
                  <h3 className="font-medium text-sm">Lembrete automático</h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    Avisa sobre pagamentos PIX/cartão sem referência.
                  </p>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <Label htmlFor="reminder-enabled" className="text-sm">Ativar toast e banner</Label>
                    <p className="text-xs text-muted-foreground">
                      Mostra notificação ao abrir e destaca no topo.
                    </p>
                  </div>
                  <Switch
                    id="reminder-enabled"
                    checked={reminderEnabled}
                    disabled={!prefsLoaded || savingPrefs}
                    onCheckedChange={(v) => {
                      setReminderEnabled(v);
                      savePrefs({ enabled: v });
                    }}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="reminder-window" className="text-sm">
                    Janela considerada recente
                  </Label>
                  <Select
                    value={String(reminderWindow)}
                    disabled={!prefsLoaded || !reminderEnabled || savingPrefs}
                    onValueChange={(v) => {
                      const n = Number(v);
                      setReminderWindow(n);
                      savePrefs({ window: n });
                    }}
                  >
                    <SelectTrigger id="reminder-window">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">Última hora</SelectItem>
                      <SelectItem value="6">Últimas 6 horas</SelectItem>
                      <SelectItem value="12">Últimas 12 horas</SelectItem>
                      <SelectItem value="24">Últimas 24 horas</SelectItem>
                      <SelectItem value="48">Últimos 2 dias</SelectItem>
                      <SelectItem value="72">Últimos 3 dias</SelectItem>
                      <SelectItem value="168">Últimos 7 dias</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    Pagamentos mais antigos continuam no alerta secundário.
                  </p>
                </div>

                <div className="flex items-center justify-between gap-3 pt-1 border-t border-border">
                  <div className="space-y-0.5">
                    <Label htmlFor="reminder-group" className="text-sm">Agrupar por paciente</Label>
                    <p className="text-xs text-muted-foreground">
                      Junta sessões do mesmo paciente em uma linha.
                    </p>
                  </div>
                  <Switch
                    id="reminder-group"
                    checked={groupByPatient}
                    disabled={!prefsLoaded || !reminderEnabled || savingPrefs}
                    onCheckedChange={(v) => {
                      setGroupByPatient(v);
                      setExpandedPatients(new Set());
                      savePrefs({ group: v });
                    }}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="reminder-group-sort" className="text-sm">
                    Ordenar pacientes por
                  </Label>
                  <Select
                    value={groupSort}
                    disabled={!prefsLoaded || !reminderEnabled || !groupByPatient || savingPrefs}
                    onValueChange={(v) => {
                      const next = v as typeof groupSort;
                      setGroupSort(next);
                      savePrefs({ sort: next });
                    }}
                  >
                    <SelectTrigger id="reminder-group-sort">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="recent">Mais recente primeiro</SelectItem>
                      <SelectItem value="oldest">Mais antigo primeiro</SelectItem>
                      <SelectItem value="value">Maior valor total</SelectItem>
                      <SelectItem value="count">Mais sessões pendentes</SelectItem>
                      <SelectItem value="name">Nome (A–Z)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="pt-3 border-t border-border space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <Label htmlFor="billing-reminder" className="text-sm">Lembrete de cobrança</Label>
                      <p className="text-xs text-muted-foreground">
                        Avisa quando um Plano de Atendimento concluído está perto do vencimento.
                      </p>
                    </div>
                    <Switch
                      id="billing-reminder"
                      checked={billingReminderEnabled}
                      disabled={!prefsLoaded || savingPrefs}
                      onCheckedChange={(v) => {
                        setBillingReminderEnabled(v);
                        savePrefs({ billingEnabled: v });
                      }}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="billing-reminder-days" className="text-sm">Avisar com antecedência de</Label>
                    <Select
                      value={String(billingReminderDays)}
                      disabled={!prefsLoaded || !billingReminderEnabled || savingPrefs}
                      onValueChange={(v) => {
                        const n = Number(v);
                        setBillingReminderDays(n);
                        billingNotifiedRef.current.clear();
                        savePrefs({ billingDays: n });
                      }}
                    >
                      <SelectTrigger id="billing-reminder-days">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1">1 dia antes</SelectItem>
                        <SelectItem value="2">2 dias antes</SelectItem>
                        <SelectItem value="3">3 dias antes</SelectItem>
                        <SelectItem value="5">5 dias antes</SelectItem>
                        <SelectItem value="7">7 dias antes</SelectItem>
                        <SelectItem value="10">10 dias antes</SelectItem>
                        <SelectItem value="15">15 dias antes</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">
                      Cobranças vencidas continuam sendo avisadas todos os dias.
                    </p>
                  </div>
                </div>
              </div>

            </PopoverContent>
          </Popover>

          <div className="grid w-full grid-cols-2 gap-2 pt-1 md:hidden" aria-label="Filtros rápidos de pagamento">
            <Button
              type="button"
              variant="outline"
              aria-pressed={paymentView === "paid"}
              onClick={() => setPaymentView(paymentView === "paid" ? "all" : "paid")}
              className={`h-10 gap-2 rounded-full ${
                paymentView === "paid"
                  ? "border-moss/40 bg-moss/10 text-moss hover:bg-moss/15 hover:text-moss"
                  : "text-muted-foreground"
              }`}
            >
              <CheckCircle2 className="h-4 w-4" />
              Pagos
            </Button>
            <Button
              type="button"
              variant="outline"
              aria-pressed={paymentView === "pending"}
              onClick={() => setPaymentView(paymentView === "pending" ? "all" : "pending")}
              className={`h-10 gap-2 rounded-full ${
                paymentView === "pending"
                  ? "border-accent/40 bg-accent/10 text-accent hover:bg-accent/15 hover:text-accent"
                  : "text-muted-foreground"
              }`}
            >
              <Clock className="h-4 w-4" />
              Pendentes
            </Button>
          </div>
        </div>
      </header>



      <section aria-label="Faixas de honorários" className="rounded-2xl border border-border/70 bg-card p-4 sm:p-5 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold">Valores por paciente</h2>
            <p className="text-sm text-muted-foreground">Honorários cadastrados por sessão de toda a carteira ativa, independentemente do mês e dos filtros.</p>
          </div>
          <Button variant="outline" className="min-h-11 w-full rounded-xl sm:w-auto sm:shrink-0" onClick={() => setFeeBandOpen("all")}>Ver todos os valores</Button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {([
            ["low", "Até R$ 100,00"],
            ["mid", "R$ 100,01 a R$ 180,00"],
            ["high", "Acima de R$ 180,00"],
          ] as const).map(([key, label]) => (
            <button key={key} type="button" onClick={() => setFeeBandOpen(key)} className="group rounded-xl border border-primary/15 bg-primary/5 p-4 text-left transition-colors hover:border-primary/40 hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <span className="block text-sm font-medium">{label}</span>
              <span className="mt-1 block text-lg font-semibold text-primary">{feeBands[key].length} pacientes</span>
              <span className="block text-xs text-muted-foreground">Ver nomes e valores</span>
            </button>
          ))}
        </div>
        {feeBands.invalid > 0 && <p className="text-sm text-muted-foreground">{feeBands.invalid} paciente(s) ativo(s) sem valor válido cadastrado não entram nas faixas.</p>}
      </section>

      {/* Drawer lateral com pacientes por faixa de honorários */}
      <Sheet open={feeBandOpen !== null} onOpenChange={(o) => !o && setFeeBandOpen(null)}>
        <SheetContent side="right" className="w-full sm:max-w-md">
          <SheetHeader>
            <SheetTitle>
              {feeBandOpen === "all" && "Honorários — Todos os valores"}
              {feeBandOpen === "low" && "Honorários — Até R$ 100,00"}
              {feeBandOpen === "mid" && "Honorários — R$ 100,01 a R$ 180,00"}
              {feeBandOpen === "high" && "Honorários — Acima de R$ 180,00"}
            </SheetTitle>
            <SheetDescription>
              {feeBandOpen ? `${feePatients.length} paciente(s) ativo(s) · valor cadastrado por sessão` : ""}
            </SheetDescription>
          </SheetHeader>
          <div className="mt-4 max-h-[calc(100vh-8rem)] overflow-y-auto pr-1">
            <ul className="divide-y divide-border">
              {feePatients.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => { setFeeBandOpen(null); navigate(`/app/pacientes?patient=${p.id}`); }}
                    className="flex w-full items-center justify-between gap-3 py-2.5 text-left hover:bg-muted/60 rounded-md px-2 -mx-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="text-sm font-medium truncate">{p.name}</span>
                    <span className="text-sm tabular-nums text-muted-foreground shrink-0">
                      {p.price.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {feePatients.length === 0 && <p className="py-6 text-sm text-muted-foreground">Nenhum paciente com valor cadastrado nesta faixa.</p>}
          </div>
        </SheetContent>
      </Sheet>







      {recentMissing.length > 0 && (
        <Alert
          ref={recentAlertRef}
          variant="destructive"
          className="border-destructive bg-destructive/10 shadow-soft"
        >
          <BellRing className="h-4 w-4 animate-pulse" />
          <AlertTitle>Lembrete: pagamentos recentes sem referência</AlertTitle>
          <AlertDescription className="space-y-2">
            <p>
              {recentMissing.length === 1
                ? `1 sessão foi marcada como paga via PIX/cartão nas últimas ${reminderWindow}h sem referência. Adicione o comprovante enquanto a transação ainda está fresca:`
                : `${recentMissing.length} sessões foram marcadas como pagas via PIX/cartão nas últimas ${reminderWindow}h sem referência. Adicione os comprovantes enquanto as transações ainda estão frescas:`}
            </p>
            {groupByPatient ? (
              <ul className="text-sm space-y-1 mt-2">
                {recentGrouped.slice(0, 5).map((g, idx) => {
                  const expanded = expandedPatients.has(g.key);
                  const first = g.rows[0];
                  const totalValue = g.rows.reduce((s, r) => s + Number(r.price ?? 0), 0);
                  const isPriority = idx === 0 && recentGrouped.length > 1;
                  const priorityReason =
                    groupSort === "value"
                      ? "Maior valor"
                      : groupSort === "count"
                      ? "Mais sessões"
                      : groupSort === "oldest"
                      ? "Mais antigo"
                      : groupSort === "name"
                      ? "Próximo na lista"
                      : "Mais recente";
                  return (
                    <li
                      key={g.key}
                      className={
                        isPriority
                          ? "rounded-md border-2 border-destructive bg-destructive/15 ring-2 ring-destructive/30 shadow-sm animate-fade-up"
                          : "rounded-md border border-destructive/30 bg-background/40"
                      }
                    >
                      <div className="flex items-center justify-between gap-3 p-2">
                        <button
                          type="button"
                          onClick={() => g.rows.length > 1 && togglePatientExpanded(g.key)}
                          className={`flex items-center gap-2 min-w-0 text-left ${g.rows.length > 1 ? "cursor-pointer" : "cursor-default"}`}
                          aria-expanded={expanded}
                        >
                          {isPriority ? (
                            <Sparkles className="h-3.5 w-3.5 shrink-0 text-destructive animate-pulse" />
                          ) : (
                            <Users className="h-3.5 w-3.5 shrink-0 opacity-70" />
                          )}
                          <span className="truncate">
                            <span className={isPriority ? "font-semibold" : "font-medium"}>{g.name}</span>
                            {isPriority && (
                              <span className="ml-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold uppercase tracking-wide">
                                Prioridade
                              </span>
                            )}
                            <span className="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded-full bg-destructive/15 text-[10px] font-semibold">
                              {g.rows.length}
                            </span>
                            <span className="ml-2 text-xs opacity-80">
                              {formatBRL(totalValue)} · há {formatDistanceToNow(new Date(first.paid_at ?? first.scheduled_at), { locale: ptBR })}
                            </span>
                            {isPriority && (
                              <span className="block text-[11px] text-destructive/90 mt-0.5">
                                {priorityReason} · comece por aqui
                              </span>
                            )}
                          </span>
                          {g.rows.length > 1 && (
                            <ChevronDown
                              className={`h-3.5 w-3.5 shrink-0 transition-transform ${expanded ? "rotate-180" : ""}`}
                            />
                          )}
                        </button>
                        {g.rows.length === 1 ? (
                          <Button
                            variant={isPriority ? "hero" : "outline"}
                            size="sm"
                            className="shrink-0"
                            onClick={() => setEditing(first)}
                          >
                            Adicionar referência
                          </Button>
                        ) : (
                          <Button
                            variant={isPriority ? "hero" : "outline"}
                            size="sm"
                            className="shrink-0"
                            onClick={() => setEditing(first)}
                            title="Corrigir a primeira sessão deste paciente"
                          >
                            Corrigir 1ª
                          </Button>
                        )}
                      </div>
                      {expanded && g.rows.length > 1 && (
                        <ul className="border-t border-destructive/20 divide-y divide-destructive/10">
                          {g.rows.map((r) => {
                            const when = r.paid_at ?? r.scheduled_at;
                            return (
                              <li key={r.id} className="flex items-center justify-between gap-3 px-3 py-1.5 text-xs">
                                <span className="truncate">
                                  {r.payment_method === "pix" ? "PIX" : "Cartão"}
                                  {" · "}
                                  {formatBRL(Number(r.price ?? 0))}
                                  {" · há "}
                                  {formatDistanceToNow(new Date(when), { locale: ptBR })}
                                </span>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="shrink-0 h-7"
                                  onClick={() => setEditing(r)}
                                >
                                  Corrigir
                                </Button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </li>
                  );
                })}
                {recentGrouped.length > 5 && (
                  <li className="text-xs opacity-80">+ {recentGrouped.length - 5} paciente(s)…</li>
                )}
              </ul>
            ) : (
              <ul className="text-sm space-y-1 mt-2">
                {recentMissing.slice(0, 5).map((r) => {
                  const when = r.paid_at ?? r.scheduled_at;
                  return (
                    <li key={r.id} className="flex items-center justify-between gap-3">
                      <span className="truncate">
                        <span className="font-medium">{r.patient?.full_name ?? "—"}</span>
                        {" · "}
                        {r.payment_method === "pix" ? "PIX" : "Cartão"}
                        {" · há "}
                        {formatDistanceToNow(new Date(when), { locale: ptBR })}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        className="shrink-0"
                        onClick={() => setEditing(r)}
                      >
                        Adicionar referência
                      </Button>
                    </li>
                  );
                })}
                {recentMissing.length > 5 && (
                  <li className="text-xs opacity-80">+ {recentMissing.length - 5} outras…</li>
                )}
              </ul>
            )}
          </AlertDescription>
        </Alert>
      )}

      {olderMissing.length > 0 && (
        <Alert variant="destructive" className="border-destructive/40 bg-destructive/5">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>
            {olderMissing.length === 1
              ? "1 sessão paga sem referência"
              : `${olderMissing.length} sessões pagas sem referência`}
          </AlertTitle>
          <AlertDescription className="space-y-2">
            <p>
              Pagamentos via PIX ou cartão precisam ter a referência preenchida (ex.: comprovante, NSU). Edite cada sessão para regularizar:
            </p>
            <ul className="text-sm space-y-1 mt-2">
              {olderMissing.slice(0, 5).map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3">
                  <span className="truncate">
                    <span className="font-medium">{r.patient?.full_name ?? "—"}</span>
                    {" · "}
                    {format(new Date(r.scheduled_at), "dd/MM 'às' HH:mm", { locale: ptBR })}
                    {" · "}
                    {r.payment_method === "pix" ? "PIX" : "Cartão"}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    className="shrink-0"
                    onClick={() => setEditing(r)}
                  >
                    Corrigir
                  </Button>
                </li>
              ))}
              {olderMissing.length > 5 && (
                <li className="text-xs opacity-80">+ {olderMissing.length - 5} outras…</li>
              )}
            </ul>
          </AlertDescription>
        </Alert>
      )}


      {/* Histórico de lembretes de cobrança */}
      <Sheet open={!!reminderHistoryPlan} onOpenChange={(v) => !v && setReminderHistoryPlan(null)}>
        <SheetContent side="right" className="w-full sm:max-w-lg overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="font-display">Histórico de cobrança</SheetTitle>
            <SheetDescription>{reminderHistoryPlan?.name}</SheetDescription>
          </SheetHeader>
          <ul className="mt-5 space-y-3">
            {(() => {
              const logs = reminderHistoryPlan ? reminderLogsByPlan.get(reminderHistoryPlan.key) ?? [] : [];
              const sends = logs.filter((l) => l.channel !== "auto");
              return logs.map((l) => {
                const isSend = l.channel !== "auto";
                // ordinal do envio (1º = mais antigo)
                const idx = isSend ? sends.length - sends.indexOf(l) : 0;
                const channelLabel =
                  l.channel === "whatsapp" ? "WhatsApp"
                    : l.channel === "clipboard" ? "Mensagem copiada"
                      : l.channel === "manual" ? "Registro manual"
                        : "Lembrete automático";
                return (
                  <li key={l.id} className="rounded-2xl border border-border bg-background/60 p-3 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-medium">
                        {new Date(l.notified_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}
                      </span>
                      <BillingBadge status={(l.status as BillingStatus) ?? "na"} />
                    </div>
                    <p className="text-xs font-medium text-foreground/80">
                      {channelLabel}
                      {isSend ? ` · ${l.is_resend || idx > 1 ? `${idx}º envio (reenvio)` : "Primeiro envio"}` : ""}
                    </p>
                    {l.plan_label && (
                      <p className="text-xs text-muted-foreground">{l.plan_label}</p>
                    )}
                    {l.sessions_label && (
                      <p className="text-xs text-muted-foreground">Sessões: {l.sessions_label}</p>
                    )}
                    <p className="text-xs text-muted-foreground">
                      {l.pending_value != null ? `${formatBRL(Number(l.pending_value))}` : "Valor não informado"}
                      {l.due_date ? ` · Vencimento: ${formatDue(l.due_date)}` : ""}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {l.days_ahead === null
                        ? "Sem data de vencimento no momento do aviso"
                        : l.days_ahead >= 0
                          ? `Antecedência: ${l.days_ahead} ${l.days_ahead === 1 ? "dia" : "dias"}`
                          : `Enviado com ${Math.abs(l.days_ahead)} ${Math.abs(l.days_ahead) === 1 ? "dia" : "dias"} de atraso`}
                    </p>
                  </li>
                );
              });
            })()}
            {reminderHistoryPlan && (reminderLogsByPlan.get(reminderHistoryPlan.key) ?? []).length === 0 && (
              <li className="text-sm text-muted-foreground">Nenhuma cobrança registrada para este item ainda.</li>
            )}
          </ul>

        </SheetContent>
      </Sheet>

      {/* Histórico geral de cobranças enviadas */}
      <Sheet open={historyOpen} onOpenChange={setHistoryOpen}>
        <SheetContent side="right" className="w-full sm:max-w-lg overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="font-display">Histórico de cobranças</SheetTitle>
            <SheetDescription>
              Quando cada cobrança foi enviada, para qual plano ou sessão e se foi um reenvio.
            </SheetDescription>
          </SheetHeader>
          {(() => {
            const sends = reminderLogs.filter((l) => l.channel !== "auto");
            const countByKey = new Map<string, number>();
            // ordem cronológica para numerar os envios
            const ordinal = new Map<string, number>();
            for (const l of sends.slice().reverse()) {
              const n = (countByKey.get(l.plan_key) ?? 0) + 1;
              countByKey.set(l.plan_key, n);
              ordinal.set(l.id, n);
            }
            if (sends.length === 0) {
              return (
                <p className="mt-6 text-sm text-muted-foreground">
                  Nenhuma cobrança enviada ainda. Assim que você enviar a primeira, ela aparece aqui.
                </p>
              );
            }
            return (
              <ul className="mt-5 space-y-3">
                {sends.map((l) => {
                  const n = ordinal.get(l.id) ?? 1;
                  const resend = !!l.is_resend || n > 1;
                  return (
                    <li key={l.id} className="rounded-2xl border border-border bg-background/60 p-3 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-medium">
                          {new Date(l.notified_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                            resend
                              ? "border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-500/25 dark:bg-orange-500/10 dark:text-orange-400"
                              : "border-moss/25 bg-moss/10 text-moss"
                          }`}
                        >
                          {resend ? `${n}º envio · reenviada` : "1º envio"}
                        </span>
                      </div>
                      <p className="text-sm font-medium text-foreground">{l.plan_label ?? "Cobrança"}</p>
                      {l.sessions_label && (
                        <p className="text-xs text-muted-foreground">Sessões: {l.sessions_label}</p>
                      )}
                      <p className="text-xs text-muted-foreground">
                        {l.pending_value != null ? formatBRL(Number(l.pending_value)) : "Valor não informado"}
                        {l.due_date ? ` · Vencimento: ${formatDue(l.due_date)}` : ""}
                        {l.channel === "clipboard" ? " · Mensagem copiada" : l.channel === "manual" ? " · Registro manual" : " · WhatsApp"}
                      </p>
                    </li>
                  );
                })}
              </ul>
            );
          })()}
        </SheetContent>
      </Sheet>




      {/* Financeiro · Sessões do Mês — visualização principal (1 card por paciente) */}
      <section ref={sessionsSectionRef} className="rounded-3xl bg-card border border-border shadow-card p-4 lg:p-6">
        {(() => {
          type PGroup = {
            key: string;
            name: string;
            patientId: string | null;
            sessions: Row[];
            isPlan: boolean;
            clinicalSeries: Row[];
            planSize: string;
            planSessions: number;
            unitPrice: number;
            total: number;
            realizadas: number;
            futuras: number;
            faltas: number;
            gerado: number;
            pago: number;
            emAberto: number;
            previsto: number;
            planValue: number;
            paidCount: number;
            pendingCount: number;
            receitaToIssue: number;
            receitaIssued: number;
            receitaNone: number;
            lastAt: string;
          };

          // Índice das sessões completas de cada plano (qualquer data), por ID do plano.
          const planRowsById = new Map<string, Row[]>();
          for (const r of planRowsAll) {
            const pid = planGroupIdOf(r.notes);
            if (!pid) continue;
            const arr = planRowsById.get(pid) ?? [];
            arr.push(r);
            planRowsById.set(pid, arr);
          }

          const map = new Map<string, PGroup>();
          const seriesBySession = indexSessionSeries(planRowsAll, chargeBase);
          for (const r of chargeBase) {
            const patientId = r.patient?.id ?? null;
            // Separa por modalidade: sessões avulsas e cada plano viram cards distintos
            // (ex.: paciente avulsa que também tem dois planos de atendimento).
            // A chave do plano usa o identificador único das notas — nunca o número de
            // sessões — para não misturar planos diferentes de mesmo tamanho.
            const clinicalSeries = seriesBySession.get(r.id) ?? [];
            const planId = clinicalSeries.length ? (planGroupIdOf(r.notes) ?? `series-${clinicalSeries[0].id}`) : null;
            const key = patientId
              ? `${patientId}::${planId !== null ? `plan-${planId}` : "avulsa"}`
              : `s::${r.id}`;
            let g = map.get(key);
            if (!g) {
              g = {
                key,
                name: r.patient?.full_name ?? "—",
                patientId,
                sessions: [],
                isPlan: false,
                clinicalSeries,
                planSize: planId?.startsWith("size-") ? planId.slice(5) : "",
                planSessions: 0,
                unitPrice: 0,
                total: 0,
                realizadas: 0,
                futuras: 0,
                faltas: 0,
                gerado: 0,
                pago: 0,
                emAberto: 0,
                previsto: 0,
                planValue: 0,
                paidCount: 0,
                pendingCount: 0,
                receitaToIssue: 0,
                receitaIssued: 0,
                receitaNone: 0,
                lastAt: r.scheduled_at,
              };
              map.set(key, g);
            }
            const price = Number(r.price ?? 0);
            g.sessions.push(r);
            g.total++;
            if (r.scheduled_at > g.lastAt) g.lastAt = r.scheduled_at;
            if (isPlanNotes(r.notes)) {
              g.isPlan = true;
              g.planSessions++;
              g.planValue += price;
            } else if (price > 0 && !g.unitPrice) {
              g.unitPrice = price;
            }
            if (r.status === "completed") { g.realizadas++; g.gerado += price; }
            else if (r.status === "no_show") g.faltas++;
            else g.futuras++;
            if (r.payment_status === "paid") { g.paidCount++; g.pago += price; }
            else if (isPendingCharge(r as any)) { g.pendingCount++; g.emAberto += price; }
            if (isForecastCharge(r as any)) g.previsto += price;
            if (r.receita_saude_status === "to_issue") g.receitaToIssue++;
            else if (r.receita_saude_status === "issued") g.receitaIssued++;
            else g.receitaNone++;
          }

          // Expande cards de plano com TODAS as sessões do plano (mesmo fora do mês),
          // para exibir valor total, progresso (x/N realizadas) e baixa corretos.
          for (const g of map.values()) {
            if (!g.isPlan || !g.patientId) continue;
            const planId = planGroupIdOf(g.sessions.find((s) => isPlanNotes(s.notes))?.notes);
            if (!planId) continue;
            const full = planRowsById.get(planId);
            if (!full || full.length === 0) continue;
            const byId = new Map<string, Row>();
            for (const s of full) byId.set(s.id, s);
            for (const s of g.sessions) byId.set(s.id, s); // garante dados frescos do mês
            const all = Array.from(byId.values()).sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));
            g.sessions = all;
            g.total = all.length;
            g.planSessions = all.length;
            g.realizadas = all.filter((s) => s.status === "completed").length;
            g.faltas = all.filter((s) => s.status === "no_show").length;
            g.futuras = all.filter((s) => s.status !== "completed" && s.status !== "no_show").length;
            g.planValue = all.reduce((s, x) => s + Number(x.price ?? 0), 0);
            g.pago = all.filter((s) => s.payment_status === "paid").reduce((s, x) => s + Number(x.price ?? 0), 0);
            g.paidCount = all.filter((s) => s.payment_status === "paid").length;
            g.emAberto = all.filter((s) => isPendingCharge(s as any)).reduce((s, x) => s + Number(x.price ?? 0), 0);
            g.pendingCount = all.filter((s) => isPendingCharge(s as any)).length;
            g.previsto = all.filter((s) => isForecastCharge(s as any)).reduce((s, x) => s + Number(x.price ?? 0), 0);
            g.receitaToIssue = all.filter((s) => s.receita_saude_status === "to_issue").length;
            g.receitaIssued = all.filter((s) => s.receita_saude_status === "issued").length;
            g.receitaNone = all.length - g.receitaToIssue - g.receitaIssued;
            g.lastAt = all[all.length - 1]?.scheduled_at ?? g.lastAt;
          }

          const allGroups = Array.from(map.values()).map((g) => ({
            ...g,
            billing: billingStatusOf(g.sessions, billingReminderDays, g.isPlan ? "plan" : "per_session"),
          }));

          const totalPagoCards = allGroups.reduce((s, g) => s + g.pago, 0);
          const totalPendenteCards = allGroups.reduce((s, g) => s + g.emAberto, 0);
          const totalPrevistoCards = allGroups.reduce((s, g) => s + g.previsto, 0);

          // Busca por nome: vale só para a lista de cobranças e ignora acentos e maiúsculas.
          const stripAccents = (value: string) =>
            value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
          const nameQuery = stripAccents(billingSearch.trim());
          const searchedGroups = nameQuery
            ? allGroups.filter((g) => stripAccents(g.name).includes(nameQuery))
            : allGroups;

          const paymentCounts = {
            all: searchedGroups.length,
            paid: searchedGroups.filter((g) => g.pendingCount === 0 && g.paidCount > 0).length,
            pending: searchedGroups.filter((g) => g.pendingCount > 0).length,
          };

          // Base comum: busca + pagamento + Receita Saúde. As contagens das abas
          // usam essa mesma base, então "Todos" sempre bate com a lista exibida.
          const baseGroups = searchedGroups.filter((g) => {
            if (paymentView === "paid" && (g.pendingCount > 0 || g.paidCount === 0)) return false;
            if (paymentView === "pending" && g.pendingCount === 0) return false;
            if (receitaSaudeFilter === "to_issue") return g.receitaToIssue > 0;
            if (receitaSaudeFilter === "issued") return g.receitaIssued > 0 && g.receitaToIssue === 0;
            return true;
          });

          const counts = {
            all: baseGroups.length,
            enviada: baseGroups.filter((g) => g.billing.status === "enviada").length,
            perto: baseGroups.filter((g) => g.billing.status === "perto").length,
            vencida: baseGroups.filter((g) => g.billing.status === "vencida").length,
            a_enviar: baseGroups.filter((g) => g.billing.status === "a_enviar").length,
          };

          const groups = baseGroups
            .filter((g) => billingFilter === "all" || g.billing.status === billingFilter)
            .sort((a, b) =>
              cardSort === "patient"
                ? a.name.localeCompare(b.name, "pt-BR")
                : b.lastAt.localeCompare(a.lastAt) || a.name.localeCompare(b.name, "pt-BR")
            );

          const payLabel = (g: (typeof allGroups)[number]) =>
            g.pendingCount === 0 ? (g.paidCount === 0 ? "—" : "Pago") : g.paidCount === 0 ? "Pendente" : "Parcial";


          const tabs = [
            { key: "all" as const, label: "Todos", count: counts.all },
            { key: "enviada" as const, label: "Cobrança enviada", count: counts.enviada },
            { key: "perto" as const, label: "Perto do vencimento", count: counts.perto },
            { key: "vencida" as const, label: "Vencidas", count: counts.vencida },
            { key: "a_enviar" as const, label: "A enviar", count: counts.a_enviar },
          ];


          return (
            <>
              {/* Topo */}
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                <h2 className="w-full font-display text-xl font-semibold tracking-tight md:w-auto md:text-2xl">
                  Pacientes ativos no mês
                </h2>
                <div className="grid w-full grid-cols-2 gap-2 rounded-xl bg-secondary/30 p-2 lg:ml-auto lg:flex lg:w-auto lg:items-center">
                  <div className="col-span-2 grid grid-cols-[40px_minmax(0,1fr)_40px] items-center rounded-lg bg-card lg:flex">
                    <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => setMonthCursor(subMonths(monthCursor, 1))} aria-label="Mês anterior">
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <span className="min-w-0 text-center text-sm font-medium capitalize text-primary lg:min-w-[130px]">
                      {format(monthCursor, "MMMM 'de' yyyy", { locale: ptBR })}
                    </span>
                    <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => setMonthCursor(addMonths(monthCursor, 1))} aria-label="Próximo mês">
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-11 min-w-0 gap-2 rounded-lg px-3 text-sm lg:text-xs"
                    onClick={exportCSV}
                    aria-label="Exportar registros do mês em CSV"
                  >
                    <Download className="h-3.5 w-3.5" />
                    CSV
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-11 min-w-0 gap-2 rounded-lg px-3 text-sm lg:text-xs"
                    onClick={exportPDF}
                    aria-label="Exportar registros do mês em PDF"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    PDF
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-11 min-w-0 gap-2 rounded-lg px-3 text-sm lg:text-xs"
                    onClick={() => setAuditOpen(true)}
                    aria-label="Abrir auditoria de pagamentos e cobranças"
                  >
                    <FileSearch className="h-3.5 w-3.5" />
                    Auditoria
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-11 min-w-0 gap-2 rounded-lg px-3 text-sm lg:text-xs"
                    onClick={() => setHistoryOpen(true)}
                    aria-label="Abrir histórico de cobranças enviadas"
                  >
                    <HistoryIcon className="h-3.5 w-3.5" />
                    Histórico
                  </Button>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-2.5 text-sm sm:grid-cols-3 xl:grid-cols-6 [&>button]:min-w-0 [&>button]:rounded-xl [&>button]:border [&>button]:border-border/70 [&>button]:bg-background/60 [&>button]:p-3 [&>button]:text-left [&>button]:no-underline [&>button]:transition-colors [&>button:hover]:border-primary/40 [&>button:hover]:bg-primary/5 [&>button:focus-visible]:ring-2 [&>button:focus-visible]:ring-ring [&>button>strong]:mt-2 [&>button>strong]:block [&>button>strong]:text-base [&>button>strong]:font-semibold sm:[&>button>strong]:text-lg">
                <button type="button" className="text-muted-foreground underline decoration-dotted underline-offset-4 hover:text-foreground" title="Ver quem pagou" onClick={() => setItemList({ title: "Pago", rows: allGroups.flatMap((g) => g.sessions).filter((r) => r.payment_status === "paid") })}>
                  Pago <strong className="text-moss tabular-nums">{formatBRL(totalPagoCards)}</strong>
                </button>
                <button type="button" className="text-muted-foreground underline decoration-dotted underline-offset-4 hover:text-foreground" title="Ver pendências" onClick={() => setItemList({ title: "Em aberto", rows: allGroups.flatMap((g) => g.sessions).filter((r) => r.payment_status !== "paid" && isPendingCharge(r as any)) })}>
                  Em aberto <strong className="text-destructive tabular-nums">{formatBRL(totalPendenteCards)}</strong>
                </button>
                <button type="button" className="text-muted-foreground underline decoration-dotted underline-offset-4 hover:text-foreground" title="Sessões previstas no mês (não canceladas)" onClick={() => setItemList({ title: "Previsto", rows: fortnightAllValid })}>
                  Previsto <strong className="text-foreground tabular-nums">{formatBRL(totalPrevisto)}</strong>
                </button>
                <button type="button" className="text-muted-foreground underline decoration-dotted underline-offset-4 hover:text-foreground" title="Sessões realizadas no período" onClick={() => setItemList({ title: "Realizado", rows: fortnightBillable })}>
                  Realizado <strong className="text-foreground tabular-nums">{formatBRL(totalReceitaRealizada)}</strong>
                </button>
                <button type="button" className="text-muted-foreground underline decoration-dotted underline-offset-4 hover:text-foreground" title="Pagamentos pela data do pagamento" onClick={() => setItemList({ title: "Recebido", rows: paidInPeriod })}>
                  Recebido <strong className="text-moss font-semibold tabular-nums">{formatBRL(totalRecebido)}</strong>
                </button>
                <Dialog open={!!itemList} onOpenChange={(o) => !o && setItemList(null)}>
                  <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
                    <DialogHeader>
                      <DialogTitle>{itemList?.title} · {formatBRL((itemList?.rows ?? []).reduce((s, r) => s + Number(r.price ?? 0), 0))}</DialogTitle>
                      <p className="text-xs text-muted-foreground">
                        {itemListGroups.length} {itemListGroups.length === 1 ? "paciente" : "pacientes"}
                      </p>
                    </DialogHeader>
                    <div className="space-y-3">
                      {itemListGroups.map((g) => (
                        <div key={g.key} className="overflow-hidden rounded-xl border">
                          <div className="flex items-center justify-between gap-3 bg-muted/50 px-3 py-2">
                            <div className="min-w-0">
                              <div className="truncate font-medium">{g.name}</div>
                              <div className="text-xs text-muted-foreground">
                                {g.rows.length} {g.rows.length === 1 ? "sessão" : "sessões"}
                              </div>
                            </div>
                            <strong className="shrink-0 tabular-nums">{formatBRL(g.total)}</strong>
                          </div>
                          <div className="divide-y">
                            {g.rows.map((r) => (
                              <div key={r.id} className="flex items-center justify-between gap-3 p-3 text-sm">
                                <div className="min-w-0 text-xs text-muted-foreground">
                                  Sessão {new Date(r.scheduled_at).toLocaleDateString("pt-BR")}
                                  {r.payment_status === "paid" && r.paid_at ? ` · Pago em ${new Date(r.paid_at).toLocaleDateString("pt-BR")}` : r.payment_status === "paid" ? " · Pago" : " · Pendente"}
                                  {r.payment_method ? ` · ${r.payment_method === "pix" ? "PIX" : r.payment_method === "card" ? "Cartão" : "Dinheiro"}` : ""}
                                </div>
                                <strong className="shrink-0 tabular-nums">{formatBRL(Number(r.price ?? 0))}</strong>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                      {(itemList?.rows.length ?? 0) === 0 && (
                        <p className="p-4 text-center text-sm text-muted-foreground">Nenhum registro neste mês.</p>
                      )}
                    </div>
                  </DialogContent>
                </Dialog>
                <span className="hidden sm:block sm:col-span-3 xl:col-span-6 text-xs text-muted-foreground" title="Valor das sessões futuras já agendadas (somente sessão avulsa)">
                  Previsto avulso futuro <strong className="text-foreground tabular-nums">{formatBRL(totalPrevistoCards)}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setTotalBreakdownOpen(true)}
                  className="text-muted-foreground underline decoration-dotted underline-offset-4 hover:text-foreground"
                  title="Ver o que compõe o total (Pago + Em aberto)"
                >
                  Previsto total do mês <strong className="text-primary tabular-nums">{formatBRL(totalPendenteCards + totalPagoCards)}</strong>
                </button>
                <Dialog open={totalBreakdownOpen} onOpenChange={setTotalBreakdownOpen}>
                  <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
                    <DialogHeader>
                      <DialogTitle>Previsto total do mês</DialogTitle>
                    </DialogHeader>
                    <div className="grid grid-cols-3 gap-2 text-center text-sm">
                      <div className="rounded-xl bg-muted/50 p-2"><div className="text-xs text-muted-foreground">Pago</div><strong className="text-moss tabular-nums">{formatBRL(totalPagoCards)}</strong></div>
                      <div className="rounded-xl bg-muted/50 p-2"><div className="text-xs text-muted-foreground">Em aberto</div><strong className="text-destructive tabular-nums">{formatBRL(totalPendenteCards)}</strong></div>
                      <div className="rounded-xl bg-muted/50 p-2"><div className="text-xs text-muted-foreground">Total</div><strong className="text-primary tabular-nums">{formatBRL(totalPagoCards + totalPendenteCards)}</strong></div>
                    </div>
                    <div className="divide-y rounded-xl border">
                      {allGroups.filter((g) => g.pago > 0 || g.emAberto > 0).sort((a, b) => (b.pago + b.emAberto) - (a.pago + a.emAberto)).map((g) => (
                        <div key={g.key} className="flex items-center justify-between gap-3 p-3 text-sm">
                          <div className="min-w-0">
                            <div className="truncate font-medium">{g.name}</div>
                            <div className="text-xs text-muted-foreground">{g.isPlan ? "Plano" : "Avulsa"}</div>
                          </div>
                          <div className="shrink-0 text-right text-xs tabular-nums">
                            <div className="text-moss">Pago {formatBRL(g.pago)}</div>
                            <div className="text-destructive">Em aberto {formatBRL(g.emAberto)}</div>
                            <div className="font-semibold text-foreground">{formatBRL(g.pago + g.emAberto)}</div>
                          </div>
                        </div>
                      ))}
                      {allGroups.every((g) => g.pago <= 0 && g.emAberto <= 0) && (
                        <p className="p-4 text-center text-sm text-muted-foreground">Nenhum valor pago ou em aberto neste mês ainda.</p>
                      )}
                    </div>
                  </DialogContent>
                </Dialog>
              </div>

              {/* Recebido x A receber por quinzena */}
              <div className="mt-5 rounded-2xl border border-border bg-card p-4 md:p-5">
                <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1">
                  <div>
                    <h3 className="font-display text-base md:text-lg font-semibold tracking-tight">Recebimentos do mês</h3>
                    <p className="text-xs text-muted-foreground">Recebido e a receber em cada quinzena</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm">
                    <p className="text-muted-foreground">
                      Recebido no mês: <strong className="text-moss font-semibold tabular-nums">{formatBRL(quinzenaChartData.totalRecebido)}</strong>
                    </p>
                    <p className="text-muted-foreground">
                      A receber no mês: <strong className="font-semibold tabular-nums" style={{ color: "hsl(var(--accent))" }}>{formatBRL(quinzenaChartData.totalAReceber)}</strong>
                    </p>
                  </div>
                </div>
                 {/* Legenda manual — mais legível no mobile que o Legend do gráfico */}
                 <div className="mt-3 flex items-center justify-center gap-5 text-xs text-muted-foreground">
                   <span className="inline-flex items-center gap-1.5">
                     <span className="h-2.5 w-2.5 rounded-full bg-moss" /> Recebido
                   </span>
                   <span className="inline-flex items-center gap-1.5">
                     <span className="h-2.5 w-2.5 rounded-full" style={{ background: "hsl(var(--accent))" }} /> A receber
                   </span>
                 </div>
                 <div className="mx-auto mt-1 h-48 w-full max-w-2xl md:h-52">
                   <ResponsiveContainer width="100%" height="100%">
                     <BarChart data={quinzenaChartData.bars} margin={{ top: 24, right: isMobile ? 2 : 8, left: isMobile ? 2 : 8, bottom: 0 }} barCategoryGap={isMobile ? "22%" : "28%"} barGap={isMobile ? 4 : 6}>
                       <CartesianGrid vertical={false} stroke="hsl(var(--border))" strokeDasharray="3 3" />
                       <XAxis
                         dataKey="name"
                         tickLine={false}
                         axisLine={false}
                         tick={({ x, y, payload }: any) => {
                           const idx = quinzenaChartData.bars.findIndex((b) => b.name === payload.value);
                           const item = quinzenaChartData.bars[idx];
                           return (
                             <g
                               transform={`translate(${x},${y})`}
                               className="cursor-pointer"
                               onClick={() => setQuinzenaDetail(idx === 0 ? 0 : 1)}
                             >
                               <text textAnchor="middle" dy={14} className="fill-foreground text-[11px] md:text-xs font-medium underline decoration-dotted underline-offset-4 decoration-muted-foreground/60">{payload.value}</text>
                               <text textAnchor="middle" dy={27} className="fill-muted-foreground text-[10px]">{item?.periodo}</text>
                             </g>
                           );
                         }}
                         height={42}
                         interval={0}
                       />
                      <YAxis hide domain={[0, "dataMax"]} />
                      <RechartsTooltip
                        cursor={{ fill: "hsl(var(--secondary))", opacity: 0.5 }}
                        formatter={(value: any, name: any) => [formatBRL(Number(value)), name === "recebido" ? "Recebido" : "A receber"]}
                        labelFormatter={(_, payload: any) => {
                          const item = payload?.[0]?.payload;
                          return item ? `${item.name} (${item.periodo})` : "";
                        }}
                        contentStyle={{
                          borderRadius: 12,
                          border: "1px solid hsl(var(--border))",
                          background: "hsl(var(--card))",
                          fontSize: 12,
                        }}
                      />
                       <Bar dataKey="recebido" name="recebido" fill="hsl(var(--moss))" radius={[6, 6, 0, 0]} maxBarSize={isMobile ? 40 : 48} className="cursor-pointer"
                         onClick={(data: any) => { const idx = quinzenaChartData.bars.findIndex((b) => b.name === data?.name); if (idx >= 0) setQuinzenaDetail(idx as 0 | 1); }}
                         label={{ position: "top", formatter: (v: any) => (Number(v) > 0 ? formatBRLCompact(Number(v)) : ""), className: "fill-foreground text-[10px] md:text-[11px] font-semibold tabular-nums" } as any}
                       />
                       <Bar dataKey="aReceber" name="aReceber" fill="hsl(var(--accent))" radius={[6, 6, 0, 0]} maxBarSize={isMobile ? 40 : 48} className="cursor-pointer"
                         onClick={(data: any) => { const idx = quinzenaChartData.bars.findIndex((b) => b.name === data?.name); if (idx >= 0) setQuinzenaDetail(idx as 0 | 1); }}
                         label={{ position: "top", formatter: (v: any) => (Number(v) > 0 ? formatBRLCompact(Number(v)) : ""), className: "fill-foreground text-[10px] md:text-[11px] font-semibold tabular-nums" } as any}
                       />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <p className="mt-2 text-center text-[11px] text-muted-foreground">
                  Toque em uma quinzena para ver os pacientes
                </p>
              </div>

              {/* Detalhe da quinzena — pacientes recebidos x a receber */}
              <Sheet open={quinzenaDetail !== null} onOpenChange={(o) => !o && setQuinzenaDetail(null)}>
                <SheetContent side="right" className="w-full sm:max-w-md overflow-y-auto">
                  <SheetHeader>
                    <SheetTitle className="font-display">
                      Pacientes · {quinzenaDetailData?.title}
                    </SheetTitle>
                    <SheetDescription>
                      {quinzenaDetailData ? `Dias ${quinzenaDetailData.periodo} — recebido e a receber por paciente` : ""}
                    </SheetDescription>
                  </SheetHeader>
                  <div className="mt-5 space-y-3">
                    {quinzenaDetailData?.patients.length === 0 && (
                      <div className="rounded-2xl border border-dashed border-border bg-secondary/40 p-6 text-center">
                        <p className="text-sm text-muted-foreground">Nenhuma movimentação nesta quinzena.</p>
                      </div>
                    )}
                    {quinzenaDetailData?.patients.map((p) => (
                      <div key={p.name} className="rounded-2xl border border-border bg-card p-4">
                        <p className="font-display text-sm font-semibold text-foreground">{p.name}</p>
                        <div className="mt-2 space-y-1.5 text-sm">
                          {p.recebido > 0 && (
                            <div className="flex items-center justify-between gap-3">
                              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                                <span className="h-2 w-2 rounded-full bg-moss" />
                                Recebido · {p.recebidoCount} {p.recebidoCount === 1 ? "sessão" : "sessões"}
                              </span>
                              <strong className="text-moss font-semibold tabular-nums">{formatBRL(p.recebido)}</strong>
                            </div>
                          )}
                          {p.aReceber > 0 && (
                            <div className="flex items-center justify-between gap-3">
                              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                                <span className="h-2 w-2 rounded-full" style={{ background: "hsl(var(--accent))" }} />
                                A receber · {p.aReceberCount} {p.aReceberCount === 1 ? "sessão" : "sessões"}
                              </span>
                              <strong className="font-semibold tabular-nums" style={{ color: "hsl(var(--accent))" }}>{formatBRL(p.aReceber)}</strong>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                    {quinzenaDetailData && quinzenaDetailData.patients.length > 0 && (
                      <div className="rounded-2xl bg-secondary/60 p-4 text-sm">
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">Total recebido</span>
                          <strong className="text-moss font-semibold tabular-nums">
                            {formatBRL(quinzenaDetailData.patients.reduce((s, p) => s + p.recebido, 0))}
                          </strong>
                        </div>
                        <div className="mt-1 flex items-center justify-between">
                          <span className="text-muted-foreground">Total a receber</span>
                          <strong className="font-semibold tabular-nums" style={{ color: "hsl(var(--accent))" }}>
                            {formatBRL(quinzenaDetailData.patients.reduce((s, p) => s + p.aReceber, 0))}
                          </strong>
                        </div>
                      </div>
                    )}
                  </div>
                </SheetContent>
              </Sheet>

              {/* Filtros da lista: busca por nome, situação do pagamento e tipo de cobrança */}
              <div className="mt-5 rounded-2xl border border-primary/15 bg-background/60 p-4 sm:p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="relative min-w-0 sm:max-w-sm sm:flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                    <Input
                      value={billingSearch}
                      onChange={(event) => setBillingSearch(event.target.value)}
                      placeholder="Buscar paciente por nome"
                      aria-label="Buscar paciente por nome na lista de cobranças"
                      className="h-11 rounded-xl bg-card pl-9 pr-9 text-sm"
                    />
                    {billingSearch && (
                      <button
                        type="button"
                        onClick={() => setBillingSearch("")}
                        aria-label="Limpar busca por nome"
                        className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="flex min-w-0 flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-end sm:gap-2">
                    <span className="shrink-0 text-xs text-muted-foreground">Situação do pagamento</span>
                    <div className="grid w-full min-w-0 grid-cols-3 rounded-xl bg-secondary/70 p-1 sm:w-auto" role="group" aria-label="Filtrar por situação do pagamento">

                      {([
                        { key: "all" as const, label: "Todos", count: paymentCounts.all },
                        { key: "paid" as const, label: "Pagos", count: paymentCounts.paid },
                        { key: "pending" as const, label: "Pendentes", count: paymentCounts.pending },
                      ]).map((option) => (
                        <Button
                          key={option.key}
                          type="button"
                          variant="ghost"
                          size="sm"
                          aria-pressed={paymentView === option.key}
                          onClick={() => setPaymentView(option.key)}
                          className={`h-11 min-w-0 gap-1 rounded-lg px-1 text-xs sm:gap-1.5 sm:px-3 sm:text-sm ${
                            paymentView === option.key
                              ? "bg-card text-foreground shadow-sm hover:bg-card"
                              : "text-muted-foreground"
                          }`}
                        >
                          {option.key === "paid" && <CheckCircle2 className="hidden h-3.5 w-3.5 shrink-0 text-moss sm:block" />}
                          {option.key === "pending" && <Clock className="hidden h-3.5 w-3.5 shrink-0 text-accent sm:block" />}


                          <span className="truncate">{option.label}</span>
                          <span className="shrink-0 tabular-nums text-[11px] opacity-60 sm:text-sm">{option.count}</span>
                        </Button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                  <div className="flex min-w-0 flex-wrap items-center gap-1">
                    {tabs.map((t) => (
                      <button
                        key={t.key}
                        type="button"
                        onClick={() => { setBillingFilter(t.key); if (t.key === "all") { setPaymentView("all"); setReceitaSaudeFilter("all"); setPatientFilter("all"); setFortnightFilter("all"); setBillingSearch(""); } }}
                        aria-pressed={billingFilter === t.key}
                        className={`inline-flex min-w-0 items-center gap-1.5 min-h-11 rounded-xl border px-3 py-2 text-xs transition-colors sm:text-sm ${
                          billingFilter === t.key
                            ? "border-primary/30 bg-primary/10 font-semibold text-primary"
                            : "border-border bg-secondary/40 text-muted-foreground hover:bg-secondary hover:text-foreground"
                        }`}

                      >
                        <span className="truncate">{t.label}</span>
                        <span className="shrink-0 tabular-nums text-xs opacity-60 sm:text-sm">{t.count}</span>
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setCardSort(cardSort === "date" ? "patient" : "date")}
                    className="inline-flex h-9 w-full shrink-0 items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs text-foreground/80 hover:bg-secondary sm:w-auto sm:text-sm"
                  >
                    Ordenar: {cardSort === "date" ? "Data" : "Paciente"}
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>


              {loading ? (
                <div className="mt-4"><ListSkeleton count={5} /></div>
              ) : groups.length === 0 ? (
                <div className="mt-4 rounded-2xl border border-dashed border-border bg-card p-10 md:p-14 text-center">
                  <Wallet className="h-12 w-12 mx-auto mb-4 text-muted-foreground/40" aria-hidden="true" />
                  <p className="font-display text-lg font-medium text-foreground/80">
                    {billingSearch.trim() ? "Nenhum paciente com esse nome" : "Nenhuma cobrança neste filtro 🌿"}
                  </p>
                  <p className="text-sm mt-1 text-muted-foreground max-w-md mx-auto">
                    {billingSearch.trim()
                      ? "Confira a grafia ou limpe a busca para ver a lista completa."
                      : "Ajuste os filtros ou selecione outro período para visualizar as cobranças."}
                  </p>
                  {(billingFilter !== "all" || paymentView !== "all" || patientFilter !== "all" || receitaSaudeFilter !== "all" || fortnightFilter !== "all" || billingSearch !== "") && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-5 h-10 min-h-11"
                      onClick={() => { setBillingFilter("all"); setPaymentView("all"); setPatientFilter("all"); setReceitaSaudeFilter("all"); setFortnightFilter("all"); setBillingSearch(""); }}
                    >

                      Limpar filtros
                    </Button>
                  )}
                </div>
              ) : (
                <ul className="mt-4 space-y-3 pb-24 md:pb-0">
                  {groups.map((g) => {
                    const ids = g.sessions.map((s) => s.id);
                    const billing = g.billing;
                    const pay = payLabel(g);
                    const groupLogs = reminderLogsByPlan.get(g.key) ?? [];
                    const sendCount = groupLogs.filter((l) => l.channel !== "auto").length;
                    const alreadySent = !!billing.sentAt || sendCount > 0;
                    const receitaAplica = !(g.receitaNone === g.total);
                    const payTone =
                      pay === "Pago"
                        ? "bg-moss/10 text-moss border-moss/25"
                        : pay === "Pendente"
                          ? "bg-destructive/10 text-destructive border-destructive/25"
                          : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/10 dark:text-amber-400";
                    const initials = g.name
                      .split(" ")
                      .filter(Boolean)
                      .slice(0, 2)
                      .map((p) => p[0])
                      .join("")
                      .toUpperCase();

                    const money = (label: string, value: number, tone = "text-foreground") => (
                      <div>
                        <p className="text-xs text-muted-foreground leading-relaxed">{label}</p>
                        <p className={`mt-0.5 text-base font-semibold tabular-nums ${tone}`}>{formatBRL(value)}</p>
                      </div>
                    );

                    return (
                      <li
                        key={g.key}
                        ref={(node) => { if (node) paymentCardsRef.current.set(g.key, node); else paymentCardsRef.current.delete(g.key); }}
                        tabIndex={-1}
                        aria-label={`Pagamentos de ${g.name}`}
                        onClick={(e) => {
                          if ((e.target as HTMLElement).closest("button,input,a,[role='combobox']")) return;
                          openSettle(g);
                        }}
                        className="cursor-pointer rounded-2xl border border-border/80 bg-card p-4 shadow-sm transition-[border-color,box-shadow] hover:border-primary/30 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-5"
                      >

                        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,0.9fr)] lg:items-center">
                          {/* Coluna 1 — paciente e modalidade */}
                          <div className="flex items-start gap-3 min-w-0">
                            <span className="flex h-9 w-9 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-xs sm:text-sm font-semibold text-primary">
                              {initials || "?"}
                            </span>
                            <div className="min-w-0">
                              <p className="text-base font-semibold text-foreground leading-snug break-words">{g.name}</p>
                              <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                                <span className="rounded-full border border-lilac/30 bg-lilac/10 px-2 py-0.5 font-medium text-foreground/80">
                                  {g.clinicalSeries.length ? "Plano de Atendimento" : "Sessão avulsa"}
                                </span>
                                <span>
                                  ·{" "}
                                  {g.isPlan
                                    ? `${g.planSessions} ${g.planSessions === 1 ? "sessão" : "sessões"}`
                                    : g.unitPrice > 0
                                      ? `${formatBRL(g.unitPrice)} por sessão`
                                      : "valor por sessão"}
                                </span>
                              </p>
                              {!g.isPlan && g.clinicalSeries.length > 0 && (
                                <p className="mt-1 text-xs text-foreground/80">
                                  {g.clinicalSeries.filter((s) => s.status === "completed").length}/{g.clinicalSeries.length} sessões realizadas no plano · Total do plano: {formatBRL(g.clinicalSeries.filter((s) => s.status !== "cancelled").reduce((sum, s) => sum + Number(s.price ?? 0), 0))} · Pagamento por sessão
                                </p>
                              )}
                              <p className="mt-1.5 text-xs text-muted-foreground">
                                {g.isPlan
                                  ? `${g.realizadas}/${g.total} sessões realizadas`
                                  : `${g.total} ${g.total === 1 ? "sessão" : "sessões"} no mês`}
                              </p>
                              {!g.isPlan && (
                                <p className="text-xs">
                                  <span className="text-moss">{g.realizadas} realizadas</span>
                                  {g.futuras > 0 && <span className="text-muted-foreground"> · {g.futuras} futuras</span>}
                                  {g.faltas > 0 && <span className="text-destructive"> · {g.faltas} faltas</span>}
                                </p>
                              )}
                            </div>
                          </div>

                          {/* Coluna 2 — valores */}
                          <div className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl bg-background/80 p-3 lg:p-3.5">
                            {g.isPlan ? (
                              <>
                                {money("Valor do plano", g.planValue)}
                                {money("Em aberto", g.emAberto, g.emAberto > 0 ? "text-destructive" : "text-muted-foreground")}
                                {money("Pago", g.pago, "text-moss")}
                              </>
                            ) : (
                              <>
                                {money("Gerado no mês", g.gerado)}
                                {money("Em aberto", g.emAberto, g.emAberto > 0 ? "text-destructive" : "text-muted-foreground")}
                                {money("Pago", g.pago, "text-moss")}
                                {money("Previsto", g.previsto, "text-muted-foreground")}
                              </>
                            )}
                          </div>

                          {/* Coluna 3 — status e ações */}
                          <div className="min-w-0 space-y-2 border-t border-border/60 pt-3 lg:border-0 lg:pt-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${payTone}`}>{pay}</span>
                              {billing.status !== "na" && billing.status !== "pago" && (
                                <BillingBadge status={billing.status} dueDate={billing.dueDate} />
                              )}
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <button
                                    type="button"
                                    onClick={(e) => e.stopPropagation()}
                                    className="text-muted-foreground/70 hover:text-foreground transition-colors"
                                    aria-label="Entenda a diferença entre selo de pagamento e selo de cobrança"
                                  >
                                    <Info className="h-3.5 w-3.5" />
                                  </button>
                                </TooltipTrigger>
                                <TooltipContent className="max-w-[260px] text-xs leading-snug">
                                  <p><strong>Pagamento</strong> (Pago / Parcial / Pendente): mostra o dinheiro que já entrou referente às sessões.</p>
                                  <p className="mt-1"><strong>Cobrança</strong> (a enviar / enviada / perto do vencimento / vencida): mostra em que ponto está o pedido de pagamento feito ao paciente.</p>
                                </TooltipContent>
                              </Tooltip>
                            </div>
                            {(billing.sentAt || billing.dueDate) && (
                              <p className="text-[11px] text-muted-foreground">
                                {billing.sentAt ? `Enviada em ${format(new Date(billing.sentAt), "dd/MM/yyyy")}` : "Sem envio registrado"}
                                {billing.dueDate ? ` · Vence ${formatDue(billing.dueDate)}` : ""}
                                {sendCount > 1 ? ` · ${sendCount} envios` : ""}
                              </p>
                            )}
                            <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-auto min-h-11 min-w-0 gap-2 rounded-xl border-accent/40 px-3 py-2 text-sm leading-snug text-accent hover:bg-accent/10 hover:text-accent sm:text-xs"
                                disabled={pay === "Pago" || !!sendingBillingKey}
                                onClick={() => {
                                  if (!g.isPlan && g.clinicalSeries.length > 0) {
                                    void prepareSeriesBilling(g.clinicalSeries[0], g);
                                    return;
                                  }
                                  setConfirmSend({
                                    key: g.key,
                                    name: g.name,
                                    patientId: g.patientId,
                                    sessions: g.sessions,
                                    isPlan: g.isPlan,
                                    dueDate: billing.dueDate,
                                    status: billing.status,
                                    isResend: alreadySent,
                                  });
                                  toast.info("Cobrança pronta para conferir.");
                                }}
                                aria-label={`${alreadySent ? "Reenviar" : "Enviar"} cobrança de ${g.name} pelo WhatsApp`}
                              >
                                {sendingBillingKey === g.key ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <MessageCircle className="h-3.5 w-3.5" />}
                                <span className="min-w-0 whitespace-normal">{g.clinicalSeries.length && !g.isPlan ? "Cobrar plano" : alreadySent ? "Reenviar cobrança" : "Enviar cobrança"}</span>
                              </Button>
                              {pay === "Pago" ? (
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-auto min-h-11 min-w-0 gap-2 rounded-xl whitespace-normal px-3 py-2 text-sm leading-snug sm:text-xs"
                                disabled={settling}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const paidIds = g.sessions.filter((r) => r.payment_status === "paid").map((r) => r.id);
                                  undoPayment(paidIds, `Pagamento de ${g.name} voltou para não pago`);
                                }}
                                aria-label={`Marcar pagamentos de ${g.name} como não pagos`}
                              >
                                <Undo2 className="h-3.5 w-3.5" />
                                <span className="whitespace-normal">Marcar não pago</span>
                              </Button>
                              ) : (
                              <Button
                                size="sm"
                                className="h-auto min-h-11 min-w-0 gap-2 rounded-xl bg-moss px-3 py-2 text-sm leading-snug text-moss-foreground hover:bg-moss/90 sm:text-xs"
                                disabled={quickSettling === g.key}
                                onClick={(e) => { e.stopPropagation(); quickSettle(g); }}
                                aria-label={`Dar baixa nas sessões pendentes de ${g.name}`}
                              >
                                {quickSettling === g.key ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                                <span className="truncate">{quickSettling === g.key ? "Dando baixa..." : "Dar baixa"}</span>
                              </Button>
                              )}
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-auto min-h-11 min-w-0 gap-2 rounded-xl whitespace-normal px-3 py-2 text-sm sm:text-xs"
                                onClick={(e) => { e.stopPropagation(); openSettle(g); }}
                                aria-label={`Ver todos os pagamentos de ${g.name}`}
                              >
                                <Wallet className="h-3.5 w-3.5" />
                                Pagamentos
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-auto min-h-11 min-w-0 gap-2 rounded-xl whitespace-normal px-3 py-2 text-sm sm:text-xs"
                                onClick={() => setReminderHistoryPlan({ key: g.key, name: g.name })}
                                aria-label={`Ver histórico de cobranças de ${g.name}`}
                              >
                                <HistoryIcon className="h-3.5 w-3.5" />
                                Histórico
                              </Button>
                            </div>
                          </div>

                          {/* Coluna 4 — Receita Saúde + detalhes */}
                          <div className="flex flex-col gap-3 border-t border-border/60 pt-3 sm:flex-row sm:items-center sm:justify-between lg:border-0 lg:pt-0 lg:flex-col lg:items-end">
                            <div className="flex min-w-0 items-center justify-between gap-2 sm:justify-start">
                              <Label className="text-[11px] text-muted-foreground whitespace-nowrap">Receita Saúde:</Label>
                              <Select
                                value={receitaAplica ? "aplica" : "nao"}
                                onValueChange={(v) =>
                                  updateReceitaSaudeGroup(ids, v === "aplica" ? "to_issue" : null)
                                }
                              >
                                <SelectTrigger className="h-9 min-w-0 flex-1 text-xs sm:w-[130px] sm:flex-none">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="aplica">Se aplica</SelectItem>
                                  <SelectItem value="nao">Não se aplica</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={(e) => { e.stopPropagation(); openSettle(g); }}
                              className="min-h-11 w-full justify-center gap-2 rounded-xl text-sm text-primary sm:w-auto sm:text-xs lg:self-end"
                              aria-label={`Abrir ações financeiras de ${g.name}`}
                            >
                              Ver detalhes
                              <ChevronRight className="h-3.5 w-3.5" />
                            </Button>
                            {g.patientId && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={(e) => { e.stopPropagation(); setFinanceHistory({ id: g.patientId!, name: g.name }); }}
                                className="min-h-11 w-full justify-center gap-2 rounded-xl text-sm sm:w-auto sm:text-xs lg:self-end"
                                aria-label={`Abrir painel financeiro completo de ${g.name}`}
                              >
                                <Wallet className="h-3.5 w-3.5" />
                                Painel do paciente
                              </Button>
                            )}

                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              {/* Legenda */}
              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 rounded-2xl bg-secondary/40 p-4">
                {[
                  { icon: Wallet, label: "Gerado no mês", text: "Valor das sessões realizadas neste mês (para avulsas) ou valor do plano contratado." },
                  { icon: CheckCircle2, label: "Pago", text: "Total recebido do paciente referente às sessões ou ao plano." },
                  { icon: Clock, label: "Em aberto", text: "Valor que ainda não foi pago pelo paciente." },
                  { icon: CalendarClock, label: "Previsto", text: "Valor das sessões futuras já agendadas (somente para sessão avulsa)." },
                  { icon: Wallet, label: "Previsto total do mês", text: "Soma de Pago + Em aberto — tudo que está previsto para o mês." },
                  { icon: MessageCircle, label: "Pagamento × Cobrança", text: "O selo de pagamento (Pago/Parcial/Pendente) indica o que já foi recebido. O selo de cobrança indica o andamento do pedido enviado ao paciente." },
                ].map((l) => {
                  const Icon = l.icon;
                  return (
                    <div key={l.label} className="flex items-start gap-2.5">
                      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-background text-primary">
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <div>
                        <p className="text-xs font-medium text-foreground">{l.label}</p>
                        <p className="text-[11px] leading-snug text-muted-foreground">{l.text}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
              <BillingAuditSheet
                open={auditOpen}
                onOpenChange={setAuditOpen}
                sessions={[...rows, ...planRowsAll].filter((r, i, arr) => arr.findIndex((x) => x.id === r.id) === i)}
                reminderLogs={reminderLogs}
                changeLogs={changeLogs}
                periodLabel={format(monthCursor, "MMMM 'de' yyyy", { locale: ptBR })}
              />
            </>
          );
        })()}
      </section>




      <PaymentDetailsDialog
        row={editing}
        onClose={() => { setEditing(null); paymentHistoryOriginRef.current = null; }}
        onSaved={async () => {
          const origin = paymentHistoryOriginRef.current;
          paymentHistoryOriginRef.current = null;
          await load();
          setEditing(null);
          if (origin) setFinanceHistory(origin);
        }}
      />

      {/* Baixa financeira — ações do paciente sem sair do Financeiro */}
      <Sheet
        open={!!settle}
        onOpenChange={(o) => {
          if (!o) { setSettle(null); setSettleSelected(new Set()); paymentHistoryOriginRef.current = null; }
        }}
      >
        <SheetContent side="right" className="w-full sm:max-w-lg overflow-y-auto" onCloseAutoFocus={(event) => {
          if (skipPaymentCloseFocusRef.current) {
            event.preventDefault();
            skipPaymentCloseFocusRef.current = false;
          }
        }}>
          <SheetHeader className="text-left">
            <SheetTitle className="font-display">{settle?.name ?? ""}</SheetTitle>
            <SheetDescription>
              {settle?.isPlan
                ? "Plano de Atendimento · ações financeiras"
                : `Sessão avulsa · ações financeiras${settle?.unitPrice ? ` · ${formatBRL(settle.unitPrice)} por sessão` : ""}`}
            </SheetDescription>
          </SheetHeader>

          {settle && (() => {
            const pendentes = settleableSessions(settle);
            const selecionadas = pendentes.filter((r) => settleSelected.has(r.id));
            const totalSelecionado = selecionadas.reduce((s, r) => s + Number(r.price ?? 0), 0);
            const futuras = settle.sessions
              .filter((r) => r.payment_status === "pending" && r.status !== "cancelled" && r.status !== "completed" && r.status !== "no_show")
              .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));

            return (
              <div className="mt-5 space-y-5">
                <div className="grid grid-cols-3 gap-3 rounded-2xl border border-border bg-secondary/30 p-4">
                  <div>
                    <p className="text-[11px] text-muted-foreground">{settle.isPlan ? "Valor do plano" : "Total do mês"}</p>
                    <p className="text-sm font-semibold tabular-nums">
                      {formatBRL(settle.isPlan ? settle.planValue : settle.pago + settle.emAberto)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">Pago</p>
                    <p className="text-sm font-semibold tabular-nums text-moss">{formatBRL(settle.pago)}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">Em aberto</p>
                    <p className={`text-sm font-semibold tabular-nums ${settle.emAberto > 0 ? "text-destructive" : "text-muted-foreground"}`}>
                      {formatBRL(settle.emAberto)}
                    </p>
                  </div>
                </div>

                {settle.isPlan ? (
                  pendentes.length === 0 ? (
                    <div className="rounded-xl border border-border bg-card p-4 space-y-3">
                      <p className="text-sm text-muted-foreground">
                        Nada a dar baixa: não há valores pendentes neste plano.
                      </p>
                      {settle.sessions.some((r) => r.payment_status === "paid") && (
                        <Button
                          variant="outline"
                          className="w-full gap-1.5"
                          disabled={settling}
                          onClick={() =>
                            undoPayment(
                              settle.sessions.filter((r) => r.payment_status === "paid").map((r) => r.id),
                              `Baixa desfeita · plano de ${settle.name} voltou para pendente`
                            )
                          }
                        >
                          <Undo2 className="h-4 w-4" /> Desfazer baixa do plano
                        </Button>
                      )}
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
                      <p className="text-sm font-medium text-foreground">Dar baixa no plano</p>
                      <p className="text-xs text-muted-foreground">
                        {settle.planSessions} {settle.planSessions === 1 ? "sessão" : "sessões"} contratadas · registrar o pagamento do valor em aberto.
                      </p>
                      <p className="font-display text-2xl font-semibold tabular-nums">{formatBRL(settle.emAberto)}</p>
                      <Button
                        variant="accent"
                        className="w-full"
                        disabled={settling}
                        onClick={() =>
                          settlePayment(pendentes.map((r) => r.id), `Plano de ${settle.name} quitado · ${formatBRL(settle.emAberto)}`)
                        }
                      >
                        Confirmar pagamento
                      </Button>
                      {(() => {
                        const b = billingStatusOf(settle.sessions, billingReminderDays, "plan");
                        const jaEnviada = !!b.sentAt;
                        return (
                          <Button
                            variant="outline"
                            className="w-full gap-1.5"
                            disabled={settling || b.status === "pago"}
                            onClick={() => {
                              setSettle(null);
                              setConfirmSend({
                                key: settle.key,
                                name: settle.name,
                                patientId: settle.patientId,
                                sessions: settle.sessions,
                                isPlan: true,
                                dueDate: b.dueDate,
                                status: b.status,
                                isResend: jaEnviada,
                              });
                            }}
                            aria-label={`${jaEnviada ? "Reenviar" : "Enviar"} cobrança do plano de ${settle.name} pelo WhatsApp`}
                          >
                            <MessageCircle className="h-4 w-4" />
                            {jaEnviada ? "Reenviar cobrança do plano" : "Enviar cobrança do plano"}
                          </Button>
                        );
                      })()}
                    </div>
                  )
                ) : (
                  <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
                    <p className="text-sm font-medium text-foreground">Sessões do período</p>
                    {groupSessionSeries(settle.sessions).map((series) => {
                      const anchor = series.find((r) => r.status !== "cancelled" && r.payment_status === "pending");
                      if (!anchor) return null;
                      return <Button key={series[0].id} variant="accent" className="h-auto min-h-11 w-full gap-2 whitespace-normal" disabled={settling || !!sendingBillingKey} onClick={() => void prepareSeriesBilling(anchor, settle)}>
                        {sendingBillingKey === settle.key ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" /> : <MessageCircle className="h-4 w-4 shrink-0" />}
                        Cobrar plano completo · {format(new Date(series[0].scheduled_at), "dd/MM/yyyy")}
                      </Button>;
                    })}
                    <ul className="space-y-2">
                      {settle.sessions
                        .filter((r) => r.status !== "cancelled")
                        .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at))
                        .map((r) => {
                          const pago = r.payment_status === "paid";
                          const realizada = r.status === "completed" || r.status === "no_show";
                          const podeBaixar = !pago;
                          const badge = pago ? "Pago" : realizada ? "Pendente" : "Previsto";
                          const badgeTone = pago
                            ? "bg-moss/10 text-moss border-moss/20"
                            : realizada
                              ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/10 dark:text-amber-400"
                              : "bg-secondary text-muted-foreground border-border";
                          return (
                            <li
                              key={r.id}
                              className="min-h-[132px] rounded-xl border border-border p-3 flex flex-wrap content-start items-center gap-x-3 gap-y-3 text-sm overflow-hidden sm:min-h-0 sm:py-2"
                            >
                              <span className="tabular-nums font-medium">
                                {format(new Date(r.scheduled_at), "dd/MM/yyyy")}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                {r.status === "completed" ? "Realizada" : r.status === "no_show" ? "Falta" : "Agendada"}
                              </span>
                              <span className="tabular-nums font-medium">{formatBRL(Number(r.price ?? 0))}</span>
                              <span className={`text-[11px] px-2 py-0.5 rounded-full border ${badgeTone}`}>{badge}</span>
                              <span className="flex w-full min-w-0 flex-col gap-2 sm:ml-auto sm:flex-row sm:flex-wrap sm:items-center sm:gap-1.5">
                                {!pago && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-auto min-h-11 w-full min-w-0 gap-2 whitespace-normal border-accent/40 px-3 py-2 text-sm text-accent hover:bg-accent/10 hover:text-accent sm:w-auto sm:text-xs"
                                    disabled={settling || sendingBillingKey === settle.key}
                                    onClick={() => {
                                      const b = billingStatusOf([r], billingReminderDays, "per_session");
                                      setSettle(null);
                                      setConfirmSend({
                                        key: settle.key,
                                        name: settle.name,
                                        patientId: settle.patientId,
                                        sessions: [r],
                                        isPlan: false,
                                        dueDate: b.dueDate,
                                        status: b.status,
                                        isResend: !!r.billing_sent_at,
                                      });
                                      toast.info("Cobrança pronta para conferir.");
                                    }}
                                    aria-label={`Enviar cobrança da sessão de ${format(new Date(r.scheduled_at), "dd/MM/yyyy")} pelo WhatsApp`}
                                  >
                                    {sendingBillingKey === settle.key ? <Loader2 className="h-3 w-3 animate-spin" /> : <MessageCircle className="h-3 w-3" />}
                                    Cobrar
                                  </Button>
                                )}
                                {podeBaixar && (
                                  <Button
                                    size="sm"
                                    className="h-auto min-h-11 w-full min-w-0 whitespace-normal px-3 py-2 text-sm bg-moss text-moss-foreground hover:bg-moss/90 sm:w-auto sm:text-xs"
                                    disabled={settling}
                                    onClick={() =>
                                      settlePayment(
                                        [r.id],
                                        `Sessão de ${format(new Date(r.scheduled_at), "dd/MM/yyyy")} paga · ${formatBRL(Number(r.price ?? 0))}`
                                      )
                                    }
                                  >
                                    {settling ? <><Loader2 className="h-3 w-3 animate-spin" /> Baixando</> : "Dar baixa"}
                                  </Button>
                                 )}
                                 {pago && (
                                   <Button
                                     size="sm"
                                     variant="outline"
                                     className="h-auto min-h-11 w-full min-w-0 gap-2 whitespace-normal px-3 py-2 text-sm sm:w-auto sm:text-xs"
                                     disabled={settling}
                                     onClick={() =>
                                       undoPayment(
                                         [r.id],
                                         `Baixa desfeita · sessão de ${format(new Date(r.scheduled_at), "dd/MM/yyyy")} voltou para pendente`
                                       )
                                     }
                                     aria-label={`Desfazer baixa da sessão de ${format(new Date(r.scheduled_at), "dd/MM/yyyy")}`}
                                   >
                                     <Undo2 className="h-3 w-3" /> Desfazer baixa
                                   </Button>
                                 )}
                                 <Button
                                   size="sm"
                                   variant="ghost"
                                  className="h-auto min-h-11 w-full min-w-0 whitespace-normal px-3 py-2 text-sm sm:w-auto sm:text-xs"
                                  onClick={() => { setSettle(null); setEditing(r); }}
                                >
                                  Detalhes
                                </Button>
                              </span>
                            </li>
                          );
                        })}
                    </ul>
                    {pendentes.length > 1 && (
                      <Button
                        className="h-auto min-h-11 w-full whitespace-normal px-3 py-2 bg-moss text-moss-foreground hover:bg-moss/90"
                        disabled={settling}
                        onClick={() =>
                          settlePayment(
                            pendentes.map((r) => r.id),
                            `${pendentes.length} sessões pagas · ${formatBRL(pendentes.reduce((s, r) => s + Number(r.price ?? 0), 0))}`
                          )
                        }
                      >
                        Dar baixa em todas as sessões pendentes
                      </Button>
                    )}
                    {futuras.length > 0 && (
                      <p className="text-[11px] text-muted-foreground">
                        Sessões futuras aparecem como Previsto e não entram no valor devido, mas podem receber baixa em caso de pagamento antecipado.
                      </p>
                    )}
                  </div>
                )}



                {settle.patientId && (
                  <button
                    type="button"
                    onClick={() => {
                      const p = { id: settle.patientId!, name: settle.name };
                      setSettle(null);
                      setFinanceHistory(p);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    Ver histórico financeiro completo
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })()}
        </SheetContent>
      </Sheet>

      {/* Histórico financeiro do paciente — permanece dentro do contexto do Financeiro */}

      <PatientFinancePanel
        patient={financeHistory}
        month={monthCursor}
        onClose={() => setFinanceHistory(null)}
        onSessionChanged={() => { void load(); }}
        onChart={(id) => { setFinanceHistory(null); navigate(`/app/pacientes?patient=${id}`); }}
        onManage={(session, sessions) => {
          const summary = summarizePatientFinance(sessions);
          const isPlan = isPlanNotes(session.notes);
          paymentHistoryOriginRef.current = financeHistory;
          setFinanceHistory(null);
          openSettle({
            key: `${session.patient?.id ?? session.id}::${isPlan ? `plan-${planGroupIdOf(session.notes) ?? session.id}` : "avulsa"}`,
            name: session.patient?.full_name ?? "Paciente",
            patientId: session.patient?.id ?? null,
            isPlan,
            planValue: sessions.reduce((sum, s) => sum + (s.status === "cancelled" ? 0 : Number(s.price ?? 0)), 0),
            pago: summary.paid,
            emAberto: summary.pending,
            planSessions: sessions.filter((s) => s.status !== "cancelled").length,
            unitPrice: Number(session.price ?? 0),
            sessions,
          });
        }}
      />

      {/* Pagamentos atrasados — mesma regra do indicador do Painel */}
      <Sheet
        open={overdueOpen}
        onOpenChange={(open) => {
          setOverdueOpen(open);
          if (!open && searchParams.get("filter")) {
            const next = new URLSearchParams(searchParams);
            next.delete("filter");
            setSearchParams(next, { replace: true });
          }
        }}
      >
        <SheetContent side="right" className="w-full sm:max-w-xl overflow-y-auto">
          <SheetHeader className="text-left">
            <SheetTitle className="font-display">Pagamentos atrasados</SheetTitle>
            <SheetDescription>
              Sessões já realizadas (ou passadas) que continuam com pagamento pendente.
            </SheetDescription>
          </SheetHeader>

          <div className="mt-4 space-y-2">
            {overdueLoading ? (
              <p className="text-sm text-muted-foreground">Carregando…</p>
            ) : overdueRows.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nenhum pagamento atrasado por aqui. Tudo em dia! 🌿
              </p>
            ) : (
              <>
                <p className="text-xs text-muted-foreground">
                  {overdueRows.length} {overdueRows.length === 1 ? "sessão" : "sessões"} ·{" "}
                  {formatBRL(overdueRows.reduce((s, r) => s + Number(r.price ?? 0), 0))} em aberto
                </p>
                {overdueRows.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      if (!r.patient) return;
                      setOverdueOpen(false);
                      setFinanceHistory({ id: r.patient.id, name: r.patient.full_name });
                    }}
                    className="w-full rounded-xl border border-border/60 bg-card px-4 py-3 text-left transition-colors hover:bg-muted/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="flex items-center justify-between gap-3">
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-foreground">
                          {r.patient?.full_name ?? "Paciente"}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {format(new Date(r.scheduled_at), "dd/MM/yyyy")}
                        </span>
                      </span>
                      <span className="shrink-0 text-sm font-semibold text-foreground">
                        {formatBRL(Number(r.price ?? 0))}
                      </span>
                    </span>
                  </button>
                ))}
              </>
            )}
          </div>
        </SheetContent>
      </Sheet>

      {/* Tela de conferência antes de enviar cobrança */}
      <Dialog open={!!confirmSend} onOpenChange={(open) => { if (!open) setConfirmSend(null); }}>
        <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto [&>*]:min-w-0">
          <DialogHeader className="pr-6">
            <DialogTitle>Confirmar envio de cobrança</DialogTitle>
          </DialogHeader>
          {confirmSend && (
            <div className="space-y-4">
              <div className="rounded-xl border border-border/60 bg-secondary/30 p-4 space-y-2">
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-wide">Paciente</p>
                  <p className="text-sm font-semibold text-foreground">{confirmSend.name}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-wide">Vencimento</p>
                  <p className="text-sm font-semibold text-foreground">
                    {confirmSend.dueDate ? formatDue(confirmSend.dueDate) : "—"}
                  </p>
                </div>
              </div>

              {(() => {
                const pid = confirmSend.patientId;
                const contact = pid ? patientContacts[pid] : undefined;
                const useResponsible = !!(contact?.has_financial_responsible && contact?.financial_responsible_phone);
                const phone =
                  (useResponsible
                    ? normalizePhoneForWhatsApp(contact?.financial_responsible_phone ?? null)
                    : normalizePhoneForWhatsApp(contact?.phone ?? null)) ?? "";
                return (
                  <WhatsAppNumberPreview
                    phone={phone || null}
                    patientId={pid}
                    field={useResponsible ? "financial_responsible_phone" : "phone"}
                    onPhoneUpdated={(next) => {
                      if (!pid) return;
                      setPatientContacts((prev) => ({
                        ...prev,
                        [pid]: {
                          phone: useResponsible ? (prev[pid]?.phone ?? null) : next,
                          has_financial_responsible: prev[pid]?.has_financial_responsible ?? false,
                          financial_responsible_phone: useResponsible
                            ? next
                            : (prev[pid]?.financial_responsible_phone ?? null),
                        },
                      }));
                      if (user) invalidateCache(`patients:contacts:${user.id}`);
                    }}
                  />
                );
              })()}

              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide mb-2">
                  Sessões incluídas
                </p>
                {(() => {
                  const target = getBillingTarget(confirmSend.sessions, confirmSend.isPlan).slice().sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));
                  if (target.length === 0) {
                    return (
                      <p className="text-sm text-muted-foreground">Nenhuma sessão incluída.</p>
                    );
                  }
                  return (
                    <ul className="rounded-xl border border-border/60 divide-y divide-border max-h-60 overflow-y-auto">
                      {target.map((r) => (
                        <li key={r.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                          <span className="flex items-center gap-2 text-sm text-foreground">
                            {format(new Date(r.scheduled_at), "dd/MM/yyyy")}
                            {r.status !== "completed" && (
                              <span className="rounded-full bg-sky-50 text-sky-700 border border-sky-200 px-2 py-0.5 text-[10px] font-medium">
                                {r.status === "confirmed" ? "Confirmada" : "Agendada"}
                              </span>
                            )}
                          </span>
                          <span className="text-sm font-medium text-foreground">
                            {formatBRL(Number(r.price ?? 0))}
                          </span>
                        </li>
                      ))}
                    </ul>
                  );
                })()}
              </div>

              {(() => {
                const target = getBillingTarget(confirmSend.sessions, confirmSend.isPlan);
                const total = target.reduce((s, r) => s + Number(r.price ?? 0), 0);
                return (
                  <div className="flex items-center justify-between rounded-xl bg-moss/10 px-4 py-3">
                    <span className="text-sm font-medium text-moss">Total a cobrar</span>
                    <span className="text-base font-bold text-moss">{formatBRL(total)}</span>
                  </div>
                );
              })()}

              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="text-xs text-muted-foreground uppercase tracking-wide">
                    Mensagem do WhatsApp
                  </p>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() =>
                      setDraftMessage(
                        buildBillingMessage({
                          name: confirmSend.name,
                          sessions: confirmSend.sessions,
                          isPlan: confirmSend.isPlan,
                          dueDate: confirmSend.dueDate,
                        }).message
                      )
                    }
                  >
                    Restaurar texto
                  </Button>
                </div>
                <Textarea
                  value={draftMessage}
                  onChange={(e) => setDraftMessage(e.target.value)}
                  rows={10}
                  className="text-sm leading-relaxed"
                  aria-label="Texto da cobrança"
                />
                <p className="mt-1.5 text-xs text-muted-foreground">
                  Nome, datas das sessões e valor já vêm preenchidos. Você pode ajustar antes de enviar.
                </p>
              </div>
            </div>
          )}
          <DialogFooter className="flex-col-reverse sm:flex-row gap-2">
            <Button variant="outline" onClick={() => setConfirmSend(null)}>
              Cancelar
            </Button>
            <Button
              variant="accent"
              disabled={!!sendingBillingKey}
              onClick={() => {
                if (!confirmSend) return;
                const args = { ...confirmSend, messageOverride: draftMessage };
                setConfirmSend(null);
                sendBillingWhatsApp(args);
              }}
            >
              {sendingBillingKey ? <><Loader2 className="h-4 w-4 animate-spin" /> Registrando...</> : confirmSend?.isResend ? "Reenviar cobrança" : "Enviar cobrança"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  );
};

const SessionsTable = ({
  rows,
  loading,
  onChange,
  onEdit,
  allRows,
}: {
  rows: Row[];
  loading: boolean;
  onChange: (id: string, v: PaymentStatus) => void;
  onEdit: (r: Row) => void;
  allRows: Row[];
}) => {
  // Compute session number per patient in the month
  const sessionNumbers = useMemo(() => {
    const byPatient = new Map<string, string[]>();
    // allRows is already sorted by scheduled_at desc, we need asc for numbering
    const sorted = [...allRows].sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime());
    for (const r of sorted) {
      const name = r.patient?.full_name;
      if (!name) continue;
      if (!byPatient.has(name)) byPatient.set(name, []);
      byPatient.get(name)!.push(r.id);
    }
    const map = new Map<string, { num: number; total: number; dates: string[] }>();
    for (const [name, ids] of byPatient) {
      const dates = ids.map((id) => {
        const row = allRows.find((r) => r.id === id);
        return row ? format(new Date(row.scheduled_at), "dd/MM") : "";
      });
      ids.forEach((id, i) => {
        map.set(id, { num: i + 1, total: ids.length, dates });
      });
    }
    return map;
  }, [allRows]);

  if (loading) {
    return <ListSkeleton count={5} />;
  }
  if (rows.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card p-14 text-center">
        <Wallet className="h-12 w-12 mx-auto mb-4 text-muted-foreground/40" />
        <p className="font-display text-lg font-medium text-foreground/70">Nenhum movimento ainda</p>
        <p className="text-sm mt-1 text-muted-foreground">Sessões marcadas como realizadas aparecerão aqui automaticamente.</p>
      </div>
    );
  }
  return (
    <ul className="divide-y divide-border">
      {rows.map((s) => {
        const sn = sessionNumbers.get(s.id);
        return (
        <li key={s.id} className="py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="font-medium text-foreground truncate">
              {s.patient?.full_name ?? "—"}
              {(s.service as any)?.name && (
                <span className="ml-2 text-xs font-normal text-muted-foreground">· {(s.service as any).name}</span>
              )}
            </p>
            <p className="text-sm text-muted-foreground capitalize">
              {format(new Date(s.scheduled_at), "dd/MM 'às' HH:mm", { locale: ptBR })}
              {s.payment_status === "paid" && s.paid_at && (
                <span className="ml-2 text-xs">· pago em {format(new Date(s.paid_at), "dd/MM")}</span>
              )}
            </p>
            {sn && (
              <p className="text-xs text-primary mt-0.5">
                {sn.total === 1
                  ? `Sessão única — ref ${format(new Date(s.scheduled_at), "dd/MM")}`
                  : `Sessão ${sn.num}/${sn.total} do mês — dias ${sn.dates.join(", ")}`}
              </p>
            )}
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
              {s.payment_method ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-secondary text-secondary-foreground">
                  <MethodIcon method={s.payment_method} className="h-3 w-3" />
                  {METHOD_LABEL[s.payment_method]}
                </span>
              ) : (
                <span className="text-muted-foreground italic">Sem método</span>
              )}
              {s.payment_reference && (
                <span className="text-muted-foreground truncate max-w-[160px] sm:max-w-[280px]">· {s.payment_reference}</span>
              )}
              {s.payment_status === "paid" &&
                (s.payment_method === "pix" || s.payment_method === "card") &&
                (!s.payment_reference || s.payment_reference.trim().length === 0) && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-destructive/10 text-destructive font-medium">
                    <AlertTriangle className="h-3 w-3" />
                    Sem referência
                  </span>
                )}
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <span className="font-display text-lg font-semibold">{formatBRL(Number(s.price ?? 0))}</span>
            <Select value={s.payment_status} onValueChange={(v) => onChange(s.id, v as PaymentStatus)}>
              <SelectTrigger className="w-[130px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pending">Pendente</SelectItem>
                <SelectItem value="paid">Pago</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="ghost" size="icon" onClick={() => onEdit(s)} title="Editar pagamento">
              <Pencil className="h-4 w-4" />
            </Button>
          </div>
        </li>
        );
      })}
    </ul>
  );
};

const PaymentDetailsDialog = ({
  row,
  onClose,
  onSaved,
}: {
  row: Row | null;
  onClose: () => void;
  onSaved: () => void;
}) => {
  const [receitaSaude, setReceitaSaude] = useState<ReceitaSaudeStatus | "none">("none");
  const [pago, setPago] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (row) {
      setReceitaSaude((row.receita_saude_status as ReceitaSaudeStatus | null) ?? "none");
      setPago(row.payment_status === "paid");
    }
  }, [row]);

  if (!row) return null;

  const save = async () => {
    setSaving(true);
    const { error } = await supabase
      .from("sessions")
      .update({
        receita_saude_status: receitaSaude === "none" ? null : receitaSaude,
        payment_status: pago ? "paid" : "pending",
        paid_at: pago ? (row.paid_at ?? new Date().toISOString()) : null,
      })
      .eq("id", row.id);
    setSaving(false);
    if (error) {
      toast.error("Não foi possível salvar.");
      return;
    }
    toast.success("Pagamento atualizado.");
    notifySessionDataChanged();
    onSaved();
  };

  return (
    <Dialog open={!!row} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Detalhes do pagamento</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <p className="text-sm font-medium">{row.patient?.full_name ?? "—"}</p>
            <p className="text-xs text-muted-foreground">
              {format(new Date(row.scheduled_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })} · {formatBRL(Number(row.price ?? 0))}
            </p>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-secondary/30 px-3 py-2.5">
            <div>
              <p className="text-sm font-medium">Pagamento</p>
              <p className="text-xs text-muted-foreground">
                {pago ? "Sessão registrada como paga." : "Sessão em aberto."}
              </p>
            </div>
            {pago ? (
              <Button size="sm" variant="outline" onClick={() => setPago(false)}>
                Desfazer baixa
              </Button>
            ) : (
              <Button
                size="sm"
                className="bg-moss text-moss-foreground hover:bg-moss/90"
                onClick={() => setPago(true)}
              >
                Marcar como paga
              </Button>
            )}
          </div>



          <div className="space-y-2">
            <Label htmlFor="receita-saude">Receita Saúde</Label>
            <Select value={receitaSaude} onValueChange={(v) => setReceitaSaude(v as ReceitaSaudeStatus | "none")}>
              <SelectTrigger id="receita-saude">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Não selecionado</SelectItem>
                <SelectItem value="to_issue">Emitir Receita Saúde</SelectItem>
                <SelectItem value="issued">Emitido Receita Saúde</SelectItem>
              </SelectContent>
            </Select>
          </div>

        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button variant="accent" onClick={save} disabled={saving}>
            {saving ? "Salvando…" : "Salvar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const KpiCard = ({
  icon: Icon,
  label,
  value,
  hint,
  accent,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  hint?: string;
  accent?: boolean;
}) => (
  <div
    className={`relative overflow-hidden rounded-2xl border p-6 transition-all hover:-translate-y-0.5 hover:shadow-soft ${
      accent ? "bg-gradient-hero text-primary-foreground border-transparent" : "bg-card border-border/60"
    }`}
  >
    {/* Bolha pastel decorativa (pegada do modelo) */}
    {!accent && (
      <span
        aria-hidden
        className="pointer-events-none absolute -bottom-10 -right-8 h-28 w-28 rounded-full bg-primary opacity-[0.12]"
      />
    )}
    <div
      className={`relative flex h-10 w-10 items-center justify-center rounded-xl ${
        accent ? "bg-primary-foreground/15" : "bg-secondary text-primary"
      }`}
    >
      <Icon className="h-4 w-4" />
    </div>
    <p
      className={`relative mt-4 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.1em] ${
        accent ? "text-primary-foreground/80" : "text-primary"
      }`}
    >
      <span className={`inline-block h-1.5 w-1.5 rounded-full ${accent ? "bg-primary-foreground/70" : "bg-primary"}`} aria-hidden />
      {label}
    </p>
    <p className="relative mt-1 font-display text-3xl font-bold tracking-[-0.02em]">{value}</p>
    {hint && (
      <p className={`relative mt-1 text-xs ${accent ? "text-primary-foreground/70" : "text-muted-foreground"}`}>{hint}</p>
    )}
  </div>
);


export default Finance;
