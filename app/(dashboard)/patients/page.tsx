import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, ChevronLeft, ChevronRight, MessageCircle, Plus } from "lucide-react";
import { getCurrentOrg } from "@/lib/data/org";
import { loadPatientInsights, PATIENTS_PAGE } from "@/lib/data/patients";
import { ageFrom, formatCpf, formatPhone } from "@/lib/patients";
import {
  applyPatientFilters, baseFilter, computeInsights, countBySituation, parsePatientFilters, patientMessage, patientsQuery,
  relativeDays, SITUATIONS, type Situation,
} from "@/lib/patient-insights";
import { buildWhatsappUrl } from "@/lib/whatsapp";
import { PatientFilters } from "@/components/patients/patient-filters";
import { asSegment, segText } from "@/lib/segment";

export const dynamic = "force-dynamic";

const dt = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric", timeZone: "America/Sao_Paulo" });
const brl = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

const SIT_BADGE: Record<Situation, string> = {
  agendado: "bg-emerald-50 text-emerald-700",
  ativo: "bg-sky-50 text-sky-700",
  sumido: "bg-amber-50 text-amber-700",
  sem_resposta: "bg-rose-50 text-rose-700",
  nunca: "bg-slate-100 text-slate-600",
};
const SIT_LABEL = Object.fromEntries(SITUATIONS.map((s) => [s.key, s.label])) as Record<Situation, string>;

