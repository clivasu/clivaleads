import { DEFAULT_PLAN, FUNNEL_TEMPLATES, defaultRules } from "./config";
import { DAY, buildModel, dayOf, metrics, monthOf, monthStart, ymdOf } from "./engine";
import type { AiConv, AiMsg, FollowupLog, PlanMember, SalesAppt, SalesData, SalesFunnel, SalesOffer, SalesPatient, SalesPro, SalesSeller } from "./types";

// Um ano de uma clínica de estética fictícia, no mesmo formato do banco:
// agenda, ofertas marcadas, assinantes do plano e envios de follow-up.
// Semente fixa: os números só mudam de um dia para o outro.

const FNM = ["Ana", "Beatriz", "Camila", "Daniela", "Eduarda", "Fernanda", "Gabriela", "Isabela", "Juliana", "Karina", "Larissa", "Mariana", "Natália", "Olívia", "Patrícia", "Rafaela", "Sabrina", "Tatiane", "Vanessa", "Yasmin", "Aline", "Bruna", "Carolina", "Débora", "Elaine", "Flávia", "Giovana", "Ingrid", "Jéssica", "Letícia", "Marcela", "Priscila", "Renata", "Simone", "Thaís", "Cláudia", "Luana", "Paula", "Raquel", "Sônia", "Lúcia", "Marta", "Carla", "Bianca", "Lorena", "Rita", "Pedro", "Lucas", "Rafael", "Marcos"];
const LNI = "ABCDFGLMNPRSTV";

interface Sim { daily: number; p: [number, number, number]; reasons: [string, number][]; srcW: [string, number][]; ret: { p: number; min: number; max: number }; bridge: number }
const SIM: Record<string, Sim> = {
  pele: { daily: 1.6, p: [0.15, 0.2, 0.33], reasons: [["Vai pensar", 9], ["Medo ou dor", 7], ["Tempo", 5], ["Preço", 3], ["Já faz em outro lugar", 2]], srcW: [["Facebook", 48], ["Instagram", 27], ["Indicação", 25]], ret: { p: 0.5, min: 25, max: 45 }, bridge: 0.11 },
  rejuv: { daily: 0.7, p: [0.3, 0.3, 0.32], reasons: [["Preço", 3], ["Vai pensar", 3], ["Medo ou dor", 2], ["Família ou parceiro", 1]], srcW: [["Facebook", 40], ["Indicação", 40], ["Instagram", 20]], ret: { p: 0.4, min: 110, max: 160 }, bridge: 0.22 },
  corpo: { daily: 1, p: [0.14, 0.24, 0.2], reasons: [["Tempo", 8], ["Preço", 6], ["Vai pensar", 5]], srcW: [["Google", 42], ["Facebook", 33], ["Indicação", 25]], ret: { p: 0.35, min: 18, max: 35 }, bridge: 0.14 },
};
const SM: Record<string, number> = { Facebook: 1, Google: 0.9, Instagram: 1.05, "Indicação": 1.35 };

// Médicos e equipe de vendas do exemplo (secretárias e IA do WhatsApp).
const PROS: SalesPro[] = [
  { id: "demo-pro-pele", name: "Dra. Júlia · Estética facial" },
  { id: "demo-pro-rejuv", name: "Dra. Marina · Rejuvenescimento" },
  { id: "demo-pro-corpo", name: "Dr. Paulo · Corporal" },
];
const TEAM: SalesSeller[] = [
  { id: "demo-sel-carla", name: "Carla Mendes", kind: "human", role: "Secretária", commissionPct: 3, monthlyCost: 2600, color: "#0ea5e9", active: true },
  { id: "demo-sel-bia", name: "Bianca Souza", kind: "human", role: "Secretária", commissionPct: 3, monthlyCost: 2600, color: "#f59e0b", active: true },
  { id: "demo-sel-ia", name: "Lia · IA do WhatsApp", kind: "ai", role: "Secretária IA, 24h", commissionPct: 0, monthlyCost: 997, color: "#7c3aed", active: true },
];

