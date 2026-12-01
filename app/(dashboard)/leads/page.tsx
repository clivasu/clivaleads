import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getCurrentOrg } from "@/lib/data/org";
import { LEADS_PAGE_SIZE, listLeadsPage } from "@/lib/data/leads";
import { Card, CardContent } from "@/components/ui/card";
import { LeadsTable } from "@/components/leads/leads-table";
import { NewLeadButton } from "@/components/leads/new-lead-button";
import { getBookingOptions } from "@/lib/data/booking";
import { LeadPeriodFilter } from "@/components/leads/lead-period-filter";
import { leadsQuery, resolveLeadPeriod } from "@/lib/leads-period";

export const dynamic = "force-dynamic";

export default async function LeadsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const org = await getCurrentOrg();
  if (!org) redirect("/login");
  const sp = await searchParams;
  const raw = sp.pagina;
  const page = Math.max(1, Number.parseInt(Array.isArray(raw) ? raw[0] : raw ?? "1", 10) || 1);
  const period = resolveLeadPeriod(sp);
  // Somente leads que deixaram contato (nome, telefone ou e-mail), paginados e filtrados no banco.
  const [{ rows: leads, total }, opts] = await Promise.all([
    listLeadsPage(org.id, page, LEADS_PAGE_SIZE, { from: period.from, to: period.to }),
    getBookingOptions(org.id),
  ]);
  const href = (p: number) => {
    const q = leadsQuery({ periodo: period.key, de: period.de, ate: period.ate, pagina: p });
    return q ? `/leads?${q}` : "/leads";
  };
  const pages = Math.max(1, Math.ceil(total / LEADS_PAGE_SIZE));
  const first = total === 0 ? 0 : (page - 1) * LEADS_PAGE_SIZE + 1;
  const last = Math.min(total, page * LEADS_PAGE_SIZE);

  return (
    <div>
      <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Leads</h1>
          <p className="text-sm text-slate-500">
            {total.toLocaleString("pt-BR")} contato{total === 1 ? "" : "s"} capturado{total === 1 ? "" : "s"}
            {period.key !== "todos" && <> · <span className="font-medium text-slate-700">{period.label}</span></>} · abra para ver o diagnóstico.
          </p>
        </div>
        <NewLeadButton procedures={opts.procedures.map((p) => p.name)} />
      </header>

      <div className="mb-4">
        <LeadPeriodFilter key={`${period.key}-${period.de}-${period.ate}`} current={period.key} de={period.de} ate={period.ate} />
      </div>

      <Card>
        <CardContent className="p-0">
          <LeadsTable key={`${page}-${period.key}-${period.de}-${period.ate}`} leads={leads}
            emptyText={period.key !== "todos" ? `Nenhum lead nesse período (${period.label}). Troque o período acima.` : undefined} />
        </CardContent>
      </Card>

      {pages > 1 && (
        <nav className="mt-4 flex items-center justify-between text-sm text-slate-500" aria-label="Paginação">
          <span>{first.toLocaleString("pt-BR")}–{last.toLocaleString("pt-BR")} de {total.toLocaleString("pt-BR")}</span>
          <div className="flex items-center gap-2">
            {page > 1 ? (
              <Link href={href(page - 1)} className="flex items-center gap-1 rounded-lg border bg-white px-3 py-1.5 font-medium text-slate-600 hover:bg-slate-50"><ChevronLeft className="h-4 w-4" /> Anterior</Link>
            ) : <span className="flex items-center gap-1 rounded-lg border px-3 py-1.5 text-slate-300"><ChevronLeft className="h-4 w-4" /> Anterior</span>}
            <span>Página {page} de {pages}</span>
            {page < pages ? (
              <Link href={href(page + 1)} className="flex items-center gap-1 rounded-lg border bg-white px-3 py-1.5 font-medium text-slate-600 hover:bg-slate-50">Próxima <ChevronRight className="h-4 w-4" /></Link>
            ) : <span className="flex items-center gap-1 rounded-lg border px-3 py-1.5 text-slate-300">Próxima <ChevronRight className="h-4 w-4" /></span>}
          </div>
        </nav>
      )}
    </div>
  );
}
