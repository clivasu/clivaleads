import { Document, G, Link, Page, Path, StyleSheet, Svg, Text, View } from "@react-pdf/renderer";
import type { FlowReport, LeadView, Outcome, ReportEdge, StepReport } from "@/lib/flow-report";
import { OUTCOME_LABEL } from "@/lib/flow-report";
import { formatPhone } from "@/lib/patients";

// PDF do relatório do funil (@react-pdf/renderer, fonte Helvetica embutida).

// Helvetica do PDF só tem os caracteres do Windows-1252: o resto vira "?".
const WIN = new Set("€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ");
export function pdfText(s: string | null | undefined): string {
  return (s ?? "")
    .replace(/[→➜➔]/g, "->").replace(/[←]/g, "<-").replace(/[✓✔]/g, "ok").replace(/ /g, " ")
    .split("").filter((ch) => { const c = ch.charCodeAt(0); return (c >= 0x20 && c <= 0x7e) || (c >= 0xa0 && c <= 0xff) || ch === "\n" || WIN.has(ch); }).join("")
    .replace(/[ \t]+/g, " ").trim();
}
const T = pdfText;
const cut = (s: string, n: number) => { const t = T(s); return t.length > n ? `${t.slice(0, n - 1).trim()}…` : t; };

const dt = (iso: string, withTime = false) => {
  const d = new Date(iso);
  const day = d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Sao_Paulo" });
  return withTime ? `${day} às ${d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" })}` : day;
};
const pct = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 100) : 0);

const INK = "#0f172a", MUTED = "#64748b", SOFT = "#94a3b8", LINE = "#e2e8f0", BG = "#f8fafc", ROSE = "#e11d48", GREEN = "#059669";

const OUTCOME_COLOR: Record<Outcome, string> = {
  agendou: "#059669", interesse: "#d97706", material: "#0284c7", whatsapp: "#16a34a",
  concluiu: "#0891b2", sem_interesse: "#64748b", parou: "#e11d48",
};

function makeStyles(accent: string) {
  return StyleSheet.create({
    page: { paddingTop: 36, paddingBottom: 48, paddingHorizontal: 36, fontFamily: "Helvetica", fontSize: 9.5, color: INK, lineHeight: 1.35 },
    landscape: { paddingTop: 30, paddingBottom: 40, paddingHorizontal: 32, fontFamily: "Helvetica", fontSize: 9, color: INK },
    stripe: { position: "absolute", top: 0, left: 0, right: 0, height: 6, backgroundColor: accent },
    kicker: { fontSize: 8, letterSpacing: 1.5, color: accent, fontFamily: "Helvetica-Bold", marginBottom: 4 },
    h1: { fontSize: 22, lineHeight: 1.15, fontFamily: "Helvetica-Bold", marginBottom: 4 },
    h2: { fontSize: 14, lineHeight: 1.2, fontFamily: "Helvetica-Bold", marginBottom: 8, marginTop: 4 },
    h3: { fontSize: 11, lineHeight: 1.2, fontFamily: "Helvetica-Bold", marginBottom: 4 },
    muted: { color: MUTED },
    small: { fontSize: 8, color: MUTED },
    para: { marginBottom: 6 },
    footer: { position: "absolute", bottom: 20, left: 36, right: 36, flexDirection: "row", justifyContent: "space-between", fontSize: 7.5, color: SOFT },
    kpis: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -4, marginTop: 14, marginBottom: 10 },
    kpi: { width: "33.33%", padding: 4 },
    kpiBox: { borderWidth: 1, borderColor: LINE, borderRadius: 8, padding: 10, backgroundColor: BG, minHeight: 66 },
    kpiValue: { fontSize: 20, lineHeight: 1.1, fontFamily: "Helvetica-Bold" },
    kpiLabel: { fontSize: 8.5, color: MUTED, marginTop: 2 },
    card: { borderWidth: 1, borderColor: LINE, borderRadius: 8, padding: 10, marginBottom: 8 },
    row: { flexDirection: "row" },
    chip: { fontSize: 7.5, fontFamily: "Helvetica-Bold", color: "#fff", paddingVertical: 2, paddingHorizontal: 6, borderRadius: 8, marginRight: 4 },
    link: { color: accent, textDecoration: "none", fontFamily: "Helvetica-Bold" },
    btn: { borderRadius: 6, paddingVertical: 4, paddingHorizontal: 8, marginRight: 6, marginTop: 4, fontSize: 8.5, fontFamily: "Helvetica-Bold", color: "#fff", textDecoration: "none" },
    th: { fontSize: 7.5, color: MUTED, fontFamily: "Helvetica-Bold", textTransform: "uppercase" },
  });
}
type S = ReturnType<typeof makeStyles>;

