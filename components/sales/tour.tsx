"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Pause, Play, X } from "lucide-react";
import { RULE_META, STEP_LABEL } from "@/lib/sales/config";
import { brl, num, stepOf, type Model } from "@/lib/sales/engine";
import type { OfferKind } from "@/lib/sales/types";
import type { BoardHandle } from "./board";
import { useI18n } from "@/components/i18n/provider";
import type { AppDict } from "@/lib/i18n/app";
import { useSegText } from "@/components/i18n/provider";

// Tour do ecossistema: o fundo fica desfocado, o bloco da vez fica em destaque
// e um cartão explica como ele funciona. A pessoa segue, volta, deixa passar
// sozinho ou sai quando quiser.

interface Step { id?: string; sel?: string; cam?: string; title: string; kicker?: string; body: string[] }

const AUTO_MS = 9000;
const PAD = 12;
const REDUCED = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export function tourSteps(model: Model, funnelId: string, T: AppDict["ecoFocus"], w: (t: string) => string = (t) => t): Step[] {
  const f = model.byId.get(funnelId) ?? model.funnels[0];
  if (!f) return [];
  const c = f.id;
  const name = f.name.replace(/^Funil\s+/i, "");
  const entry = stepOf(f, "entry");
  const kinds = (["up", "ds1", "ds2"] as OfferKind[]).filter((k) => stepOf(f, k));
  const src = model.topSources.get(f.id) ?? [];
  const named = src.filter((x) => !/^sem origem$/i.test(x.trim()));
  const r = model.rules;
  const to = f.bridgeTo ? model.byId.get(f.bridgeTo) : undefined;
  const offerLine = (k: OfferKind) => { const st = stepOf(f, k)!; return `${st.procedure}: ${brl(st.price)}, ${num(st.minutes)} min, margem de ${brl(st.price - st.cost)}.`; };
  const steps: Step[] = [
    {
      title: "Como funciona o seu ecossistema",
      body: [
        w("Cada faixa colorida é um funil de vendas: um caminho que a paciente percorre dentro da clínica, da primeira consulta até virar paciente de casa."),
        `Ela entra por uma porta, recebe as ofertas na ordem certa e, quando diz não, o sistema não esquece dela: guarda o motivo, espera o momento e chama de novo.`,
        `Vamos passar bloco por bloco pelo funil ${name}. Use Seguir e Voltar, ou toque em Assistir para o tour andar sozinho.`,
      ],
    },
  ];
  if (src.length) steps.push({
    id: `${c}:src:${src[0]}`, kicker: "Origem", title: w("De onde vêm as pacientes"),
    body: [
      named.length
        ? `Os círculos da esquerda são os canais que trazem gente para este funil: ${named.join(", ")}.`
        : w("Os círculos da esquerda mostram os canais que trazem gente para este funil. Este ainda não tem origem registrada: quando as pacientes chegarem pelo Instagram, Google, indicação ou WhatsApp, cada canal ganha o seu círculo aqui."),
      w("O número embaixo de cada um é quantas pacientes chegaram por ali no período escolhido. Os canais pagos, como Google e Facebook, levam a moedinha R$."),
      "Quando alguém chega hoje, uma bolinha com as iniciais dela anda pela linha até a porta de entrada.",
    ],
  });
  if (entry) steps.push({
    id: `${c}:entry`, kicker: "Porta de entrada", title: entry.procedure,
    body: [
      `É o primeiro procedimento do funil, o mais fácil de dizer sim: ${brl(entry.price)}, ${num(entry.minutes)} min, margem de ${brl(entry.price - entry.cost)}.`,
      w("O número grande são as entradas no período e, ao lado, quantas pacientes voltaram. A linha fina mostra o movimento dia a dia e as bolinhas são as últimas pacientes."),
      "Toque no card para ver quem entrou, mudar preço e tempo e marcar as ofertas feitas na consulta.",
    ],
  });
  kinds.forEach((k, i) => {
    const last = i === kinds.length - 1;
    steps.push({
      id: `${c}:${k}`, kicker: STEP_LABEL[k], title: stepOf(f, k)!.procedure,
      body: k === "up" ? [
        `A primeira oferta, feita para quem já está na cadeira. ${offerLine(k)}`,
        "O anel mostra quantas aceitaram de quantas receberam a oferta.",
        `Linha verde para baixo: aceitou e vai para o pós-procedimento. Linha vermelha para a direita: disse não e ${last ? "vai para o Motivo do não" : "recebe a próxima oferta, mais leve"}.`,
        "Se esta for a etapa onde mais gente para, o card fica laranja com o selo Gargalo.",
      ] : [
        `Quem recusou a oferta anterior recebe uma opção menor e mais em conta, para ninguém sair sem alternativa. ${offerLine(k)}`,
        "Funciona igual ao upsell: o anel mostra o aceite, a linha verde leva quem fechou e a vermelha leva quem recusou de novo.",
        last ? "É a última oferta. Quem disser não aqui vai para o Motivo do não. Se quase ninguém aceita, vale trocar o procedimento ou o preço no editor do funil." : "Quem recusar aqui ainda recebe mais uma opção.",
      ],
    });
  });
  steps.push(
    {
      id: `${c}:reason`, kicker: "Motivo do não", title: "Por que disseram não",
      body: [
        "Toda recusa ganha um motivo: vai pensar, preço, medo ou dor, tempo, família ou parceiro, já faz em outro lugar.",
        "As barras mostram os motivos mais comuns no período. É aqui que a clínica descobre o que ajustar: o preço, a forma de explicar ou a condição de pagamento.",
      ],
    },
    {
      id: `${c}:tag`, kicker: "Etiqueta", title: "#reaquecer",
      body: [
        "Quem recusou todas as ofertas recebe a etiqueta #reaquecer. Ela não fica esquecida numa lista: entra na fila para ser chamada de novo no momento certo.",
        w("O número mostra quantas pacientes estão com a etiqueta agora."),
      ],
    },
    {
      id: `${c}:wait`, kicker: "Espera", title: `${num(r.reheat.waitDays)} dias de espera`,
      body: [
        w(`O relógio segura o contato por ${num(r.reheat.waitDays)} dias. É o tempo para a paciente pensar sem se sentir pressionada.`),
        "Você muda esse prazo nas regras de follow-up, no primeiro botão das ferramentas do quadro.",
      ],
    },
    {
      id: `${c}:reheat`, kicker: "Follow-up", title: RULE_META.reheat.name,
      body: [
        "Passada a espera, a equipe manda esta mensagem pelo WhatsApp com um antes e depois e uma condição especial. O D+ mostra quantos dias depois ela sai.",
        w("Embaixo: quantas mensagens foram enviadas e quantas pacientes voltaram. A linha laranja leva quem voltou direto para a oferta."),
        w("A mensagem aparece pronta, com o nome da paciente, na aba Follow-up."),
      ],
    },
    {
      id: `${c}:posfu`, kicker: "Follow-up", title: RULE_META.posfu.name,
      body: [
        `Quem fechou qualquer oferta recebe uma mensagem ${num(r.posfu.waitDays)} dias depois perguntando como está.`,
        w("Cuida da paciente, traz foto do resultado para o médico acompanhar e deixa a porta aberta para o retorno."),
      ],
    },
    {
      id: `${c}:ret`, kicker: "Retorno", title: w("A paciente volta"),
      body: [
        w(`Fecha o ciclo: passado o prazo do funil (${num(f.returnDays)} dias), a paciente recebe o convite de retorno e volta para a porta de entrada.`),
        w("Retorno é a venda mais barata da clínica, porque a paciente já confia. O card mostra quantas voltaram e quanto isso faturou."),
      ],
    },
  );
  if (to) steps.push({
    id: `${c}:bridge`, kicker: "Ponte", title: `Ponte para ${to.name.replace(/^Funil\s+/i, "")}`,
    body: [
      w("Quem já é paciente deste funil é avaliada para o funil vizinho na própria consulta."),
      w("A linha colorida leva até a porta de entrada do outro funil. É assim que a paciente de um procedimento vira paciente de vários."),
    ],
  });
  if (model.plan.enabled) steps.push({
    id: "plan", kicker: "Plano", title: model.plan.name,
    body: [
      `Quem volta sempre é convidada para o plano mensal de ${brl(model.plan.price)}.`,
      "O card mostra as assinantes ativas e a receita fixa por mês, o dinheiro que entra antes mesmo do mês começar.",
    ],
  });
  steps.push(
    {
      id: `${c}:score`, kicker: "Placar", title: "O placar do funil",
      body: [
        w("O resumo do funil no período escolhido: faturamento, lucro por hora de cadeira, ticket por paciente e o gargalo, a etapa onde mais gente para."),
        "Troque o período no topo (Hoje, 7 dias, 30 dias, 12 meses) e o placar e todos os cards acompanham.",
      ],
    },
    {
      sel: `[data-lane-focus="${c}"]`, cam: `lane:${c}`, kicker: T.tour.focusKicker, title: T.tour.focusTitle,
      body: [...T.tour.focusBody],
    },
    {
      sel: '[data-tour="tools"]', kicker: "Ferramentas", title: "Ferramentas do quadro",
      body: [
        "De cima para baixo: regras de follow-up (ligar, desligar e editar as mensagens), novo funil a partir de um modelo, organizar os cards, desfazer e o ponto de interrogação, que abre este tour de novo.",
        "Você pode arrastar qualquer card para onde quiser. Arraste o fundo para andar pelo quadro e use Ctrl e a roda do mouse, ou a pinça, para o zoom.",
      ],
    },
    {
      sel: '[data-tour="hud"]', kicker: T.tour.hudKicker, title: T.tour.hudTitle,
      body: [...T.tour.hudBody],
    },
    {
      title: "Pronto, esse é o seu ecossistema",
      body: [
        w("Toque em qualquer card para ver as pacientes, os números e editar."),
        "Os outros funis funcionam do mesmo jeito. Para ver este tour de novo, use o botão Como funciona.",
      ],
    },
  );
  return steps;
}