export function demoSalesData(nowIso = new Date().toISOString()): SalesData {
  let sd = 20261203, sd2 = 7;
  const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  // segunda sequência só para quem vendeu, enviou e marcou (não mexe nos números da clínica)
  const rnd2 = () => (sd2 = (sd2 * 48271) % 2147483647) / 2147483647;
  const [carla, bia, ia] = TEAM.map((t) => t.id);
  const human = () => (rnd2() < 0.62 ? carla : bia);
  const ri = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
  const pickW = <T,>(w: [T, number][]) => { let t = w.reduce((a, x) => a + x[1], 0) * rnd(); for (const x of w) { if ((t -= x[1]) <= 0) return x[0]; } return w[w.length - 1][0]; };

  const now = Date.parse(nowIso), today = dayOf(nowIso), start = today - 365;
  const funnels: SalesFunnel[] = FUNNEL_TEMPLATES.map((t, i) => ({ ...t.f, id: `demo-${t.key}`, position: i, active: true, bridgeTo: t.f.bridgeKey ? `demo-${t.f.bridgeKey}` : null, professionalId: `demo-pro-${t.key}` }));
  const F = Object.fromEntries(funnels.map((f) => [f.id.slice(5), f]));
  const patients: SalesPatient[] = [], appts: SalesAppt[] = [], offers: SalesOffer[] = [], members: PlanMember[] = [], followups: FollowupLog[] = [];
  const inFunnel = new Map<string, Set<string>>(), inPlan = new Set<string>();
  let seq = 0;
  const id = (p: string) => `${p}-${++seq}`;
  // hora local (Brasília) → ISO
  const at = (d: number, h: number) => new Date(d * DAY + (h + 3) * 3600000).toISOString();
  const weekday = (d: number) => new Date(d * DAY).getUTCDay();

  const newPatient = (src: string, d: number) => {
    const p: SalesPatient = { id: id("pac"), name: `${FNM[Math.floor(rnd() * FNM.length)]} ${LNI[Math.floor(rnd() * LNI.length)]}.`, phone: "", source: src, createdAt: at(d, 8) };
    patients.push(p); inFunnel.set(p.id, new Set()); return p;
  };
  const visit = (p: SalesPatient, proc: string, d: number, pro?: string) => {
    const h = 8 + ri(0, 9) + (rnd() < 0.5 ? 0.5 : 0), t = at(d, h);
    const r = rnd2(), bookedBy = r < 0.52 ? ia : r < 0.95 ? human() : null;
    const a: SalesAppt = {
      id: id("ag"), patientId: p.id, patientName: p.name, procedure: proc, at: t, end: new Date(Date.parse(t) + 3600000).toISOString(),
      status: Date.parse(t) + 3600000 <= now ? "done" : Date.parse(t) <= now ? "in_progress" : "confirmed",
      professionalId: pro ?? null, bookedBy, createdAt: new Date(Date.parse(t) - (1 + Math.floor(rnd2() * 9)) * DAY).toISOString(),
    };
    appts.push(a); return a;
  };
  const offer = (p: SalesPatient, f: SalesFunnel, kind: "up" | "ds1" | "ds2", accepted: boolean, d: number, appt: SalesAppt | null, via: SalesOffer["via"], reason: string | null = null) => {
    const s = f.steps.find((x) => x.kind === kind)!;
    const sellerId = via === "followup" ? (rnd2() < 0.8 ? ia : human()) : human();
    offers.push({ id: id("of"), funnelId: f.id, kind, appointmentId: appt?.id ?? null, patientId: p.id, patientName: p.name, accepted, price: s.price, cost: s.cost, minutes: s.minutes, reason, via, at: appt ? new Date(Date.parse(appt.at) + 1800000).toISOString() : at(d, 11), sellerId });
  };
  const log = (p: SalesPatient, rule: FollowupLog["rule"], d: number) => { if (d <= today) followups.push({ id: id("fu"), patientId: p.id, patientName: p.name, rule, at: at(d, 10), sellerId: rnd2() < 0.78 ? ia : human() }); };
  const join = (p: SalesPatient, f: SalesFunnel, d: number) => {
    if (d > today || inPlan.has(p.id)) return;
    inPlan.add(p.id);
    let end: string | null = null;
    for (let t = d + 30; t <= today; t += 30) if (rnd() < 0.06) { end = new Date(t * DAY).toISOString().slice(0, 10); break; }
    members.push({ id: id("pl"), patientId: p.id, fromFunnelId: f.id, price: DEFAULT_PLAN.price, startedAt: new Date(d * DAY).toISOString().slice(0, 10), endedAt: end });
  };

  const ladder = (p: SalesPatient, f: SalesFunnel, d: number, src: string, appt: SalesAppt) => {
    const k = f.id.slice(5), g = 0.8 + (0.4 * (d - start)) / 365, m = SM[src] ?? 1.3;
    const kinds = ["up", "ds1", "ds2"] as const;
    for (let i = 0; i < 3; i++) {
      const a = Date.parse(appt.at) <= now && rnd() < Math.min(0.85, SIM[k].p[i] * g * m);
      const last = i === 2;
      const reason = !a && last ? pickW(SIM[k].reasons as [string, number][]) : null;
      offer(p, f, kinds[i], a, d, appt, "agenda", reason);
      if (a) { if (d + 3 <= today - 2) log(p, "posfu", d + 3); return i + 1; }
    }
    // Os últimos dias ficam sem envio, para a fila de follow-up ter o que mostrar.
    if (d + 15 <= today - 4) {
      log(p, "reheat", d + 15);
      if (rnd() < 0.14) { offer(p, f, "ds1", true, d + 15, null, "followup"); return 2; }
    }
    return 0;
  };

  const run = (p: SalesPatient, f: SalesFunnel, d: number, src: string) => {
    const k = f.id.slice(5), e = f.steps[0];
    inFunnel.get(p.id)!.add(f.id);
    const appt = visit(p, e.procedure, d, f.professionalId ?? undefined);
    if (Date.parse(appt.at) > now) return;
    const won = ladder(p, f, d, src, appt);
    let rd = d, rp = SIM[k].ret.p * (won ? 1.15 : 0.8), up = won === 1, rets = 0;
    for (let j = 0; j < 5; j++) {
      if (rnd() >= rp) break;
      rd += ri(SIM[k].ret.min, SIM[k].ret.max);
      if (weekday(rd) === 0) rd++;
      if (rd > today + 7) break;
      const ra = visit(p, e.procedure, rd, f.professionalId ?? undefined);
      if (rd > today || Date.parse(ra.at) > now) break;
      rets++;
      if (rets === 1 && rnd() < 0.3) log(p, "ret", rd - ri(2, 6));
      if (!up && rnd() < SIM[k].p[0]) { offer(p, f, "up", true, rd, ra, "return"); up = true; }
      if (rets === 1) {
        const g = funnels.find((x) => x.id === f.bridgeTo);
        if (g && !inFunnel.get(p.id)!.has(g.id) && rnd() < SIM[k].bridge * (won ? 1.6 : 1)) {
          const bd = rd + ri(0, 10);
          if (bd <= today) run(p, g, bd, "ponte");
        }
      }
      if (rets >= 2 && rnd() < 0.16) join(p, f, rd + ri(2, 12));
      rp *= 0.8;
    }
    if (won && rnd() < 0.05) join(p, f, d + ri(5, 20));
  };

  for (let d = start; d <= today; d++) {
    const dw = weekday(d);
    if (dw === 0) continue;
    const dm = (dw === 6 ? 0.55 : 1) * (0.72 + (0.56 * (d - start)) / 365);
    for (const k of ["pele", "rejuv", "corpo"]) {
      const lam = SIM[k].daily * dm, n = Math.floor(lam) + (rnd() < lam % 1 ? 1 : 0);
      for (let i = 0; i < n; i++) { const s = pickW(SIM[k].srcW); run(newPatient(s, d), F[k], d, s); }
    }
  }
  // Alguns cancelamentos recentes (regra "Cancelou ou faltou").
  for (let i = 0; i < 3; i++) {
    const p = newPatient(pickW(SIM.pele.srcW), today - i);
    appts.push({ id: id("ag"), patientId: p.id, patientName: p.name, procedure: F.pele.steps[0].procedure, at: at(today - i, 9 + i), status: "cancelled" });
  }

  // IA do WhatsApp (Elite): conversas novas, avisos à equipe e follow-ups da IA.
  // Só a segunda sequência, para não mexer nos números da clínica.
  const ai: NonNullable<SalesData["ai"]> = { on: true, leads: [] as string[], help: [] as string[] };
  for (let d = start; d <= today; d++) {
    const n = 2 + Math.floor(rnd2() * 5);
    for (let i = 0; i < n; i++) {
      const t = at(d, 7 + Math.floor(rnd2() * 12)); // até 18h59; o follow-up sai até 3h depois
      if (Date.parse(t) > now) continue;
      ai.leads.push(t);
      if (rnd2() < 0.12) ai.help.push(new Date(Date.parse(t) + 600000).toISOString());
      if (rnd2() < 0.35 && patients.length) {
        const p = patients[Math.floor(rnd2() * patients.length)];
        const ft = new Date(Date.parse(t) + 3 * 3600000).toISOString();
        if (Date.parse(ft) <= now) followups.push({ id: id("fu"), patientId: p.id, patientName: p.name, rule: "ia", at: ft, sellerId: ia });
      }
    }
  }
  followups.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  ai.convs = demoConvs(now, today, funnels, patients, appts, at);

  const data: SalesData = {
    available: true, demo: true, canEdit: true, orgName: "Clínica Demo", now: nowIso, ai,
    funnels, offers, appts, patients, members, followups,
    plan: { ...DEFAULT_PLAN }, rules: defaultRules(),
    procedures: [...new Set(funnels.flatMap((f) => f.steps.map((s) => s.procedure)))],
    teamReady: true, team: TEAM.map((t) => ({ ...t })), pros: PROS, goal: null,
  };
  // Meta: 25% acima do ritmo dos últimos 30 dias, para daqui a 4 meses.
  const pace = metrics(buildModel(data), today - 29, today + 1).rev;
  data.goal = { target: Math.max(10000, Math.ceil((pace * 1.25) / 10000) * 10000), month: ymdOf(monthStart(monthOf(today) + 4)) };
  return data;
}


