"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { CircleHelp, History, LayoutGrid, Pause, Play, X } from "lucide-react";
import * as A from "@/lib/actions/sales";
import { ALL_TEMPLATES, RULE_META, bridgePlan } from "@/lib/sales/config";
import { buildModel, dayOfYmd, metrics, period, stepOf, ymdOf, type Ev, type Model, type PeriodKey } from "@/lib/sales/engine";
import { goalView, proView, teamView } from "@/lib/sales/insights";
import type { OfferKind, SalesData, SalesFunnel } from "@/lib/sales/types";
import { AI_COLOR, Board, hudText, type BoardHandle, type Hop } from "./board";
import { Dashboard, DashboardStrip } from "./dashboard";
import { FollowupQueue, RulesList } from "./followup-queue";
import { FunnelEditor, FunnelOnboarding } from "./funnel-editor";
import { Inspector, Panel, type SalesApi } from "./inspector";
import { AiChat, AiChatCtx } from "./ai-chat";
import { layout } from "./layout";
import { Replay } from "./replay";
import { FunnelFocus } from "./focus";
import { EcoTour } from "./tour";
import { useI18n } from "@/components/i18n/provider";
import { DoctorsPanel, GoalEditor, GoalPanel, Section, TeamEditor, TeamPanel, usePersisted } from "./team";
import { useSegText } from "@/components/i18n/provider";

// O painel fica em cima do quadro. A apresentação do mês está guardada (deck.tsx) e volta depois.
type Tab = "quadro" | "followup";
const TABS: { k: Tab; label: string }[] = [
  { k: "quadro", label: "Quadro" },
  { k: "followup", label: "Follow-up" },
];
const PERIODS: { k: PeriodKey; label: string }[] = [
  { k: "hoje", label: "Hoje" },
  { k: "semana", label: "7 dias" },
  { k: "mes", label: "30 dias" },
  { k: "ano", label: "12 meses" },
  { k: "custom", label: "Personalizado" },
];

// Caminho de um evento no quadro, para a bolinha animada do "ao vivo".
// O que a IA do WhatsApp fez sai do card da IA e segue pela seta roxa até o funil.
function hopsFor(model: Model, e: Pick<Ev, "f" | "k" | "n" | "a" | "s" | "to" | "sl">): Hop[] {
  const f = model.byId.get(e.f); if (!f) return [];
  const c = f.id, kinds = (["up", "ds1", "ds2"] as OfferKind[]).filter((k) => stepOf(f, k));
  const at = (k: string) => `${c}:${k}`;
  const byAi = model.ai.on && !!e.sl && model.ai.ids.has(e.sl);
  const fromAi: Hop[] = byAi ? [["ai", at("entry")]] : [];
  const chain = (i: number): Hop[] => { const h: Hop[] = [[at("entry"), at(kinds[0])]]; for (let j = 0; j < i; j++) h.push([at(kinds[j]), at(kinds[j + 1])]); return h; };
  switch (e.k) {
    case "entry": return byAi ? fromAi : [[at(`src:${e.s}`), at("entry")]];
    case "return": return byAi ? fromAi : [[at("ret"), at("entry")]];
    case "direct": { const i = kinds.indexOf(e.n as OfferKind); return i < 0 ? fromAi : [...fromAi, ...chain(i), [at(kinds[i]), at("posfu")]]; }
    case "fu": return e.n === "ia" ? [["ai", at("entry")]] : [];
    case "deal": { // IA fechou: sai do card da IA e, no funil completo, segue até o pacote
      if (!model.ai.on) return [];
      return e.n === "full" && kinds[0] ? [["ai", at("entry")], [at("entry"), at(kinds[0])]] : [["ai", at("entry")]];
    }
    case "reason": return [[at("reason"), at("tag")], [at("tag"), at("wait")]];
    case "bridge": return [[at("ret"), at("bridge")], [at("bridge"), `${e.to}:entry`]];
    case "planjoin": return [[at("ret"), "plan"]];
    case "offer": {
      const i = kinds.indexOf(e.n as OfferKind); if (i < 0) return [];
      const h: Hop[] = [...fromAi, ...chain(i)];
      h.push(e.a ? [at(kinds[i]), at("posfu")] : [at(kinds[i]), kinds[i + 1] ? at(kinds[i + 1]) : at("reason")]);
      return h;
    }
    default: return [];
  }
}