type R = { x: number; y: number; w: number; h: number };

export function EcoTour({ model, funnelId, board, onClose }: {
  model: Model;
  funnelId: string;
  board: React.RefObject<BoardHandle | null>;
  onClose: () => void;
}) {
  const { w } = useSegText();
  const { t } = useI18n();
  const [steps] = useState(() => tourSteps(model, funnelId, t.ecoFocus, w));
  const [i, setI] = useState(0);
  const [auto, setAuto] = useState(false);
  const [hole, setHole] = useState<R | null>(null);
  const [vp, setVp] = useState({ w: 1200, h: 800 });
  const card = useRef<HTMLDivElement>(null);
  const [ch, setCh] = useState(280);
  const st = steps[i];
  const last = i === steps.length - 1;

  const next = useCallback(() => { if (last) onClose(); else setI((x) => Math.min(steps.length - 1, x + 1)); }, [last, onClose, steps.length]);
  const back = useCallback(() => setI((x) => Math.max(0, x - 1)), []);

  // o quadro aparece inteiro na tela e a câmera vai até o bloco da vez
  useEffect(() => {
    document.querySelector('[data-tour="board"]')?.scrollIntoView({ block: innerWidth < 640 ? "start" : "center", behavior: REDUCED ? "auto" : "smooth" });
  }, []);
  useEffect(() => { const to = st?.id ?? st?.cam; if (to) board.current?.focus(to); }, [st, board]);

  // segue o bloco enquanto a câmera anda (e se a tela rolar ou mudar de tamanho)
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      setVp((v) => (v.w === innerWidth && v.h === innerHeight ? v : { w: innerWidth, h: innerHeight }));
      const el = st?.id ? document.querySelector(`[data-node="${st.id}"]`) : st?.sel ? document.querySelector(st.sel) : null;
      const r = el?.getBoundingClientRect();
      setHole((h) => {
        if (!r) return null;
        const n = { x: r.left - PAD, y: r.top - PAD, w: r.width + PAD * 2, h: r.height + PAD * 2 };
        return h && Math.abs(h.x - n.x) < 0.5 && Math.abs(h.y - n.y) < 0.5 && Math.abs(h.w - n.w) < 0.5 && Math.abs(h.h - n.h) < 0.5 ? h : n;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [st]);

  useLayoutEffect(() => { if (card.current) setCh(card.current.offsetHeight); }, [i, vp.w]);

  // teclado: setas, Enter e Esc
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); onClose(); }
      else if (e.key === "ArrowRight" || e.key === "Enter") { e.preventDefault(); setAuto(false); next(); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); setAuto(false); back(); }
    };
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, [next, back, onClose]);

  // Assistir: passa sozinho, um bloco a cada 9 s
  useEffect(() => {
    if (!auto) return;
    const t = setTimeout(() => { if (last) setAuto(false); else next(); }, AUTO_MS);
    return () => clearTimeout(t);
  }, [auto, i, last, next]);

  if (!st) return null;
  const mobile = vp.w < 640;
  const W = Math.min(380, vp.w - 24);
  let pos: React.CSSProperties;
  if (mobile) pos = { left: 12, right: 12, bottom: 12 };
  else if (!hole) pos = { left: (vp.w - W) / 2, top: Math.max(16, (vp.h - ch) / 2), width: W };
  else {
    const gap = 16;
    const below = vp.h - (hole.y + hole.h), above = hole.y, right = vp.w - (hole.x + hole.w), left = hole.x;
    let x: number, y: number;
    if (below >= ch + gap) { x = hole.x + hole.w / 2 - W / 2; y = hole.y + hole.h + gap; }
    else if (above >= ch + gap) { x = hole.x + hole.w / 2 - W / 2; y = hole.y - ch - gap; }
    else if (right >= W + gap) { x = hole.x + hole.w + gap; y = hole.y + hole.h / 2 - ch / 2; }
    else if (left >= W + gap) { x = hole.x - W - gap; y = hole.y + hole.h / 2 - ch / 2; }
    else { x = vp.w - W - 16; y = vp.h - ch - 16; }
    pos = { left: Math.min(vp.w - W - 12, Math.max(12, x)), top: Math.min(vp.h - ch - 12, Math.max(12, y)), width: W };
  }

  const veil = "fixed bg-slate-900/40 backdrop-blur-[3px]";
  const h = hole;
  return createPortal(
    <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label="Como funciona o ecossistema">
      {h ? (
        <>
          <div className={veil} style={{ left: 0, top: 0, right: 0, height: Math.max(0, h.y) }} />
          <div className={veil} style={{ left: 0, top: h.y + h.h, right: 0, bottom: 0 }} />
          <div className={veil} style={{ left: 0, top: Math.max(0, h.y), width: Math.max(0, h.x), height: h.h }} />
          <div className={veil} style={{ left: h.x + h.w, top: Math.max(0, h.y), right: 0, height: h.h }} />
          <div className="pointer-events-none fixed rounded-2xl ring-2 ring-white shadow-[0_0_0_6px_rgba(45,212,191,.35),0_20px_60px_rgba(15,23,42,.35)] transition-all duration-200"
            style={{ left: h.x, top: h.y, width: h.w, height: h.h }} />
        </>
      ) : <div className={`${veil} inset-0`} />}

      <div ref={card} className="fixed rounded-3xl border border-white/70 bg-white/95 p-5 shadow-2xl backdrop-blur-xl" style={pos} aria-live="polite">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-teal-700">{st.kicker ?? "Ecossistema"} · {i + 1} de {steps.length}</p>
            <h3 className="mt-1 text-lg font-semibold leading-snug text-slate-900">{st.title}</h3>
          </div>
          <button type="button" onClick={onClose} className="flex h-9 w-9 flex-none items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100" aria-label="Sair do tour">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-2 max-h-[28vh] space-y-2 sm:max-h-[38vh] overflow-y-auto text-[14px] leading-relaxed text-slate-700">
          {st.body.map((p, k) => <p key={k}>{p}</p>)}
        </div>

        <div className="mt-4 flex gap-1" aria-hidden="true">
          {steps.map((_, k) => (
            <span key={k} className="relative h-1 flex-1 overflow-hidden rounded-full bg-slate-200">
              {k < i && <span className="absolute inset-0 bg-teal-500" />}
              {k === i && <span key={`${i}:${auto}`} className="absolute inset-y-0 left-0 bg-teal-500"
                style={auto && !REDUCED ? { width: 0, animation: `tour-fill ${AUTO_MS}ms linear forwards` } : { width: "100%" }} />}
            </span>
          ))}
        </div>

        <div className="mt-4 flex items-center gap-2">
          <button type="button" onClick={() => { setAuto(false); back(); }} disabled={i === 0}
            className="flex h-10 items-center gap-1 rounded-xl px-3 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50 disabled:opacity-40">
            <ChevronLeft className="h-4 w-4" />Voltar
          </button>
          <button type="button" onClick={() => setAuto((a) => !a)} aria-pressed={auto}
            className="flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50">
            {auto ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}{auto ? "Pausar" : "Assistir"}
          </button>
          <button type="button" onClick={() => { setAuto(false); next(); }} autoFocus
            className="ml-auto flex h-10 items-center gap-1 rounded-xl bg-teal-600 px-4 text-sm font-semibold text-white hover:bg-teal-700">
            {last ? "Concluir" : i === 0 ? "Começar" : "Seguir"}{!last && <ChevronRight className="h-4 w-4" />}
          </button>
        </div>
      </div>
      <style>{"@keyframes tour-fill{from{width:0}to{width:100%}}"}</style>
    </div>,
    document.body,
  );
}
