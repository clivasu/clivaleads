"use client";

import { useState } from "react";
import { FileDown, Loader2 } from "lucide-react";

// Baixa o relatório completo do funil em PDF (versão salva do funil).
export function ReportButton({ flowId }: { flowId: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const download = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/flows/${encodeURIComponent(flowId)}/relatorio`, { cache: "no-store" });
      if (!res.ok) throw new Error((await res.text().catch(() => "")) || "Não foi possível gerar o relatório.");
      const blob = await res.blob();
      const name = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? "relatorio-funil.pdf";
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
    } catch (e) {
      setError(e instanceof Error && e.message.length < 160 ? e.message : "Não foi possível gerar o relatório. Tente de novo.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={download}
        disabled={busy}
        title="PDF com o mapa do funil, saída e conversão por etapa, e cada pessoa com respostas e link para WhatsApp e e-mail. Usa a versão salva do funil."
        className="flex items-center gap-2 rounded-lg border bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-60"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
        {busy ? "Gerando PDF…" : "Relatório em PDF"}
      </button>
      {error && (
        <p role="alert" className="absolute left-0 top-full mt-1 w-64 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs text-rose-700 shadow">{error}</p>
      )}
    </div>
  );
}
