import { createElement } from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import { getCurrentOrg } from "@/lib/data/org";
import { isSupabaseConfigured } from "@/lib/env";
import { loadFlowReport } from "@/lib/data/flow-report";
import { FlowReportDocument } from "@/components/report/flow-report-pdf";

// Relatório completo do funil em PDF (só membros da clínica dona do funil).
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PRIVATE = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" };

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (isSupabaseConfigured && !UUID.test(id)) return new Response("Funil não encontrado.", { status: 404, headers: PRIVATE });
  const org = await getCurrentOrg();
  if (!org) return new Response("Entre na sua conta para baixar o relatório.", { status: 401, headers: PRIVATE });

  const data = await loadFlowReport(id, org.id);
  if (!data) return new Response("Funil não encontrado.", { status: 404, headers: PRIVATE });

  const pdf = await renderToBuffer(createElement(FlowReportDocument, { report: data.report, accent: data.accent }) as Parameters<typeof renderToBuffer>[0]);
  return new Response(new Uint8Array(pdf), {
    headers: {
      ...PRIVATE,
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${data.fileName}"`,
    },
  });
}
