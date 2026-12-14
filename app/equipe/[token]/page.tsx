import { isSupabaseConfigured } from "@/lib/env";
import { DEMO_TOKENS, demoSession, findAccess, orgSegment, staffSeatOk, staffSession } from "@/lib/staff/context";
import { SegmentProvider } from "@/components/i18n/provider";
import { demoOrg } from "@/lib/demo-data";
import { asSegment } from "@/lib/segment";
import { isToken } from "@/lib/staff/secret";
import { demoPortalData, getPortalData, periodDays } from "@/lib/data/staff-portal";
import { StaffLogin, StaffNotice } from "@/components/staff/staff-login";
import { StaffPortal } from "@/components/staff/staff-portal";

export const dynamic = "force-dynamic";

export default async function StaffPage({ params, searchParams }: {
  params: Promise<{ token: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { token } = await params;
  const sp = await searchParams;
  const days = periodDays(Array.isArray(sp.p) ? sp.p[0] : sp.p);

  // Sem Supabase: área de exemplo com dois links fixos.
  if (!isSupabaseConfigured) {
    const role = DEMO_TOKENS[token];
    if (!role) return <StaffNotice title="Link não encontrado" body="Confira o link que a clínica enviou." />;
    const active = await demoSession(token);
    if (!active) {
      return <StaffLogin token={token} name={role === "secretary" ? "Fernanda" : "Dra. Sofia"} orgName="Clínica Demo" orgLogo={null}
        roleLabel={role === "secretary" ? "Recepção" : "Profissional"} hint="Demonstração: use o código 123456." />;
    }
    return <SegmentProvider segment={asSegment(demoOrg.segment)}><StaffPortal data={demoPortalData(token, active, days)} /></SegmentProvider>;
  }

  if (!isToken(token)) return <StaffNotice title="Link não encontrado" body="Confira o link que a clínica enviou." />;
  const ctx = await staffSession(token);
  if (ctx) {
    const [data, segment] = await Promise.all([getPortalData(ctx, token, days), orgSegment(ctx.org.id)]);
    return <SegmentProvider segment={segment}><StaffPortal data={data} /></SegmentProvider>;
  }

  const found = await findAccess(token);
  if (!found) return <StaffNotice title="Link não encontrado" body="Confira o link que a clínica enviou ou peça um novo." />;
  if (!found.access.active) return <StaffNotice title="Acesso pausado" body="Este acesso foi pausado pela clínica. Fale com o responsável." />;
  if (!(await staffSeatOk(found.org.id, found.access.id))) return <StaffNotice title="Acesso indisponível" body="A área da equipe está pausada nesta clínica. Fale com o responsável." />;
  const roleLabel = found.access.role === "secretary" ? "Recepção" : `Profissional${found.professionalName ? ` · ${found.professionalName}` : ""}`;
  return <StaffLogin token={token} name={found.access.name} orgName={found.org.name} orgLogo={found.org.logo} roleLabel={roleLabel} />;
}