function Footer({ s, flow }: { s: S; flow: string }) {
  return (
    <View style={s.footer} fixed>
      <Text>{cut(`Cliva · Relatório do funil ${flow}`, 90)}</Text>
      <Text render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
    </View>
  );
}

/* --------------------------------------------------------------- capa */

function Kpi({ s, value, label, sub, color }: { s: S; value: number; label: string; sub?: string; color?: string }) {
  return (
    <View style={s.kpi}>
      <View style={s.kpiBox}>
        <Text style={[s.kpiValue, color ? { color } : {}]}>{value.toLocaleString("pt-BR")}</Text>
        <Text style={s.kpiLabel}>{label}</Text>
        {sub ? <Text style={[s.small, { marginTop: 2 }]}>{sub}</Text> : null}
      </View>
    </View>
  );
}

function FunnelBars({ s, r, accent }: { s: S; r: FlowReport; accent: string }) {
  const t = r.totals;
  const rows = [
    { label: "Abriram o funil", n: t.visitors },
    { label: "Começaram a responder", n: t.starts },
    { label: "Deixaram contato", n: t.withContact },
    ...(r.steps.some((x) => x.type === "gift") ? [{ label: "Receberam o material", n: t.gotMaterial }] : []),
    ...(r.steps.some((x) => x.type === "booking") ? [{ label: "Agendaram", n: t.booked }] : []),
  ];
  const max = Math.max(1, rows[0]?.n ?? 1);
  return (
    <View style={{ marginBottom: 12 }}>
      {rows.map((row, i) => (
        <View key={i} style={[s.row, { alignItems: "center", marginBottom: 4 }]}>
          <Text style={{ width: 130, fontSize: 9 }}>{row.label}</Text>
          <View style={{ flexGrow: 1, height: 14, backgroundColor: BG, borderRadius: 4 }}>
            <View style={{ width: `${Math.max(2, (row.n / max) * 100)}%`, height: 14, backgroundColor: accent, opacity: 1 - i * 0.12, borderRadius: 4 }} />
          </View>
          <Text style={{ width: 90, textAlign: "right", fontSize: 9 }}>
            <Text style={{ fontFamily: "Helvetica-Bold" }}>{row.n.toLocaleString("pt-BR")}</Text>
            <Text style={{ color: MUTED }}>{i === 0 ? "" : `  ${pct(row.n, rows[0].n)}%`}</Text>
          </Text>
        </View>
      ))}
      <Text style={[s.small, { marginTop: 2 }]}>Percentuais em relação a quem abriu o funil.</Text>
    </View>
  );
}

