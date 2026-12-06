"use client";

import { OrgCountryProvider } from "@/components/org-country";
import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { CalendarDays, Users, Sparkles, BarChart3, LogOut, Clock3 } from "lucide-react";
import { ScheduleBoard, type ScheduleApi, type ScheduleRequest } from "@/components/schedule/schedule-board";
import { ClivaMark } from "@/components/brand/logo";
import { Title } from "@/components/landing/glass";
import { staffDeleteAppointment, staffLogout, staffSaveAppointment } from "@/lib/actions/staff-portal";
import { callName, type PortalData } from "@/lib/staff/portal-shared";
import { fmtHour, iso } from "@/lib/demo-schedule";
import { cn } from "@/lib/utils";
import { PortalLeads } from "./portal-leads";
import { PortalFunnels } from "./portal-funnels";
import { PortalPatients } from "./portal-patients";

type Tab = "agenda" | "pacientes" | "leads" | "funis";
const EASE = [0.22, 1, 0.36, 1] as const;

function greeting(d = new Date()) {
  const h = d.getHours();
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}

export function StaffPortal({ data }: { data: PortalData }) {
  const router = useRouter();
  const { me, token, demo } = data;
  const secretary = me.role === "secretary";
  const [tab, setTab] = useState<Tab>("agenda");
  const [request, setRequest] = useState<ScheduleRequest | undefined>();
  const [openPatient, setOpenPatient] = useState<string | null>(null);
  const [leaving, startLeaving] = useTransition();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(t); }, []);

  // Atualiza sozinho: novos leads e horários aparecem sem recarregar.
  useEffect(() => {
    if (demo) return;
    const refresh = () => { if (document.visibilityState === "visible") router.refresh(); };
    const t = setInterval(refresh, 45000);
    window.addEventListener("focus", refresh);
    return () => { clearInterval(t); window.removeEventListener("focus", refresh); };
  }, [demo, router]);

  const api: ScheduleApi | undefined = useMemo(() => (demo ? undefined : {
    save: (input) => staffSaveAppointment(token, input),
    remove: (id) => staffDeleteAppointment(token, id),
  }), [demo, token]);

  const tabs: { k: Tab; label: string; icon: typeof CalendarDays; badge?: number }[] = [
    { k: "agenda", label: secretary ? "Agenda" : "Minha agenda", icon: CalendarDays },
    { k: "pacientes", label: "Pacientes", icon: Users },
    ...(secretary ? [
      { k: "leads" as Tab, label: "Leads", icon: Sparkles, badge: data.leads.filter((l) => l.status === "new").length },
      { k: "funis" as Tab, label: "Funis", icon: BarChart3 },
    ] : []),
  ];

  // Resumo do dia (só contagens; nada de valores).
  const today = iso(now);
  const nowH = now.getHours() + now.getMinutes() / 60;
  const todays = data.schedule.appts.filter((a) => a.date === today && a.status !== "cancelled");
  const next = todays.filter((a) => a.start >= nowH - 0.02 && a.status !== "done").sort((a, b) => a.start - b.start)[0];
  const inRoom = todays.filter((a) => a.start <= nowH && a.end > nowH).length;
  const newLeads = data.leads.filter((l) => l.status === "new" && now.getTime() - Date.parse(l.createdAt) < 86400000).length;
  const patientName = (id: string) => data.schedule.patients.find((p) => p.id === id)?.name ?? "";

  const logout = () => startLeaving(async () => { await staffLogout(token); router.refresh(); });

  return (
    <OrgCountryProvider country={me.country}>
    <div className="relative">
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[50rem] w-[26rem] -translate-x-1/2 rotate-[28deg] bg-gradient-to-b from-white/0 via-white/60 to-white/0 blur-2xl" aria-hidden />

      {/* topo */}
      <header className="sticky top-0 z-40 px-3 pt-3 md:px-6 md:pt-4">
        <nav className="lx-glass lx-rim mx-auto flex h-14 max-w-[1320px] items-center gap-2 rounded-full px-2 pl-3 md:h-[60px]">
          <span className="flex min-w-0 items-center gap-2.5">
            {me.orgLogo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={me.orgLogo} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover ring-1 ring-white" />
            ) : <ClivaMark size={30} />}
            <span className="hidden min-w-0 sm:block">
              <span className="block truncate text-[0.92rem] font-medium leading-tight tracking-[-0.02em] text-ink">{me.orgName}</span>
              <span className="block truncate font-spec text-[10px] uppercase tracking-[0.14em] text-ink-mute">{secretary ? "Recepção" : "Profissional"}</span>
            </span>
          </span>

          <div className="mx-auto hidden items-center gap-0.5 rounded-full bg-white/50 p-1 ring-1 ring-white md:flex" role="tablist" aria-label="Seções">
            {tabs.map((t) => (
              <TabButton key={t.k} t={t} active={tab === t.k} onClick={() => setTab(t.k)} />
            ))}
          </div>

          <div className="ml-auto flex items-center gap-1.5 md:ml-0">
            <span className="hidden items-center gap-2 rounded-full bg-white/60 py-1 pl-1 pr-3 ring-1 ring-white lg:flex">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-mint-100 to-mint-200 text-xs font-medium text-lagoon-700">{me.name[0]}</span>
              <span className="max-w-[10rem] truncate text-sm text-ink">{me.name}</span>
            </span>
            <button onClick={logout} disabled={leaving} className="lx-btn-pearl flex h-10 items-center gap-1.5 rounded-full px-3.5 text-sm text-ink-soft hover:text-ink">
              <LogOut className="h-4 w-4" /> <span className="hidden sm:inline">Sair</span>
            </button>
          </div>
        </nav>
        {/* abas no celular */}
        <div className="lx-glass lx-rim mx-auto mt-2 flex max-w-[1320px] gap-0.5 overflow-x-auto rounded-full p-1 md:hidden" role="tablist" aria-label="Seções">
          {tabs.map((t) => <TabButton key={t.k} t={t} active={tab === t.k} onClick={() => setTab(t.k)} grow />)}
        </div>
      </header>

      <main className="relative mx-auto max-w-[1320px] px-3 pb-20 pt-8 md:px-6 md:pt-10">
        {/* saudação + resumo */}
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <Title as="h1" text={`${greeting(now)}, |${callName(me.name)}|.`} className="text-[2.4rem] leading-[1.02] md:text-[3.2rem]" />
            <p className="mt-2 text-[0.98rem] text-ink-soft">
              {now.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}
              {!secretary && me.professionalName ? ` · agenda de ${me.professionalName}` : ""}
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2 sm:flex">
            <Stat icon={CalendarDays} label="Hoje" value={String(todays.length)} sub={todays.length === 1 ? "horário" : "horários"} />
            <Stat icon={Clock3} label="Próximo" value={next ? fmtHour(next.start) : "—"} sub={next ? patientName(next.patientId).split(" ")[0] || "paciente" : "sem mais hoje"} />
            {secretary
              ? <Stat icon={Sparkles} label="Leads novos" value={String(newLeads)} sub="últimas 24h" accent={newLeads > 0} />
              : <Stat icon={Users} label="Em atendimento" value={String(inRoom)} sub="agora" />}
          </div>
        </div>

        <AnimatePresence mode="wait">
          <motion.section key={tab} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.35, ease: EASE }} className="mt-8">
            {tab === "agenda" && (
              <div className="lx-glass lx-rim rounded-[2rem] p-1.5 md:p-2">
                <ScheduleBoard
                  demo={demo}
                  initial={demo ? undefined : data.schedule}
                  api={api}
                  canManage={false}
                  onlyDoctorId={secretary ? undefined : data.schedule.docs[0]?.id}
                  onOpenPatient={(id) => { setOpenPatient(id); setTab("pacientes"); }}
                  request={request}
                />
              </div>
            )}
            {tab === "pacientes" && (
              <PortalPatients data={data} openId={openPatient} onOpened={() => setOpenPatient(null)} />
            )}
            {tab === "leads" && secretary && (
              <PortalLeads data={data} onSchedule={(l) => { setRequest({ key: Date.now(), draft: { patientName: l.name, leadId: l.id, phone: l.phone, procedure: undefined } }); setTab("agenda"); }} />
            )}
            {tab === "funis" && secretary && <PortalFunnels data={data} />}
          </motion.section>
        </AnimatePresence>

        <p className="mt-12 text-center text-xs text-ink-mute">
          Você está na área da equipe. Vendas, faturamento e configurações ficam só com a administração da clínica.
        </p>
      </main>
    </div>
    </OrgCountryProvider>
  );
}

