import { redirect } from "next/navigation";
import { SalesApp } from "@/components/sales/sales-app";
import { getCurrentOrg } from "@/lib/data/org";
import { getSalesData } from "@/lib/data/sales";

export const dynamic = "force-dynamic";

export default async function SalesPage() {
  const org = await getCurrentOrg();
  if (!org) redirect("/login");
  const data = await getSalesData(org.id, org.name);
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Ecossistema de vendas</h1>
        <p className="text-sm text-slate-500">Funis ligados, regras de follow-up, painel do dono e apresentação do mês.</p>
      </div>
      <SalesApp data={data} storageKey={org.id} />
    </div>
  );
}