function Cover({ s, r, accent }: { s: S; r: FlowReport; accent: string }) {
  const t = r.totals;
  const hasBooking = r.steps.some((x) => x.type === "booking");
  return (
    <Page size="A4" style={s.page}>
      <View style={s.stripe} fixed />
      <Text style={s.kicker}>RELATÓRIO DO FUNIL</Text>
      <Text style={s.h1}>{T(r.flowName)}</Text>
      <Text style={s.muted}>{T(r.clinic)}</Text>
      <Text style={[s.small, { marginTop: 4 }]}>
        Gerado em {dt(r.generatedAt, true)}
        {r.periodFrom && r.periodTo ? `  ·  Dados de ${dt(r.periodFrom)} a ${dt(r.periodTo)}` : ""}
      </Text>

      <View style={s.kpis}>
        <Kpi s={s} value={t.visitors} label="Abriram o funil" />
        <Kpi s={s} value={t.starts} label="Começaram a responder" sub={`${pct(t.starts, t.visitors)}% de quem abriu`} />
        <Kpi s={s} value={t.withContact} label="Deixaram contato" sub={`${pct(t.withContact, t.visitors)}% de quem abriu`} color={accent} />
        {r.steps.some((x) => x.type === "gift")
          ? <Kpi s={s} value={t.gotMaterial} label="Receberam o material" sub={`${pct(t.gotMaterial, t.withContact)}% de quem deixou contato`} />
          : <Kpi s={s} value={t.noInterest} label="Sem interesse no momento" />}
        {hasBooking ? <Kpi s={s} value={t.interest} label="Têm interesse, sem horário" sub="prioridade de contato" color="#d97706" /> : <Kpi s={s} value={t.whatsapp} label="Foram para o WhatsApp" />}
        {hasBooking ? <Kpi s={s} value={t.booked} label="Agendaram" sub={`${pct(t.booked, t.visitors)}% de quem abriu · ${pct(t.booked, t.withContact)}% dos contatos`} color={GREEN} /> : <Kpi s={s} value={t.abandoned} label="Pararam no meio" color={ROSE} />}
      </View>

      <Text style={s.h2}>Do clique ao resultado</Text>
      <FunnelBars s={s} r={r} accent={accent} />

      <Text style={s.h2}>Como foi o funil</Text>
      {r.narrative.map((p, i) => <Text key={i} style={s.para}>{T(p)}</Text>)}

      {r.tips.length > 0 && (
        <View wrap={false}>
          <Text style={[s.h2, { marginTop: 8 }]}>O que fazer agora</Text>
          {r.tips.map((tip, i) => (
            <View key={i} style={[s.row, { marginBottom: 4 }]}>
              <Text style={{ width: 12, color: accent, fontFamily: "Helvetica-Bold" }}>{i + 1}.</Text>
              <Text style={{ flex: 1 }}>{T(tip)}</Text>
            </View>
          ))}
        </View>
      )}

      <View style={[s.card, { marginTop: 10, backgroundColor: BG }]} wrap={false}>
        <Text style={s.h3}>Como ler este relatório</Text>
        <Text style={s.small}>
          Cada pessoa é uma visita ao funil. &quot;Saída&quot; é quem parou numa etapa sem chegar a um final. Quem termina no material grátis, no agendamento ou no final &quot;sem interesse&quot; não conta como saída.
          {r.source === "events" ? " As etapas vistas vêm do registro de cada visita." : " Sem registro de visitas no período: o caminho de cada pessoa foi refeito pelas respostas."}
          {" "}Na lista de contatos, os links de WhatsApp e e-mail já abrem com uma mensagem de saudação com o nome da pessoa.
        </Text>
      </View>
      <Footer s={s} flow={r.flowName} />
    </Page>
  );
}

/* --------------------------------------------------------------- mapa */

const MAP = { cols: 4, w: 168, h: 82, gapY: 34, top: 64, left: 0, width: 778 };
const PER_PAGE = 16;

interface Box { x: number; y: number; w: number; h: number }
function boxOf(k: number): Box {
  const row = Math.floor(k / MAP.cols);
  const colRaw = k % MAP.cols;
  const col = row % 2 === 0 ? colRaw : MAP.cols - 1 - colRaw;
  const gapX = (MAP.width - MAP.cols * MAP.w) / (MAP.cols - 1);
  return { x: MAP.left + col * (MAP.w + gapX), y: MAP.top + row * (MAP.h + MAP.gapY), w: MAP.w, h: MAP.h };
}

function edgeGeom(a: Box, b: Box): { d: string; mid: { x: number; y: number }; end: { x: number; y: number }; dir: { x: number; y: number } } {
  const sameRow = Math.abs(a.y - b.y) < 1;
  let p0: { x: number; y: number }, p3: { x: number; y: number }, c1: { x: number; y: number }, c2: { x: number; y: number };
  const adjacent = sameRow && Math.abs(a.x - b.x) < MAP.w * 1.8;
  if (sameRow && adjacent) {
    const right = b.x > a.x;
    p0 = { x: right ? a.x + a.w : a.x, y: a.y + a.h / 2 };
    p3 = { x: right ? b.x : b.x + b.w, y: b.y + b.h / 2 };
    c1 = { x: (p0.x + p3.x) / 2, y: p0.y }; c2 = { x: (p0.x + p3.x) / 2, y: p3.y };
  } else if (sameRow) {
    p0 = { x: a.x + a.w / 2, y: a.y + a.h };
    p3 = { x: b.x + b.w / 2, y: b.y + b.h };
    c1 = { x: p0.x, y: p0.y + 26 }; c2 = { x: p3.x, y: p3.y + 26 };
  } else if (b.y > a.y) {
    p0 = { x: a.x + a.w / 2, y: a.y + a.h };
    p3 = { x: b.x + b.w / 2, y: b.y };
    const dy = (p3.y - p0.y) / 2;
    c1 = { x: p0.x, y: p0.y + dy }; c2 = { x: p3.x, y: p3.y - dy };
  } else {
    p0 = { x: a.x + a.w / 2, y: a.y };
    p3 = { x: b.x + b.w / 2, y: b.y + b.h };
    const dy = (p0.y - p3.y) / 2;
    c1 = { x: p0.x, y: p0.y - dy }; c2 = { x: p3.x, y: p3.y + dy };
  }
  const at = (t: number) => {
    const u = 1 - t;
    return {
      x: u * u * u * p0.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * p3.x,
      y: u * u * u * p0.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * p3.y,
    };
  };
  const dx = p3.x - c2.x, dy2 = p3.y - c2.y;
  const len = Math.hypot(dx, dy2) || 1;
  return { d: `M ${p0.x} ${p0.y} C ${c1.x} ${c1.y} ${c2.x} ${c2.y} ${p3.x} ${p3.y}`, mid: at(0.5), end: p3, dir: { x: dx / len, y: dy2 / len } };
}

