import { ScheduleBoard } from "@/components/schedule/schedule-board";
import { isSupabaseConfigured } from "@/lib/env";
import { getCurrentOrg } from "@/lib/data/org";
import { getScheduleData } from "@/lib/data/schedule";
import { getAgendaSales } from "@/lib/data/sales";
import { getBillingState } from "@/lib/data/billing";
import { professionalLimit } from "@/lib/plans";
import { getBookingSettings } from "@/lib/data/booking";

export const dynamic = "force-dynamic";

export default async function SchedulePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = (await searchParams).data;
  const initialDate = Array.isArray(raw) ? raw[0] : raw;
  const org = await getCurrentOrg();
  const [initial, sales, billing] = org && isSupabaseConfigured
    ? await Promise.all([getScheduleData(org.id), getAgendaSales(org.id), getBillingState(org.id)])
    : [undefined, undefined, undefined];
  // Expediente da clínica: o que fica fora dele aparece riscado na agenda.
  const { settings: booking } = await getBookingSettings(org?.id ?? "");
  const openRule = { hours: booking.hours, blocked_dates: booking.blocked_dates, skip_holidays: booking.skip_holidays };
  const limit = professionalLimit(billing?.plan);
  const proPlan = billing?.plan && limit !== null ? { key: billing.plan.key, limit } : undefined;
  return (
    <div className="space-y-3 sm:space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">Agenda</h1>
        <p className="hidden text-sm text-slate-500 sm:block">Agendamentos por profissional.</p>
      </div>
      {/* Banco (0012) quando disponível; senão a agenda antiga no navegador. Demo mostra exemplos. */}
      <ScheduleBoard demo={!isSupabaseConfigured} storageKey={org?.id} initial={initial} initialDate={initialDate} sales={sales} proPlan={proPlan} openRule={openRule} />
    </div>
  );
}