export default async function PatientsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const org = await getCurrentOrg();
  const segment = asSegment(org?.segment);
  const w = (t: string) => segText(t, segment);
  if (!org) redirect("/login");
  const sp = await searchParams;
  const filters = parsePatientFilters(sp);
  const pageRaw = Array.isArray(sp.pagina) ? sp.pagina[0] : sp.pagina;

  const { patients, appts, truncated, demo } = await loadPatientInsights(org.id);
  const all = computeInsights(patients, appts, { awayDays: filters.sem });
  const counts = countBySituation(baseFilter(all, filters));
  const list = applyPatientFilters(all, filters);
  const pages = Math.max(1, Math.ceil(list.length / PATIENTS_PAGE));
  const page = Math.min(pages, Math.max(1, Number(pageRaw) || 1));
  const rows = list.slice((page - 1) * PATIENTS_PAGE, page * PATIENTS_PAGE);
  const link = (p: number) => { const q = patientsQuery({ ...filters, pagina: p }); return q ? `/patients?${q}` : "/patients"; };
  const filtered = list.length !== all.length;

  return (
    <div>
      <header className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{w("Pacientes")}</h1>
          <p className="text-sm text-slate-500">
            {filtered
              ? <>{list.length.toLocaleString("pt-BR")} de {all.length.toLocaleString("pt-BR")} {w("pacientes")} nesse filtro</>
              : <>{all.length.toLocaleString("pt-BR")} {w(all.length === 1 ? "paciente" : "pacientes")}</>}
            {" "}· ficha completa, anamnese e histórico de atendimentos.
          </p>
        </div>
        <Link href="/patients/new" className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-600">
          <Plus className="h-4 w-4" /> {w("Novo paciente")}
        </Link>
      </header>

      {truncated && <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-700">A clínica tem mais registros do que a lista consegue analisar de uma vez. Os números podem estar incompletos.</p>}

      <PatientFilters key={patientsQuery(filters)} filters={filters} counts={counts} />

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-xs uppercase tracking-wide text-slate-400">
              <th className="px-5 py-3 font-medium">{w("Paciente")}</th>
              <th className="px-5 py-3 font-medium">Contato</th>
              <th className="px-5 py-3 font-medium">Atendimentos</th>
              <th className="px-5 py-3 font-medium">Último</th>
              <th className="px-5 py-3 font-medium">Próximo</th>
              <th className="px-5 py-3 font-medium">Histórico</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => {
              const age = ageFrom(p.birth_date);
              const faltas = p.missed + p.cancelled;
              return (
                <tr key={p.id} className="border-b align-top transition-colors last:border-0 hover:bg-slate-50">
                  <td className="min-w-[200px] px-5 py-3">
                    <Link href={demo ? "#" : `/patients/${p.id}`} className="block">
                      <span className="flex items-center gap-1.5 font-semibold text-slate-900">
                        {p.name}
                        {p.alerts.length > 0 && <span title={p.alerts.join(" · ")} className="inline-flex items-center gap-0.5 rounded-full bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-600"><AlertTriangle className="h-3 w-3" /> {p.alerts.length}</span>}
                      </span>
                      <span className={`mt-1 inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${SIT_BADGE[p.situation]}`}>{SIT_LABEL[p.situation]}</span>
                      <span className="block text-xs text-slate-400">
                        {[age !== null ? `${age} anos` : null, p.cpf ? `CPF ${formatCpf(p.cpf)}` : null, p.source ? `veio por ${p.source}` : null].filter(Boolean).join(" · ")}
                      </span>
                    </Link>
                  </td>
                  <td className="whitespace-nowrap px-5 py-3">
                    {p.phone ? (
                      <div className="flex flex-col items-start gap-1">
                        <span className="text-slate-600">{formatPhone(p.phone)}</span>
                        <a
                          href={buildWhatsappUrl(p.phone, patientMessage(p, org.name))}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-600"
                          title={w("Abre o WhatsApp com uma mensagem pronta para a situação do paciente")}
                        >
                          <MessageCircle className="h-3.5 w-3.5" /> Chamar
                        </a>
                      </div>
                    ) : <span className="text-slate-400">—</span>}
                    {p.email && <span className="mt-1 block max-w-[180px] truncate text-xs text-slate-400" title={p.email}>{p.email}</span>}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3">
                    <span className="font-semibold text-slate-900">{p.visits}</span>
                    <span className="text-slate-500"> {p.visits === 1 ? "vez" : "vezes"}</span>
                    <span className="block text-xs text-slate-400">
                      em {p.days} dia{p.days === 1 ? "" : "s"}
                      {p.avg_gap_days !== null && <> · volta a cada ~{p.avg_gap_days} dias</>}
                    </span>
                    {faltas > 0 && (
                      <span className="block text-xs text-rose-500">
                        {[p.missed ? `${p.missed} falta${p.missed === 1 ? "" : "s"}` : null, p.cancelled ? `${p.cancelled} cancelado${p.cancelled === 1 ? "" : "s"}` : null].filter(Boolean).join(" · ")}
                      </span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 text-slate-500">
                    {p.last_visit ? (
                      <>
                        {dt(p.last_visit)}
                        <span className={`block text-xs ${p.situation === "sumido" ? "font-medium text-amber-600" : "text-slate-400"}`}>{relativeDays(p.days_since)}</span>
                      </>
                    ) : "—"}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 text-slate-500">{p.next_visit ? <span className="font-medium text-emerald-700">{dt(p.next_visit)}</span> : "—"}</td>
                  <td className="min-w-[170px] px-5 py-3 text-xs text-slate-500">
                    {p.top_procedure ? <span className="block text-slate-700">Mais feito: {p.top_procedure}</span> : <span className="text-slate-400">—</span>}
                    {p.first_visit && <span className="block">1º atendimento {dt(p.first_visit)}</span>}
                    {p.spent_cents > 0 && <span className="block">Total {brl(p.spent_cents)}</span>}
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr><td colSpan={6} className="px-5 py-10 text-center text-slate-400">
                {w(all.length === 0 ? "Nenhum paciente ainda. Eles entram ao agendar na Agenda ou pelo botão Novo paciente." : "Nenhum paciente nesse filtro.")}
              </td></tr>
            )}
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <nav className="mt-4 flex items-center justify-end gap-2 text-sm text-slate-500" aria-label="Paginação">
          {page > 1 && <Link href={link(page - 1)} className="flex items-center gap-1 rounded-lg border bg-white px-3 py-1.5"><ChevronLeft className="h-4 w-4" /> Anterior</Link>}
          <span>Página {page} de {pages}</span>
          {page < pages && <Link href={link(page + 1)} className="flex items-center gap-1 rounded-lg border bg-white px-3 py-1.5">Próxima <ChevronRight className="h-4 w-4" /></Link>}
        </nav>
      )}
    </div>
  );
}