function arrow(end: { x: number; y: number }, dir: { x: number; y: number }): string {
  const s = 5;
  const bx = end.x - dir.x * s, by = end.y - dir.y * s;
  const px = -dir.y * s * 0.6, py = dir.x * s * 0.6;
  return `M ${end.x} ${end.y} L ${bx + px} ${by + py} L ${bx - px} ${by - py} Z`;
}

function MapPage({ s, r, accent, from, pages, page }: { s: S; r: FlowReport; accent: string; from: number; pages: number; page: number }) {
  const slice = r.steps.slice(from, from + PER_PAGE);
  const local = (i: number) => (i >= from && i < from + PER_PAGE ? i - from : -1);
  const edges = r.edges.filter((e) => local(e.from) >= 0 && local(e.to) >= 0);
  const color = (e: ReportEdge) => (e.kind === "exit" ? ROSE : e.count === 0 ? "#cbd5e1" : accent);
  const worst = r.worst?.index;
  return (
    <Page size="A4" orientation="landscape" style={s.landscape}>
      <View style={s.stripe} fixed />
      <Text style={s.kicker}>MAPA DO FUNIL{pages > 1 ? ` (${page}/${pages})` : ""}</Text>
      <Text style={[s.h2, { marginTop: 0 }]}>{T(r.flowName)}</Text>
      <Text style={[s.small, { position: "absolute", top: 34, right: 32 }]}>
        Linha cheia: caminho normal  ·  tracejada: desvio por resposta ou convite  ·  vermelha: final &quot;sem interesse&quot;  ·  número na linha: pessoas que passaram
      </Text>
      <View style={{ position: "absolute", top: 30, left: 32, width: MAP.width, height: 520 }}>
        <Svg style={{ position: "absolute", top: 0, left: 0, width: MAP.width, height: 520 }} viewBox={`0 0 ${MAP.width} 520`}>
          {edges.map((e, k) => {
            const g = edgeGeom(boxOf(local(e.from)), boxOf(local(e.to)));
            return (
              <G key={k}>
                <Path d={g.d} stroke={color(e)} strokeWidth={e.count > 0 ? 1.6 : 1} fill="none" strokeDasharray={e.kind === "next" ? undefined : "4 3"} />
                <Path d={arrow(g.end, g.dir)} fill={color(e)} />
              </G>
            );
          })}
        </Svg>
        {edges.filter((e) => e.count > 0).map((e, k) => {
          const g = edgeGeom(boxOf(local(e.from)), boxOf(local(e.to)));
          return (
            <View key={`c${k}`} style={{ position: "absolute", left: g.mid.x - 9, top: g.mid.y - 7, width: 18, height: 14, borderRadius: 7, backgroundColor: "#fff", borderWidth: 1, borderColor: color(e), alignItems: "center", justifyContent: "center" }}>
              <Text style={{ fontSize: 7, fontFamily: "Helvetica-Bold", color: color(e) }}>{e.count}</Text>
            </View>
          );
        })}
        {slice.map((st, k) => <MapNode key={st.id} st={st} box={boxOf(k)} accent={accent} worst={st.index === worst} />)}
      </View>
      <Footer s={s} flow={r.flowName} />
    </Page>
  );
}

