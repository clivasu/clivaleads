import { ScheduleBoard } from "@/components/schedule/schedule-board";
import { isSupabaseConfigured } from "@/lib/env";
import { getCurrentOrg } from "@/lib/data/org";
import { getScheduleData } from "@/lib/data/schedule";
import { getAgendaSales } from "@/lib/data/sales";
import { getBillingState } from "@/lib/data/billing";
import { professionalLimit } from "@/lib/plans";

export const dynamic = "force-dynamic";

export default async function SchedulePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = (await searchParams).data;
  const initialDate = Array.isArray(raw) ? raw[0] : raw;
  const org = await getCurrentOrg();
  const [initial, sales, billing] = org && isSupabaseConfigured
    ? await Promise.all([getScheduleData(org.id), getAgendaSales(org.id), getBillingState(org.id)])
    : [undefined, undefined, undefined];
  const limit = professionalLimit(billing?.plan);
  const proPlan = billing?.plan && limit !== null ? { key: billing.plan.key, limit } : undefined;
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Agenda</h1>
        <p className="text-sm text-slate-500">Agendamentos por profissional.</p>
      </div>
      {/* Banco (0012) quando disponível; senão a agenda antiga no navegador. Demo mostra exemplos. */}
      <ScheduleBoard demo={!isSupabaseConfigured} storageKey={org?.id} initial={initial} initialDate={initialDate} sales={sales} proPlan={proPlan} />
    </div>
  );
}