// Conversas da Lia no WhatsApp nos últimos 30 dias (3 a 8 vendas por dia, hoje é
// o recorde) e duas acontecendo agora. Sequência própria: não mexe na clínica.
function demoConvs(now: number, today: number, funnels: SalesFunnel[], patients: SalesPatient[], appts: SalesAppt[], at: (d: number, h: number) => string): AiConv[] {
  let sd = 1412;
  const r = () => (sd = (sd * 48271) % 2147483647) / 2147483647;
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const brl = (v: number) => `R$ ${v.toLocaleString("pt-BR")}`;
  const hm = (iso: string) => new Date(Date.parse(iso) - 3 * 3600000).toISOString().slice(11, 16);
  const ddm = (iso: string) => new Date(Date.parse(iso) - 3 * 3600000).toISOString().slice(8, 10) + "/" + new Date(Date.parse(iso) - 3 * 3600000).toISOString().slice(5, 7);
  const byDay = new Map<number, SalesAppt[]>();
  for (const a of appts) if (a.patientId && a.status !== "cancelled") { const d = dayOf(a.at); if (!byDay.has(d)) byDay.set(d, []); byDay.get(d)!.push(a); }
  const fOf = (proc: string) => funnels.find((f) => f.steps.some((s) => s.procedure === proc)) ?? funnels[0];
  const out: AiConv[] = [];
  let seq = 0;
  const conv = (c: Omit<AiConv, "id">) => out.push({ ...c, id: `demo-conv-${++seq}` });
  const chat = (t0: number, lines: [AiMsg["f"], string][]) => {
    let t = t0;
    return lines.map(([f, x]) => { t += (f === "ia" ? 40 : 90 + Math.floor(r() * 240)) * 1000; return { f, t: new Date(t).toISOString(), x }; });
  };
  for (let d = today - 30; d <= today; d++) {
    const n = d === today ? 8 : 3 + Math.floor(r() * 5);
    const pool = (byDay.get(d + 1) ?? []).concat(byDay.get(d + 2) ?? [], byDay.get(d + 3) ?? []);
    for (let i = 0; i < n; i++) {
      const lastH = d === today ? Math.max(1, (now - Date.parse(at(d, 0))) / 3600000 - 1) : 19.5;
      const h = Math.min(7.5 + r() * 12, lastH - 0.4);
      const s0 = Date.parse(at(d, h));
      const kind = i < Math.min(3, n - 1) ? "full" : i === Math.min(3, n - 1) ? "bridge" : "single";
      const a = pool.length ? pool.splice(Math.floor(r() * pool.length), 1)[0] : null;
      const p = a ? patients.find((x) => x.id === a.patientId) : pick(patients);
      if (!p) continue;
      const nome = p.name.split(" ")[0];
      const f = a ? fOf(a.procedure) : pick(funnels);
      const e = f.steps[0], up = f.steps[1], ds = f.steps[2];
      const pkg = kind === "full" ? (r() < 0.6 ? up : ds) : e;
      const quando = a ? `${ddm(a.at)} às ${hm(a.at)}` : "amanhã às 9h";
      const lines: [AiMsg["f"], string][] = kind === "full" ? [
        ["ia", `Oi, ${nome}! Aqui é a Lia, da clínica. Passando para saber como você ficou depois do atendimento com a gente.`],
        ["p", "Oi! Gostei muito, fui super bem atendida"],
        ["ia", `Que bom! O próximo passo que a doutora indicou para você é: ${pkg.procedure}. Ele dá continuidade ao resultado, para você não perder o que já conquistou.`],
        ["p", "Quanto fica?"],
        ["ia", `Fica ${brl(pkg.price)}, em até 3x sem juros no cartão.`],
        ["p", "Achei meio salgado"],
        ["ia", `Entendo. Dividido no tempo do tratamento sai menos que um almoço por semana, e você já viu o resultado na primeira sessão.`],
        ["ia", `E aí, vamos fechar? Tenho ${quando} ou no dia seguinte no mesmo horário.`],
        ["p", "Pode ser o primeiro"],
        ["ia", `Fechado, ${nome}! Está confirmado: ${pkg.procedure}, ${quando}. Te mando um lembrete na véspera.`],
      ] : kind === "bridge" ? [
        ["p", `Oi, vocês também fazem ${e.procedure}?`],
        ["ia", `Oi, ${nome}! Fazemos sim, com a equipe de ${f.name.replace("Funil ", "").toLowerCase()}. Como você já é nossa paciente, fica tudo no mesmo cadastro.`],
        ["p", "Qual o valor?"],
        ["ia", `${brl(e.price)}, e dá para dividir em 3x sem juros. Tenho ${quando}. Quer que eu reserve?`],
        ["p", "Quero sim"],
        ["ia", `Pronto, ${nome}! ${e.procedure} confirmado para ${quando}.`],
      ] : [
        ["p", "Oi, vi o anúncio de vocês. Como funciona?"],
        ["ia", `Oi! Aqui é a Lia, da clínica. O primeiro passo é: ${e.procedure}, com ${e.minutes} minutos e um plano feito para você. Qual é o seu nome?`],
        ["p", `${nome}`],
        ["ia", `Prazer, ${nome}! O valor é ${brl(e.price)}, em até 3x sem juros. Tenho ${quando}. Posso reservar?`],
        ["p", "Pode"],
        ["ia", `Confirmado, ${nome}! ${e.procedure}, ${quando}. Me manda sua data de nascimento para eu completar a ficha?`],
      ];
      const messages = chat(s0, lines);
      const end = messages[messages.length - 1].t;
      conv({ patientId: p.id, patientName: p.name, channel: kind === "bridge" ? "Ponte" : "WhatsApp", funnelId: f.id, kind, outcome: "closed",
        deal: kind === "full" ? `${pkg.procedure} · ${brl(pkg.price)}` : `${e.procedure} · ${quando}`, value: pkg.price, start: new Date(s0).toISOString(), end, messages });
    }
    // quem não fechou: vai pensar ou chamou a equipe
    for (let i = 0, m = 4 + Math.floor(r() * 5); i < m; i++) {
      const s0 = Date.parse(at(d, 7 + r() * 14));
      if (s0 > now - 1800000) continue;
      const team = r() < 0.15, f = pick(funnels);
      const name = `${pick(["Aline", "Bruna", "Carla", "Denise", "Elaine", "Flávia", "Gisele", "Helena"])} ${pick(["M.", "S.", "R.", "T."])}`;
      const messages = chat(s0, team
        ? [["p", "Oi, posso fazer estando grávida?"], ["ia", "Oi! Essa pergunta precisa da doutora. Já chamei a equipe e alguém te responde aqui mesmo."]]
        : [["p", `Quanto custa ${f.steps[0].procedure}?`], ["ia", `Oi! Fica ${brl(f.steps[0].price)}, em até 3x sem juros. Quer que eu veja um horário?`], ["p", "Vou pensar e te falo"], ["ia", "Claro! Fico por aqui. Amanhã te mando os horários livres."]]);
      conv({ patientId: null, patientName: name, channel: "WhatsApp", funnelId: f.id, kind: null, outcome: team ? "team" : "lost", deal: null, value: 0,
        start: new Date(s0).toISOString(), end: messages[messages.length - 1].t, messages });
    }
  }
  // agora: duas conversas abertas (a Lia está digitando)
  for (const [mins, nm] of [[6, "Renata P."], [2, "Juliana C."]] as const) {
    const f = pick(funnels), s0 = now - mins * 60000;
    conv({ patientId: null, patientName: nm, channel: "WhatsApp", funnelId: f.id, kind: null, outcome: "open", deal: null, value: 0,
      start: new Date(s0).toISOString(), end: new Date(now + 15 * 60000).toISOString(),
      messages: [{ f: "p", t: new Date(s0).toISOString(), x: `Oi! Queria saber sobre ${f.steps[0].procedure}` },
        { f: "ia", t: new Date(s0 + 40000).toISOString(), x: `Oi! Aqui é a Lia, da clínica. Qual é o seu nome?` }] });
  }
  return out.sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
}