function MapNode({ st, box, accent, worst }: { st: StepReport; box: Box; accent: string; worst: boolean }) {
  const final = st.type === "gift" || st.type === "booking" || st.type === "exit";
  const border = worst ? ROSE : st.type === "exit" ? "#fda4af" : final ? accent : LINE;
  return (
    <View style={{ position: "absolute", left: box.x, top: box.y, width: box.w, height: box.h, borderWidth: worst || final ? 1.5 : 1, borderColor: border, borderRadius: 7, backgroundColor: st.type === "exit" ? "#fff1f2" : "#fff", padding: 6 }}>
      {worst && <Text style={{ position: "absolute", top: -7, left: 8, fontSize: 6.5, fontFamily: "Helvetica-Bold", color: "#fff", backgroundColor: ROSE, paddingHorizontal: 4, paddingVertical: 1, borderRadius: 5 }}>Maior saída</Text>}
      <Text style={{ fontSize: 8, fontFamily: "Helvetica-Bold" }}>{cut(`${st.index + 1}. ${st.label}`, 34)}</Text>
      <Text style={{ fontSize: 7, color: MUTED, marginTop: 3, height: 26 }}>{cut(st.title, 78)}</Text>
      <View style={{ flexDirection: "row", justifyContent: "space-between", borderTopWidth: 1, borderTopColor: LINE, paddingTop: 3, marginTop: 2 }}>
        <Text style={{ fontSize: 7.5, fontFamily: "Helvetica-Bold" }}>{st.viewers} {st.viewers === 1 ? "pessoa" : "pessoas"}</Text>
        {st.finished > 0 && st.abandoned === 0
          ? <Text style={{ fontSize: 7.5, color: GREEN, fontFamily: "Helvetica-Bold" }}>{st.finished} {st.finished === 1 ? "terminou" : "terminaram"} aqui</Text>
          : <Text style={{ fontSize: 7.5, color: st.abandoned > 0 ? ROSE : GREEN, fontFamily: "Helvetica-Bold" }}>{st.dropPct}% saída</Text>}
      </View>
    </View>
  );
}

/* ------------------------------------------------------- etapa a etapa */

function StepsPage({ s, r, accent }: { s: S; r: FlowReport; accent: string }) {
  const W = { n: 26, name: 200, v: 54, p: 54, c: 54, a: 54, f: 54 };
  return (
    <Page size="A4" style={s.page}>
      <View style={s.stripe} fixed />
      <Text style={s.kicker}>ETAPA POR ETAPA</Text>
      <Text style={s.h2}>Quantas pessoas chegaram, seguiram e saíram em cada etapa</Text>
      <View style={[s.row, { borderBottomWidth: 1, borderBottomColor: LINE, paddingBottom: 4, marginBottom: 2 }]} fixed>
        <Text style={[s.th, { width: W.n }]}>#</Text>
        <Text style={[s.th, { width: W.name }]}>Etapa</Text>
        <Text style={[s.th, { width: W.v, textAlign: "right" }]}>Chegaram</Text>
        <Text style={[s.th, { width: W.p, textAlign: "right" }]}>% início</Text>
        <Text style={[s.th, { width: W.c, textAlign: "right" }]}>Seguiram</Text>
        <Text style={[s.th, { width: W.a, textAlign: "right" }]}>Saíram</Text>
        <Text style={[s.th, { width: W.f, textAlign: "right" }]}>Terminaram</Text>
      </View>
      {r.steps.map((st) => (
        <View key={st.id} wrap={false} style={{ borderBottomWidth: 1, borderBottomColor: LINE, paddingVertical: 6 }}>
          <View style={s.row}>
            <Text style={{ width: W.n, fontFamily: "Helvetica-Bold" }}>{st.index + 1}</Text>
            <View style={{ width: W.name, paddingRight: 6 }}>
              <Text style={{ fontFamily: "Helvetica-Bold" }}>{T(st.label)}</Text>
              {st.title ? <Text style={s.small}>{cut(st.title, 120)}</Text> : null}
            </View>
            <Text style={{ width: W.v, textAlign: "right", fontFamily: "Helvetica-Bold" }}>{st.viewers}</Text>
            <Text style={{ width: W.p, textAlign: "right", color: MUTED }}>{st.pctOfStart}%</Text>
            <Text style={{ width: W.c, textAlign: "right" }}>{st.continued}</Text>
            <Text style={{ width: W.a, textAlign: "right", color: st.abandoned ? ROSE : MUTED, fontFamily: st.abandoned ? "Helvetica-Bold" : "Helvetica" }}>
              {st.abandoned}{st.abandoned ? ` (${st.dropPct}%)` : ""}
            </Text>
            <Text style={{ width: W.f, textAlign: "right", color: st.finished ? GREEN : MUTED }}>{st.finished}</Text>
          </View>
          {st.answers.length > 0 && (
            <View style={{ marginLeft: W.n, marginTop: 5 }}>
              <Text style={[s.small, { marginBottom: 3 }]}>Respostas de quem deixou contato ({st.answeredBy}):</Text>
              {st.answers.map((a, k) => (
                <View key={k} style={[s.row, { alignItems: "center", marginBottom: 2 }]}>
                  <Text style={{ width: 190, fontSize: 8 }}>{cut(a.label, 60)}</Text>
                  <View style={{ width: 180, height: 7, backgroundColor: BG, borderRadius: 3 }}>
                    <View style={{ width: `${Math.max(a.count ? 3 : 0, a.pct)}%`, height: 7, backgroundColor: accent, borderRadius: 3 }} />
                  </View>
                  <Text style={{ fontSize: 8, marginLeft: 6 }}>{a.count} ({a.pct}%)</Text>
                </View>
              ))}
            </View>
          )}
        </View>
      ))}
      <Text style={[s.small, { marginTop: 8 }]}>
        Chegaram: pessoas que viram a etapa. Seguiram: foram para outra etapa. Saíram: pararam aqui sem chegar a um final. Terminaram: chegaram a um final nesta etapa (material, agendamento ou final &quot;sem interesse&quot;).
      </Text>
      <Footer s={s} flow={r.flowName} />
    </Page>
  );
}