export function SalesApp({ data: initial, storageKey }: { data: SalesData; storageKey: string }) {
  const { w } = useSegText();
  const router = useRouter();
  const { t, tag } = useI18n();
  // Dados do servidor; no modo exemplo as mudanças ficam só na tela.
  const [src, setSrc] = useState(initial);
  const [data, setData] = useState(initial);
  if (src !== initial) { setSrc(initial); setData(initial); }
  const local = data.demo || !data.available;

  const [tab, setTabState] = useState<Tab>("quadro");
  useEffect(() => {
    const read = () => {
      const h = location.hash.slice(1);
      if (TABS.some((t) => t.k === h)) setTabState(h as Tab);
      else if (h === "painel" || h === "apresentacao") setTabState("quadro"); // links antigos
    };
    read();
    addEventListener("hashchange", read);
    return () => removeEventListener("hashchange", read);
  }, []);
  const setTab = useCallback((t: Tab) => {
    setTabState(t);
    history.replaceState(null, "", `#${t}`);
    window.scrollTo({ top: 0 });
  }, []);

  const [pk, setPk] = useState<PeriodKey>("mes");
  const model = useMemo(() => buildModel(data), [data]);
  const [custom, setCustom] = useState<[string, string]>(() => [ymdOf(model.today - 29), ymdOf(model.today)]);
  const p = useMemo(() => {
    const a = dayOfYmd(custom[0]), b = dayOfYmd(custom[1]);
    const ok = Number.isFinite(a) && Number.isFinite(b) && b >= a;
    return period(pk, model.today, ok ? [a, b + 1] : undefined);
  }, [pk, custom, model.today]);
  const m = useMemo(() => metrics(model, p.from, p.to), [model, p.from, p.to]);
  const pv = useMemo(() => (tab === "quadro" && p.prev ? metrics(model, p.prev[0], p.prev[1]) : null), [tab, model, p.prev]);
  const mToday = useMemo(() => metrics(model, model.today, model.today + 1), [model]);

  const nodes = useMemo(() => layout(model).nodes, [model]);
  const [sel, setSel] = useState<string | null>(null);
  const node = sel ? nodes.find((n) => n.id === sel) ?? null : null;
  const [rulesOpen, setRulesOpen] = useState(false);
  const [editor, setEditor] = useState<{ funnel: SalesFunnel | null } | null>(null);
  const [picker, setPicker] = useState(false); // modelos por profissão, pelo + do quadro
  const [teamEd, setTeamEd] = useState(false);
  const [goalEd, setGoalEd] = useState(false);
  const [stripMin, setStripMin] = usePersisted(`${storageKey}:strip-min`, false);
  const ready = !!data.teamReady || local; // equipe, meta e médico do funil (0022)
  const goal = useMemo(() => goalView(model), [model]);
  const tv = useMemo(() => teamView(model, m), [model, m]);
  const pvw = useMemo(() => proView(model, m), [model, m]);
  const [toast, setToast] = useState<string | null>(null);

  /* ------------------------------- ações ------------------------------- */
  const run = useCallback(async (r: Promise<{ ok: boolean; error?: string }>) => {
    const x = await r;
    if (!x.ok) return x.error ?? "Não foi possível salvar.";
    router.refresh();
    return null;
  }, [router]);
  const say = (t: string) => { setToast(t); setTimeout(() => setToast(null), 2600); };

  const api: SalesApi = useMemo(() => {
    if (local) {
      const todayYmd = ymdOf(model.today);
      return {
        saveFunnel: async (f) => {
          setData((d) => ({ ...d, funnels: f.id ? d.funnels.map((x) => (x.id === f.id ? f : x)) : [...d.funnels, { ...f, id: `local-${Date.now()}` }] }));
          return null;
        },
        deleteFunnel: async (id) => {
          setData((d) => {
            const kept = d.offers.some((o) => o.funnelId === id);
            const funnels = kept ? d.funnels.map((x) => (x.id === id ? { ...x, active: false } : x)) : d.funnels.filter((x) => x.id !== id);
            return { ...d, funnels: funnels.map((x) => (x.bridgeTo === id ? { ...x, bridgeTo: null } : x)) };
          });
          return null;
        },
        saveRule: async (r) => { setData((d) => ({ ...d, rules: d.rules.map((x) => (x.rule === r.rule ? r : x)) })); return null; },
        savePlan: async (pl) => { setData((d) => ({ ...d, plan: pl })); return null; },
        addMember: async (patientId, fromFunnelId) => {
          setData((d) => ({ ...d, members: [...d.members, { id: `local-${Date.now()}`, patientId, fromFunnelId, price: d.plan.price, startedAt: todayYmd, endedAt: null }] }));
          return null;
        },
        endMember: async (id) => { setData((d) => ({ ...d, members: d.members.map((x) => (x.id === id ? { ...x, endedAt: todayYmd } : x)) })); return null; },
        logFollowup: async (patientId, patientName, rule, sellerId) => {
          setData((d) => ({ ...d, followups: [...d.followups, { id: `local-${Date.now()}`, patientId, patientName, rule, at: new Date().toISOString(), sellerId: sellerId ?? null }] }));
          return null;
        },
        saveSeller: async (x) => {
          setData((d) => ({ ...d, team: x.id ? (d.team ?? []).map((t) => (t.id === x.id ? x : t)) : [...(d.team ?? []), { ...x, id: `local-${Date.now()}` }] }));
          return null;
        },
        saveGoal: async (g) => { setData((d) => ({ ...d, goal: g })); return null; },
        aiChat: async (id) => data.ai?.convs?.find((c) => c.id === id)?.messages ?? [],
      };
    }
    return {
      saveFunnel: (f) => run(A.saveFunnel({ id: f.id || undefined, name: f.name, code: f.code, color: f.color, returnDays: f.returnDays, bridgeTo: f.bridgeTo, steps: f.steps, ...(data.teamReady ? { professionalId: f.professionalId ?? null } : {}) })),
      deleteFunnel: (id) => run(A.deleteFunnel(id)),
      saveRule: (r) => run(A.saveRule(r)),
      savePlan: (pl) => run(A.savePlan(pl)),
      addMember: (patientId, fromFunnelId) => run(A.addPlanMember({ patientId, fromFunnelId })),
      endMember: (id) => run(A.endPlanMember(id)),
      logFollowup: (patientId, patientName, rule, sellerId) => run(A.logFollowup({ patientId, patientName, rule, sellerId })),
      saveSeller: (x) => run(A.saveSeller({ id: x.id || undefined, name: x.name, kind: x.kind, role: x.role, commissionPct: x.commissionPct, monthlyCost: x.monthlyCost, color: x.color, active: x.active })),
      aiChat: async (id) => { const r = await A.getAiConversation(id); return r.ok ? r.data ?? [] : r.error ?? "erro"; },
      saveGoal: (g) => run(A.saveGoal(g)),
    };
  }, [local, model.today, run, data.teamReady, data.ai?.convs]);

  // Tour: abre sozinho quando a pessoa escolhe um modelo (no funil novo) e pelo botão Como funciona.
  const [tour, setTour] = useState<string | null>(null);
  const [tourFor, setTourFor] = useState<string | null>(null); // nome do funil novo, até ele chegar do servidor
  const [tourAt, setTourAt] = useState<string | null>(null);
  if (tourFor) {
    const f = [...model.funnels].reverse().find((x) => x.name === tourFor);
    if (f) { setTourFor(null); setTourAt(f.id); }
  }
  useEffect(() => {
    if (!tourAt) return;
    const t = setTimeout(() => { setTour(tourAt); setTourAt(null); }, 450); // deixa o quadro montar
    return () => clearTimeout(t);
  }, [tourAt]);

  const applyTemplates = async (keys: string[]) => {
    const firstName = ALL_TEMPLATES.find((t) => keys.includes(t.key))?.f.name;
    if (firstName) setTourFor(firstName);
    if (!local) { const e = await run(A.createTemplateFunnels(keys)); if (e) setTourFor(null); return e; }
    const picked = ALL_TEMPLATES.filter((t) => keys.includes(t.key)), br = bridgePlan(picked.map((t) => t.key));
    const tag = Date.now().toString(36);
    setData((d) => ({
      ...d,
      funnels: [...d.funnels, ...picked.map((t, i) => ({ ...t.f, id: `local-${tag}-${t.key}`, position: d.funnels.length + i, active: true, bridgeTo: br[t.key] ? `local-${tag}-${br[t.key]}` : null }))],
    }));
    return null;
  };

  /* ------------------------------ ao vivo ------------------------------ */
  const board = useRef<BoardHandle>(null);
  const [live, setLive] = useState(true);
  // Reviver o dia: o ao vivo pausa enquanto o dia passa de novo no quadro.
  const [replay, setReplay] = useState(false);
  const liveWas = useRef(true);
  const openTour = () => { setSel(null); setRulesOpen(false); if (replay) closeReplay(); setTour(model.funnels[0]?.id ?? null); };
  const openReplay = () => { liveWas.current = live; setLive(false); setReplay(true); };
  const closeReplay = () => { setReplay(false); setLive(liveWas.current); };
  const replayHops = useCallback((e: Ev) => hopsFor(model, e), [model]);

  // Tela cheia: painel compacto em cima e o quadro inteiro enquadrado embaixo.
  const [full, setFull] = useState(false);
  const fullWas = useRef(full);
  useEffect(() => {
    if (fullWas.current === full) return; // na abertura, o quadro mostra a primeira faixa
    fullWas.current = full;
    const t = requestAnimationFrame(() => requestAnimationFrame(() => board.current?.fit()));
    if (!full) return () => cancelAnimationFrame(t);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { cancelAnimationFrame(t); document.body.style.overflow = prev; };
  }, [full]);
  // Esc sai da tela cheia (quando nenhum painel ou editor está aberto: o Esc fecha ele primeiro).
  // Foco: um ou mais funis em tela cheia (toque no nome da faixa).
  const [focus, setFocus] = useState<string[] | null>(null);
  const openFocus = (id: string) => { setSel(null); setRulesOpen(false); setFocus([id]); };
  const blocking = !!(sel || rulesOpen || editor || picker || teamEd || goalEd || tour || focus);
  useEffect(() => {
    if (!full || blocking) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setFull(false); };
    addEventListener("keydown", k); return () => removeEventListener("keydown", k);
  }, [full, blocking]);
  useEffect(() => {
    if (!picker) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setPicker(false); };
    addEventListener("keydown", k); return () => removeEventListener("keydown", k);
  }, [picker]);
  // Conversa da IA aberta (de qualquer aba): continua atualizando com o ao vivo.
  const [chatId, setChatId] = useState<string | null>(null);
  const chatConv = chatId ? model.ai.convs.find((c) => c.id === chatId) ?? null : null;
  useEffect(() => {
    if (!chatId) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setChatId(null); };
    addEventListener("keydown", k); return () => removeEventListener("keydown", k);
  }, [chatId]);
  const busy = !!(sel || rulesOpen || editor || picker || teamEd || goalEd || tour);
  // Atualiza do servidor a cada 30 s (pausa com painel aberto para não apagar o que está sendo editado).
  useEffect(() => {
    if (!live || local || busy || tab !== "quadro") return;
    const t = setInterval(() => { if (document.visibilityState === "visible") router.refresh(); }, 30000);
    return () => clearInterval(t);
  }, [live, local, busy, tab, router]);

  // Eventos de hoje que chegaram depois da última leitura viram bolinhas no quadro.
  const seen = useRef<Set<string> | null>(null);
  useEffect(() => {
    const sig = (e: Ev) => `${e.p}|${e.k}|${e.n}|${e.f}|${e.a ? 1 : 0}`;
    const todays = [...model.ev, ...model.ai.deals].filter((e) => e.d === model.today);
    if (!seen.current) { seen.current = new Set(todays.map(sig)); return; }
    const fresh = todays.filter((e) => !seen.current!.has(sig(e)));
    fresh.forEach((e) => seen.current!.add(sig(e)));
    if (!live || tab !== "quadro") return;
    fresh.slice(0, 8).forEach((e, i) => {
      const who = model.people.get(e.p);
      setTimeout(() => board.current?.animate(hopsFor(model, e), who?.name ?? "", e.k === "deal" ? AI_COLOR : model.byId.get(e.f)?.color ?? "#0d9488"), i * 700);
    });
  }, [model, live, tab]);

  // Exemplo: pacientes fictícias passando pelo quadro.
  useEffect(() => {
    if (!local || !live || tab !== "quadro" || !model.funnels.length) return;
    const names = [...model.people.values()].map((x) => x.name);
    const t = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      const f = model.funnels[Math.floor(Math.random() * model.funnels.length)];
      const kinds = (["up", "ds1", "ds2"] as OfferKind[]).filter((k) => stepOf(f, k));
      const r = Math.random(), src = model.topSources.get(f.id)?.[0] ?? "";
      const e = r < 0.35 ? { f: f.id, k: "entry" as const, n: "entry", s: src }
        : r < 0.85 ? { f: f.id, k: "offer" as const, n: kinds[Math.floor(Math.random() * kinds.length)] ?? "up", a: Math.random() < 0.4, s: src }
        : f.bridgeTo ? { f: f.id, k: "bridge" as const, n: "bridge", s: src, to: f.bridgeTo } : { f: f.id, k: "planjoin" as const, n: "plan", s: src };
      board.current?.animate(hopsFor(model, e), names[Math.floor(Math.random() * names.length)] ?? "", f.color);
    }, 2600);
    return () => clearInterval(t);
  }, [local, live, tab, model]);

  /* ------------------------------- tela ------------------------------- */
  const noFunnels = !model.funnels.length;

  const boardBlock = (
    <div className={full ? "fixed inset-0 z-[55] flex flex-col gap-3 bg-[#f5f6f7] p-3" : "relative"}
      role={full ? "dialog" : undefined} aria-modal={full || undefined} aria-label={full ? "Ecossistema em tela cheia" : undefined}
    >
      {full && <DashboardStrip model={model} m={m} pv={pv} p={p} compact goal={goal} min={stripMin} onMin={setStripMin} />}
      <div className={full ? "relative min-h-0 flex-1" : "relative"}>
        <Board ref={board} model={model} m={m} periodLabel={p.lab} storageKey={storageKey} selected={sel} live={live} hud={hudText(mToday, t.ecoFocus, tag)}
          canEdit={data.canEdit} onOpen={(id) => { setSel(id); if (id) setRulesOpen(false); }} onRules={() => { setSel(null); setRulesOpen(true); }}
          onNewFunnel={() => setPicker(true)} height={full ? "100%" : "max(520px, calc(100dvh - 300px))"}
          expanded={full} onExpand={() => setFull((v) => !v)} onTour={openTour}
          onFocus={openFocus} onLive={() => { if (replay) closeReplay(); else setLive((v) => !v); }} />
        {replay && <Replay model={model} board={board} hops={replayHops} onClose={closeReplay} />}
        {tour && model.byId.has(tour) && <EcoTour key={tour} model={model} funnelId={tour} board={board} onClose={() => setTour(null)} />}
        {node && (
          <Inspector node={node} model={model} m={m} periodLabel={p.lab} canEdit={data.canEdit || local} api={api} onClose={() => setSel(null)}
            onEditFunnel={(id) => setEditor({ funnel: data.funnels.find((f) => f.id === id) ?? null })} />
        )}
        {rulesOpen && (
          <Panel title={<><b className="text-lg text-slate-900">Regras de follow-up</b><p className="text-sm text-slate-500">8 regras que trabalham sozinhas</p></>} onClose={() => setRulesOpen(false)} wide>
            <RulesList model={model} m={m} canEdit={data.canEdit || local} api={api} />
          </Panel>
        )}
      </div>
    </div>
  );

  return (
    <AiChatCtx.Provider value={setChatId}>
    <div className="space-y-4">
      {!data.available && (
        <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          O ecossistema de vendas ainda está sendo ativado nesta conta. Enquanto isso, você vê uma clínica de exemplo e nada do que mudar aqui é salvo.
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex w-full gap-6 overflow-x-auto border-b border-[var(--shell-line,#e2e5ea)]" role="tablist" aria-label="Visões do ecossistema">
          {TABS.map((t) => (
            <button key={t.k} type="button" role="tab" aria-selected={tab === t.k} onClick={() => setTab(t.k)}
              className={`-mb-px whitespace-nowrap border-b-2 px-0.5 pb-2.5 pt-1 text-sm font-semibold transition-colors ${tab === t.k ? "border-emerald-600 text-emerald-700" : "border-transparent text-slate-500 hover:text-slate-900"}`}>
              {t.label}
            </button>
          ))}
        </div>
        {tab === "quadro" && !noFunnels && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap gap-0.5 rounded-lg border-2 border-[var(--shell-line,#e2e5ea)] bg-white p-0.5" role="group" aria-label="Período">
              {PERIODS.map((x) => (
                <button key={x.k} type="button" aria-pressed={pk === x.k} onClick={() => setPk(x.k)}
                  className={`rounded-md px-3 py-1.5 text-sm font-semibold transition-colors ${pk === x.k ? "bg-emerald-600 text-white" : "text-slate-600 hover:bg-[var(--shell-bg,#f5f6f7)] hover:text-slate-900"}`}>{x.label}</button>
              ))}
            </div>
            {pk === "custom" && (
              <div className="flex items-center gap-1.5 text-sm text-slate-600">
                <input type="date" aria-label="De" value={custom[0]} max={custom[1]} onChange={(e) => setCustom([e.target.value, custom[1]])} className="rounded-lg border-2 border-[var(--shell-line,#e2e5ea)] bg-white px-2 py-1.5" />
                <span>a</span>
                <input type="date" aria-label="Até" value={custom[1]} min={custom[0]} max={ymdOf(model.today)} onChange={(e) => setCustom([custom[0], e.target.value])} className="rounded-lg border-2 border-[var(--shell-line,#e2e5ea)] bg-white px-2 py-1.5" />
              </div>
            )}
            <button type="button" onClick={() => { if (replay) closeReplay(); else setLive((v) => !v); }} aria-pressed={live}
              className="inline-flex items-center gap-1.5 rounded-lg border-2 border-[var(--shell-line,#e2e5ea)] bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-[var(--shell-bg,#f5f6f7)]">
              {live ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}{live ? "Pausar ao vivo" : "Ao vivo"}
            </button>
            <button type="button" onClick={() => (replay ? closeReplay() : openReplay())} aria-pressed={replay}
              className={`inline-flex items-center gap-1.5 rounded-lg border-2 px-3 py-1.5 text-sm font-semibold ${replay ? "border-violet-600 bg-violet-600 text-white" : "border-[var(--shell-line,#e2e5ea)] bg-white text-slate-700 hover:bg-[var(--shell-bg,#f5f6f7)]"}`}>
              <History className="h-4 w-4" />Reviver o dia
            </button>
            <button type="button" onClick={openTour}
              className="inline-flex items-center gap-1.5 rounded-lg border-2 border-[var(--shell-line,#e2e5ea)] bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-[var(--shell-bg,#f5f6f7)]">
              <CircleHelp className="h-4 w-4" />Como funciona
            </button>
          </div>
        )}
      </div>

      {noFunnels && tab !== "followup" ? (
        <FunnelOnboarding canEdit={data.canEdit || local} onTemplates={applyTemplates} onBlank={() => setEditor({ funnel: null })} />
      ) : tab === "quadro" ? (
        <>
          {!full && <DashboardStrip model={model} m={m} pv={pv} p={p} goal={goal} min={stripMin} onMin={setStripMin} />}
          {full ? createPortal(boardBlock, document.body) : boardBlock}
          <div className="space-y-4 pt-2">
            {ready && <GoalPanel g={goal} storageKey={storageKey} canEdit={data.canEdit || local} onEdit={() => setGoalEd(true)} />}
            {ready && (model.team.length > 0 || data.canEdit) && <TeamPanel t={tv} model={model} p={p} storageKey={storageKey} canEdit={data.canEdit || local} onEdit={() => setTeamEd(true)} />}
            <DoctorsPanel v={pvw} model={model} m={m} p={p} storageKey={storageKey} />
            <Section id="funis" storageKey={storageKey} title={w("Funis e pacientes")} icon={<LayoutGrid className="h-5 w-5" />}
              summary="Faturamento por funil, lucro por hora, pontes, retenção, motivos do não e o que fazer agora">
              <Dashboard model={model} m={m} p={p} />
            </Section>
          </div>
        </>
      ) : (
        <>
          <FollowupQueue model={model} api={api} demo={local} onRules={() => { setTab("quadro"); setRulesOpen(true); }} />
          <OffRules model={model} />
        </>
      )}

      {focus && tab === "quadro" && (
        <FunnelFocus model={model} m={m} p={p} pk={pk} onPeriod={setPk} ids={focus} onIds={setFocus} onClose={() => setFocus(null)} />
      )}

      {picker && createPortal(
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-900/40 p-0 sm:items-center sm:p-4" onClick={() => setPicker(false)}>
          <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-t-3xl sm:rounded-3xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Novo funil">
            <FunnelOnboarding canEdit={data.canEdit || local} onClose={() => setPicker(false)} existing={model.funnels.map((f) => f.name)}
              onTemplates={async (keys) => { const e = await applyTemplates(keys); if (!e) { setPicker(false); say(keys.length === 1 ? "Funil criado" : `${keys.length} funis criados`); } return e; }}
              onBlank={() => { setPicker(false); setEditor({ funnel: null }); }} />
          </div>
        </div>,
        document.body,
      )}

      {editor && createPortal(
        <FunnelEditor funnel={editor.funnel} funnels={model.funnels} procedures={data.procedures} pros={ready ? model.pros : []}
          onSave={async (f) => { const e = await api.saveFunnel(f); if (!e) say(f.id ? "Funil salvo" : "Funil criado"); return e; }}
          onDelete={editor.funnel ? async (id) => { const e = await api.deleteFunnel(id); if (!e) { setSel(null); say("Funil excluído"); } return e; } : undefined}
          onClose={() => setEditor(null)} />,
        document.body,
      )}

      {teamEd && <TeamEditor team={data.team ?? []} onSave={async (x) => { const e = await api.saveSeller(x); if (!e) say("Equipe salva"); return e; }} onClose={() => setTeamEd(false)} />}
      {goalEd && <GoalEditor goal={data.goal ?? null} today={model.today} onSave={async (g) => { const e = await api.saveGoal(g); if (!e) say(g ? "Meta salva" : "Meta removida"); return e; }} onClose={() => setGoalEd(false)} />}

      {chatConv && createPortal(
        <aside role="dialog" aria-modal="false" aria-label={t.ecoAi.title}
          className="fixed bottom-3 right-3 top-3 z-[58] flex w-[min(440px,calc(100vw-24px))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl max-md:left-3 max-md:top-auto max-md:max-h-[80%]">
          <div className="flex items-center justify-between gap-3 border-b px-5 py-3">
            <b className="text-base text-slate-900">{t.ecoAi.title}</b>
            <button type="button" onClick={() => setChatId(null)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100" aria-label="Fechar"><X className="h-5 w-5" /></button>
          </div>
          <div className="flex-1 overflow-y-auto px-5 py-4">
            <AiChat key={chatConv.id} conv={chatConv} model={model} load={api.aiChat} live={live && !local} />
          </div>
        </aside>,
        document.body,
      )}
      {toast && createPortal(<div role="status" className="fixed bottom-24 left-1/2 z-[60] -translate-x-1/2 rounded-full bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-lg md:bottom-6">{toast}</div>, document.body)}
    </div>
    </AiChatCtx.Provider>
  );
}

// Lembrete das regras desligadas, abaixo da fila.
function OffRules({ model }: { model: Model }) {
  const off = Object.values(model.rules).filter((r) => !r.enabled);
  if (!off.length) return null;
  return <p className="px-1 text-xs text-slate-500">Regras desligadas, fora da fila: {off.map((r) => RULE_META[r.rule].name).join(", ")}.</p>;
}