function TabButton({ t, active, onClick, grow }: { t: { k: string; label: string; icon: typeof CalendarDays; badge?: number }; active: boolean; onClick: () => void; grow?: boolean }) {
  const Icon = t.icon;
  return (
    <button role="tab" aria-selected={active} onClick={onClick}
      className={cn("relative flex shrink-0 items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-[0.88rem] transition-colors", grow && "flex-1", active ? "text-white" : "text-ink-soft hover:text-ink")}>
      {active && <motion.span layoutId={grow ? "tab-pill-m" : "tab-pill"} className="lx-btn absolute inset-0 rounded-full" transition={{ type: "spring", stiffness: 380, damping: 32 }} />}
      <Icon className="relative h-4 w-4" />
      <span className="relative">{t.label}</span>
      {!!t.badge && <span className={cn("relative rounded-full px-1.5 font-spec text-[10px]", active ? "bg-white/25 text-white" : "bg-mint-100 text-lagoon-700")}>{t.badge}</span>}
    </button>
  );
}

function Stat({ icon: Icon, label, value, sub, accent }: { icon: typeof CalendarDays; label: string; value: string; sub: string; accent?: boolean }) {
  return (
    <div className={cn("lx-rim min-w-0 rounded-[1.4rem] px-4 py-3 sm:min-w-[9.5rem]", accent ? "lx-glass-mint" : "lx-glass")}>
      <p className="flex items-center gap-1.5 font-spec text-[10px] uppercase tracking-[0.14em] text-ink-mute"><Icon className="h-3 w-3" /> {label}</p>
      <p className="mt-1 text-2xl font-light tracking-[-0.04em] text-ink">{value}</p>
      <p className="truncate text-xs text-ink-mute">{sub}</p>
    </div>
  );
}