/* ------------------------------------------------------------ contatos */

const GROUPS: { key: Outcome; title: string; hint: string }[] = [
  { key: "agendou", title: "Agendaram", hint: "Confirme o horário com a mensagem pronta." },
  { key: "interesse", title: "Têm interesse e ainda não agendaram", hint: "Prioridade: maior chance de virar agendamento." },
  { key: "material", title: "Receberam o material", hint: "Pergunte o que acharam do material." },
  { key: "whatsapp", title: "Foram para o WhatsApp", hint: "Confira se a conversa começou." },
  { key: "concluiu", title: "Concluíram o funil", hint: "" },
  { key: "parou", title: "Pararam no meio", hint: "Deixaram contato, mas não terminaram." },
  { key: "sem_interesse", title: "Sem interesse no momento", hint: "Contato leve, sem pressão." },
];

function LeadCard({ s, l, accent }: { s: S; l: LeadView; accent: string }) {
  const short = l.answers.filter((a) => !a.long);
  const long = l.answers.filter((a) => a.long);
  return (
    <View style={s.card} wrap={false}>
      <View style={[s.row, { justifyContent: "space-between", alignItems: "flex-start" }]}>
        <View style={{ flex: 1, paddingRight: 8 }}>
          <Text style={{ fontSize: 11.5, fontFamily: "Helvetica-Bold" }}>{T(l.name)}</Text>
          <Text style={s.small}>
            Respondeu em {dt(l.created_at, true)}  ·  pontuação {l.score}  ·  {l.outcome === "parou" ? "parou em" : "chegou até"} {T(l.stopLabel)}
          </Text>
        </View>
        <Text style={[s.chip, { backgroundColor: OUTCOME_COLOR[l.outcome] }]}>{OUTCOME_LABEL[l.outcome]}</Text>
      </View>
      {l.appointment && (
        <Text style={{ marginTop: 4, color: GREEN, fontFamily: "Helvetica-Bold", fontSize: 9 }}>
          Horário: {dt(l.appointment.starts_at, true)}{l.appointment.procedure ? ` · ${T(l.appointment.procedure)}` : ""}
        </Text>
      )}

      <View style={[s.row, { flexWrap: "wrap", marginTop: 4 }]}>
        {l.whatsappUrl && <Link src={l.whatsappUrl} style={[s.btn, { backgroundColor: "#16a34a" }]}>WhatsApp {l.phone ? formatPhone(l.phone) : ""}</Link>}
        {l.emailUrl && <Link src={l.emailUrl} style={[s.btn, { backgroundColor: accent }]}>E-mail {cut(l.email ?? "", 40)}</Link>}
        {l.instagram && <Link src={l.instagram} style={[s.btn, { backgroundColor: "#c026d3" }]}>Instagram @{l.instagram.split("/").pop()}</Link>}
        {!l.whatsappUrl && !l.emailUrl && !l.instagram && <Text style={[s.small, { marginTop: 4 }]}>Sem WhatsApp, e-mail ou Instagram válidos.</Text>}
      </View>
      {(l.whatsappUrl || l.emailUrl) && (
        <Text style={[s.small, { marginTop: 4, fontFamily: "Helvetica-Oblique" }]}>Mensagem pronta: {T(l.message)}</Text>
      )}

      {short.length > 0 && (
        <View style={{ marginTop: 6, borderTopWidth: 1, borderTopColor: LINE, paddingTop: 5 }}>
          {short.map((a, k) => (
            <View key={k} style={[s.row, { marginBottom: 2 }]}>
              <Text style={{ width: 210, fontSize: 8, color: MUTED, paddingRight: 6 }}>{cut(a.question, 110)}</Text>
              <Text style={{ flex: 1, fontSize: 8.5, fontFamily: "Helvetica-Bold" }}>{T(a.answer)}</Text>
            </View>
          ))}
        </View>
      )}
      {long.map((a, k) => (
        <View key={`l${k}`} style={{ marginTop: 5, backgroundColor: BG, borderRadius: 6, padding: 6 }}>
          <Text style={{ fontSize: 8, color: MUTED, marginBottom: 2 }}>{T(a.question)}</Text>
          <Text style={{ fontSize: 9 }}>{T(a.answer)}</Text>
        </View>
      ))}
    </View>
  );
}

