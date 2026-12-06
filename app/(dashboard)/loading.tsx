// Esqueleto mostrado na hora em que se troca de página no painel, enquanto os
// dados da próxima tela chegam. A barra lateral e o topo continuam na tela.
import { LoadingLabel } from "@/components/i18n/loading-label";

// Fica estático de propósito (aparece na hora do clique); o texto para leitor
// de tela vem da língua já carregada pelo layout.
export default function Loading() {
  return (
    <div role="status" aria-live="polite" className="animate-pulse">
      <LoadingLabel />
      <div className="h-7 w-48 rounded-lg bg-slate-100" />
      <div className="mt-2 h-4 w-72 max-w-full rounded-md bg-slate-100/80" />
      <div className="mt-7 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-24 rounded-2xl bg-slate-100" />
        ))}
      </div>
      <div className="mt-5 h-72 rounded-2xl bg-slate-100/80" />
      <div className="mt-5 space-y-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-12 rounded-xl bg-slate-100/70" />
        ))}
      </div>
    </div>
  );
}