function ContactsPages({ s, r, accent }: { s: S; r: FlowReport; accent: string }) {
  return (
    <Page size="A4" style={s.page}>
      <View style={s.stripe} fixed />
      <Text style={s.kicker}>PESSOAS QUE DEIXARAM CONTATO</Text>
      <Text style={s.h2}>{r.leads.length} {r.leads.length === 1 ? "pessoa" : "pessoas"}, com respostas e link direto para conversar</Text>
      <Text style={[s.small, { marginBottom: 10 }]}>
        Toque em WhatsApp ou E-mail para abrir a conversa com a saudação já escrita. A ordem segue a prioridade de contato.
        {r.anonymous > 0 ? ` Além delas, ${r.anonymous} ${r.anonymous === 1 ? "pessoa passou" : "pessoas passaram"} pelo funil sem deixar contato.` : ""}
      </Text>
      {r.leads.length === 0 && <Text style={s.muted}>Ninguém deixou contato neste funil ainda.</Text>}
      {GROUPS.map((g) => {
        const list = r.leads.filter((l) => l.outcome === g.key);
        if (!list.length) return null;
        return (
          <View key={g.key}>
            {/* Título do grupo sempre junto do primeiro contato (não fica sozinho no fim da página). */}
            <View wrap={false}>
              <View style={[s.row, { alignItems: "center", marginTop: 6, marginBottom: 6 }]}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: OUTCOME_COLOR[g.key], marginRight: 6 }} />
                <Text style={s.h3}>{g.title} ({list.length})</Text>
                {g.hint ? <Text style={[s.small, { marginLeft: 6, marginBottom: 4 }]}>{g.hint}</Text> : null}
              </View>
              <LeadCard s={s} l={list[0]} accent={accent} />
            </View>
            {list.slice(1).map((l) => <LeadCard key={l.id} s={s} l={l} accent={accent} />)}
          </View>
        );
      })}
      <Footer s={s} flow={r.flowName} />
    </Page>
  );
}

export function FlowReportDocument({ report, accent = "#059669" }: { report: FlowReport; accent?: string }) {
  const s = makeStyles(accent);
  const mapPages = Math.max(1, Math.ceil(report.steps.length / PER_PAGE));
  return (
    <Document title={T(`Relatório - ${report.flowName}`)} author="Cliva" subject="Relatório do funil" creator="Cliva" producer="Cliva" language="pt-BR">
      <Cover s={s} r={report} accent={accent} />
      {report.steps.length > 0 && Array.from({ length: mapPages }, (_, k) => (
        <MapPage key={k} s={s} r={report} accent={accent} from={k * PER_PAGE} pages={mapPages} page={k + 1} />
      ))}
      {report.steps.length > 0 && <StepsPage s={s} r={report} accent={accent} />}
      <ContactsPages s={s} r={report} accent={accent} />
    </Document>
  );
}
