"use client";

// Cenas dos vídeos dos quizzes de venda da Cliva (Brasil e México).
// Cada cena é uma função do tempo (t, em segundos): o script gravar.mjs pede
// um quadro por vez e o ffmpeg junta. Não faz parte do site: para regravar,
// crie uma página temporária que renderize <Palco /> (ver gravar.mjs).

import { Check, MessageCircle, Moon, CalendarDays, RotateCcw, Megaphone, Sparkles, Send, Crown } from "lucide-react";

export const W = 360, H = 450;
export const DUR: Record<number, number> = { 1: 9, 2: 8.5, 3: 9 };

const BRAND = "#0E8481";
const INK = "#0B2B2A";
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const out = (x: number) => 1 - Math.pow(1 - x, 3);
const io = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
// Aparece entre a e a+d e some entre b-d e b.
const span = (t: number, a: number, b: number, d = 0.35) => Math.min(out(seg(t, a, a + d)), 1 - out(seg(t, b - d, b)));

type Lang = "pt" | "es";
const TX = {
  pt: {
    clinic: "Clínica Bem Viver", fake: "Dados fictícios",
    s1: {
      caps: ["21h14. Sua clínica já fechou.", "O quiz responde na hora.", "Ela chega com o caso explicado."],
      q1: "O que você quer melhorar na sua pele?", o1: ["Manchas", "Acne", "Linhas finas", "Poros abertos"],
      q2: "Quando você quer começar?", o2: ["Esta semana", "Este mês", "Só pesquisando"],
      done: "Tudo certo, Juliana!", doneSub: "Agora é só falar com a nossa equipe.", wa: "Falar no WhatsApp", online: "online",
      msg: "Oi! Meu nome é Juliana. Quero tratar manchas e começar esta semana.",
      card: "Novo contato · Juliana", cardSub: "Manchas · quer começar esta semana", hot: "Pronta para marcar",
    },
    s2: {
      caps: ["O contato vira horário.", "Com a ficha do paciente pronta.", "E a oferta da consulta anotada."],
      title: "Agenda", day: "Quinta-feira", docs: ["Dra. Helena", "Dr. Rafael"], lead: "Juliana", leadSub: "Manchas · veio do Instagram",
      ok: "Marcado", file: "Juliana Reis", rows: [["Veio de", "Anúncio do Instagram"], ["Procura", "Tratar manchas"], ["Horário", "Quinta, às 14h"]],
      offer: "Oferecido na consulta", offers: [["Peeling químico", "Aceitou"], ["Skinbooster", "Vai pensar"]], to: "entra na fila de retorno",
    },
    s3: {
      caps: ["Quem chamar hoje? A Cliva já sabe.", "A mensagem já vem escrita.", "E você vê quanto falta para a meta."],
      title: ["pacientes para chamar hoje", "pacientes para chamar hoje"], rows: [["Marcos", "Perguntou o preço e não marcou"], ["Bruna", "Faltou ontem"], ["Sônia", "Hora do retorno"]],
      msg: "Oi, Marcos! Abriu um horário sábado, às 10h. Quer que eu reserve para você?", send: "Enviar", reply: "Quero sim! 🙌",
      goal: "Meta do mês", of: "de R$ 60 mil", val: (v: number) => `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} mil`,
      left: (v: number) => `Faltam R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} mil`, team: [["Carla", 0.92], ["Bianca", 0.61], ["Rafael", 0.48]] as [string, number][], top: "quem mais vendeu",
    },
  },
  es: {
    clinic: "Clínica Bienestar", fake: "Datos ficticios",
    s1: {
      caps: ["9:14 pm. Tu clínica ya cerró.", "El quiz contesta al momento.", "Llega con el caso explicado."],
      q1: "¿Qué te gustaría mejorar en tu piel?", o1: ["Manchas", "Acné", "Líneas finas", "Poros abiertos"],
      q2: "¿Cuándo quieres empezar?", o2: ["Esta semana", "Este mes", "Solo investigo"],
      done: "¡Listo, Juliana!", doneSub: "Ahora solo habla con nuestro equipo.", wa: "Hablar por WhatsApp", online: "en línea",
      msg: "¡Hola! Me llamo Juliana. Quiero tratar manchas y empezar esta semana.",
      card: "Nuevo contacto · Juliana", cardSub: "Manchas · quiere empezar esta semana", hot: "Lista para agendar",
    },
    s2: {
      caps: ["El contacto se vuelve cita.", "Con el expediente listo.", "Y lo ofrecido, anotado."],
      title: "Agenda", day: "Jueves", docs: ["Dra. Helena", "Dr. Rafael"], lead: "Juliana", leadSub: "Manchas · vino de Instagram",
      ok: "Agendada", file: "Juliana Reyes", rows: [["Vino de", "Anuncio de Instagram"], ["Busca", "Tratar manchas"], ["Cita", "Jueves, 2 pm"]],
      offer: "Ofrecido en la consulta", offers: [["Peeling químico", "Aceptó"], ["Skinbooster", "Lo va a pensar"]], to: "pasa a seguimiento",
    },
    s3: {
      caps: ["¿A quién escribir hoy? Cliva ya sabe.", "El mensaje ya viene escrito.", "Y ves cuánto falta para la meta."],
      title: ["pacientes por contactar hoy", "pacientes por contactar hoy"], rows: [["Marcos", "Preguntó el precio y no agendó"], ["Bruna", "Faltó ayer"], ["Sonia", "Le toca su control"]],
      msg: "¡Hola, Marcos! Se abrió un lugar el sábado a las 10 am. ¿Te lo reservo?", send: "Enviar", reply: "¡Sí, por favor! 🙌",
      goal: "Meta del mes", of: "de $250 mil", val: (v: number) => `$${Math.round(v * 4.1667)} mil`,
      left: (v: number) => `Faltan $${Math.round(v * 4.1667)} mil`, team: [["Carla", 0.92], ["Bianca", 0.61], ["Rafael", 0.48]] as [string, number][], top: "quien más vendió",
    },
  },
};

/* ------------------------------ peças ------------------------------ */

function Caption({ t, list }: { t: number; list: [string, number, number][] }) {
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: 20, height: 60 }}>
      {list.map(([text, a, b]) => {
        const o = span(t, a, b, 0.4);
        if (o <= 0) return null;
        return (
          <p key={text} style={{ position: "absolute", inset: 0, padding: "0 22px", textAlign: "center", fontSize: 23, lineHeight: 1.16, fontWeight: 800, letterSpacing: "-0.025em", color: INK, opacity: o, transform: `translateY(${lerp(10, 0, out(seg(t, a, a + 0.4)))}px)`, textWrap: "balance" as never }}>
            {text}
          </p>
        );
      })}
    </div>
  );
}

// Dedo: círculo que encosta no instante `at`.
function Tap({ t, at, x, y }: { t: number; at: number; x: number; y: number }) {
  const o = span(t, at - 0.55, at + 0.4, 0.2);
  if (o <= 0) return null;
  const k = io(seg(t, at - 0.55, at - 0.05));
  const press = 1 - 0.22 * Math.sin(Math.PI * seg(t, at - 0.1, at + 0.2));
  const ring = seg(t, at, at + 0.4);
  return (
    <div style={{ position: "absolute", left: lerp(x + 46, x, k), top: lerp(y + 60, y, k), opacity: o, zIndex: 50 }}>
      {ring > 0 && <div style={{ position: "absolute", left: -26, top: -26, width: 52, height: 52, borderRadius: 99, border: `2px solid ${BRAND}`, opacity: 1 - ring, transform: `scale(${0.5 + ring * 0.8})` }} />}
      <div style={{ position: "absolute", left: -15, top: -15, width: 30, height: 30, borderRadius: 99, background: "rgba(11,43,42,.28)", border: "2px solid rgba(255,255,255,.9)", boxShadow: "0 4px 12px rgba(0,0,0,.18)", transform: `scale(${press})` }} />
    </div>
  );
}

const card: React.CSSProperties = { background: "#fff", borderRadius: 20, boxShadow: "0 22px 44px -22px rgba(6,48,46,.38), 0 0 0 1px rgba(6,48,46,.05)" };

/* ------------------------------ cena 1 ------------------------------ */

function Cena1({ t, L }: { t: number; L: (typeof TX)["pt"] }) {
  const x = L.s1;
  const up = out(seg(t, 0.1, 0.9));
  const T1 = 2.15, T2 = 3.55, T3 = 4.75;
  const screen = (from: number, to: number) => {
    const a = from < 0 ? 1 : out(seg(t, from, from + 0.35));
    const b = out(seg(t, to, to + 0.35));
    return { opacity: Math.min(a, 1 - b), transform: `translateX(${lerp(40, 0, a) - 40 * b}px)` } as React.CSSProperties;
  };
  const PW = 216, PX = (W - PW) / 2;
  const opt = (label: string, i: number, hitAt?: number) => {
    const on = hitAt !== undefined && t >= hitAt;
    return (
      <div key={label} style={{ marginTop: 7, height: 34, borderRadius: 11, border: `1.5px solid ${on ? BRAND : "#E2E8F0"}`, background: on ? "#E6F4F1" : "#fff", display: "flex", alignItems: "center", padding: "0 11px", fontSize: 11.5, fontWeight: 600, color: "#1e293b" }}>
        <span style={{ flex: 1 }}>{label}</span>
        {on && <Check size={14} color={BRAND} strokeWidth={3} />}
      </div>
    );
  };
  const lift = io(seg(t, 5.75, 6.3));
  const cardIn = out(seg(t, 5.95, 6.5));
  return (
    <>
      <Caption t={t} list={[[x.caps[0], 0, 1.75], [x.caps[1], 1.75, 4.9], [x.caps[2], 4.9, 9.6]]} />
      <div style={{ position: "absolute", left: 24, top: 86, opacity: span(t, 0.35, 5.2), display: "flex" }}>
        <span style={{ ...card, borderRadius: 99, width: 34, height: 34, display: "flex", alignItems: "center", justifyContent: "center" }}><Moon size={16} color="#6B5BB5" fill="#CFC6F2" /></span>
      </div>
      <div style={{ position: "absolute", left: PX, top: lerp(H, 92, up) - lift * 14, width: PW, height: 440, borderRadius: 34, background: "#0B2322", padding: 7, boxShadow: "0 30px 60px -20px rgba(6,48,46,.5)" }}>
        <div style={{ position: "relative", height: "100%", borderRadius: 28, background: t > T3 + 0.2 ? "#EAE4DA" : "#FBFDFC", overflow: "hidden" }}>
          {/* quiz */}
          <div style={{ position: "absolute", inset: 0, padding: "16px 15px", opacity: 1 - out(seg(t, T3 + 0.05, T3 + 0.3)) }}>
            <p style={{ fontSize: 10.5, fontWeight: 700, color: "#334155" }}>{L.clinic}</p>
            <div style={{ height: 4, borderRadius: 9, background: "#E6EDEB", marginTop: 7, overflow: "hidden" }}>
              <div style={{ height: "100%", borderRadius: 9, background: BRAND, width: `${lerp(33, 66, io(seg(t, T1 + 0.2, T1 + 0.6))) + lerp(0, 34, io(seg(t, T2 + 0.2, T2 + 0.6)))}%` }} />
            </div>
            <div style={{ position: "absolute", left: 15, right: 15, top: 50, ...screen(-1, T1 + 0.28) }}>
              <p style={{ fontSize: 16, lineHeight: 1.2, fontWeight: 800, letterSpacing: "-0.02em", color: "#0f172a", marginBottom: 12 }}>{x.q1}</p>
              {x.o1.map((o, i) => opt(o, i, i === 0 ? T1 : undefined))}
            </div>
            <div style={{ position: "absolute", left: 15, right: 15, top: 50, ...screen(T1 + 0.4, T2 + 0.28), ...(t < T1 + 0.4 ? { opacity: 0 } : {}) }}>
              <p style={{ fontSize: 16, lineHeight: 1.2, fontWeight: 800, letterSpacing: "-0.02em", color: "#0f172a", marginBottom: 12 }}>{x.q2}</p>
              {x.o2.map((o, i) => opt(o, i, i === 0 ? T2 : undefined))}
            </div>
            <div style={{ position: "absolute", left: 15, right: 15, top: 66, textAlign: "center", ...screen(T2 + 0.4, 99), ...(t < T2 + 0.4 ? { opacity: 0 } : {}) }}>
              <div style={{ margin: "0 auto", width: 48, height: 48, borderRadius: 99, background: "#E6F4F1", display: "flex", alignItems: "center", justifyContent: "center" }}><Check size={26} color={BRAND} strokeWidth={3} /></div>
              <p style={{ fontSize: 17, fontWeight: 800, letterSpacing: "-0.02em", color: "#0f172a", marginTop: 12 }}>{x.done}</p>
              <p style={{ fontSize: 11.5, color: "#64748b", marginTop: 5, lineHeight: 1.35 }}>{x.doneSub}</p>
              <div style={{ marginTop: 18, height: 42, borderRadius: 13, background: "#22A45D", color: "#fff", fontSize: 12.5, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}><MessageCircle size={15} /> {x.wa}</div>
            </div>
          </div>
          {/* whatsapp */}
          <div style={{ position: "absolute", inset: 0, opacity: out(seg(t, T3 + 0.15, T3 + 0.4)) }}>
            <div style={{ background: "#0B5F55", color: "#fff", padding: "15px 14px 10px", display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ width: 28, height: 28, borderRadius: 99, background: "#CDEBE0", color: BRAND, fontWeight: 800, fontSize: 12, display: "flex", alignItems: "center", justifyContent: "center" }}>{L.clinic.split(" ")[1][0]}</span>
              <div><p style={{ fontSize: 11.5, fontWeight: 700 }}>{L.clinic}</p><p style={{ fontSize: 9, opacity: 0.8 }}>{x.online}</p></div>
            </div>
            <div style={{ position: "absolute", right: 10, top: 72, width: 158, background: "#D9FDD3", borderRadius: "13px 3px 13px 13px", padding: "9px 10px 6px", fontSize: 11.5, lineHeight: 1.38, color: "#12302b", transformOrigin: "100% 0", transform: `scale(${lerp(0.7, 1, out(seg(t, T3 + 0.35, T3 + 0.7)))})`, opacity: seg(t, T3 + 0.35, T3 + 0.5), boxShadow: "0 1px 2px rgba(0,0,0,.12)" }}>
              {x.msg}<p style={{ textAlign: "right", fontSize: 9, color: "#5b8a80", marginTop: 2 }}>21:16 <span style={{ color: "#3FA2D8" }}>✓✓</span></p>
            </div>
          </div>
        </div>
      </div>
      <Tap t={t} at={T1} x={W / 2 + 20} y={92 + 130} />
      <Tap t={t} at={T2} x={W / 2 + 20} y={92 + 118} />
      <Tap t={t} at={T3} x={W / 2} y={92 + 234} />
      {cardIn > 0 && (
        <div style={{ ...card, position: "absolute", left: 24, right: 24, bottom: 40, padding: 14, opacity: cardIn, transform: `translateY(${lerp(50, 0, cardIn)}px)`, display: "flex", gap: 12, alignItems: "center", zIndex: 20 }}>
          <span style={{ width: 44, height: 44, borderRadius: 99, background: "linear-gradient(140deg,#D6F3E6,#9EDFC4)", color: "#0C5F5C", fontWeight: 800, fontSize: 17, display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}>J</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ fontSize: 14, fontWeight: 800, color: "#0f172a" }}>{x.card}</p>
            <p style={{ fontSize: 11.5, color: "#64748b", marginTop: 1 }}>{x.cardSub}</p>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 5, marginTop: 7, background: "#E6F6EE", color: "#0B7A4B", borderRadius: 99, fontSize: 11, fontWeight: 700, padding: "4px 10px", opacity: out(seg(t, 6.7, 7)), transform: `scale(${lerp(0.8, 1, out(seg(t, 6.7, 7.05)))})`, transformOrigin: "0 50%" }}><Sparkles size={12} /> {x.hot}</span>
          </div>
        </div>
      )}
    </>
  );
}

/* ------------------------------ cena 2 ------------------------------ */

function Cena2({ t, L }: { t: number; L: (typeof TX)["pt"] }) {
  const x = L.s2;
  const inn = out(seg(t, 0.1, 0.8));
  const drag = io(seg(t, 1.35, 2.3));
  const dropped = t >= 2.3;
  const sheet = out(seg(t, 3.1, 3.7));
  const sheet2 = io(seg(t, 5.5, 6));
  // agenda
  const rise = -52 * io(seg(t, 2.6, 3.1));
  const AX = 24, AY = 148 + rise, AW = W - 48, ROW = 50, COL = (AW - 46) / 2;
  const slotX = AX + 38 + 4, slotY = AY + 46 + ROW * 2 + 3;
  const appt = (col: number, row: number, dur: number, name: string, c: string) => (
    <div key={name} style={{ position: "absolute", left: 38 + col * (COL + 4) + 4, top: 46 + row * ROW + 3, width: COL - 4, height: dur * ROW - 6, borderRadius: 10, background: `${c}1c`, boxShadow: `inset 3px 0 0 ${c}`, padding: "6px 9px", fontSize: 11.5, fontWeight: 700, color: "#1e293b" }}>{name}</div>
  );
  return (
    <>
      <Caption t={t} list={[[x.caps[0], 0, 3.15], [x.caps[1], 3.15, 5.55], [x.caps[2], 5.55, 9.6]]} />
      <div style={{ ...card, position: "absolute", left: AX, top: AY + lerp(40, 0, inn), width: AW, height: 46 + ROW * 4 + 44, opacity: inn, overflow: "hidden" }}>
        <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 42, borderBottom: "1px solid #EEF2F1", display: "flex", alignItems: "center", gap: 7, padding: "0 12px" }}>
          <CalendarDays size={15} color={BRAND} /><span style={{ fontSize: 12.5, fontWeight: 800, color: "#0f172a" }}>{x.day}</span>
          <span style={{ marginLeft: "auto", display: "flex", gap: 10 }}>
            {x.docs.map((d, i) => <span key={d} style={{ fontSize: 10.5, fontWeight: 600, color: "#475569", display: "flex", alignItems: "center", gap: 4 }}><i style={{ width: 7, height: 7, borderRadius: 9, background: i ? "#7C6BC4" : BRAND }} />{d}</span>)}
          </span>
        </div>
        {["12:00", "13:00", "14:00", "15:00", "16:00"].map((h, i) => (
          <div key={h} style={{ position: "absolute", left: 0, right: 0, top: 46 + i * ROW, borderTop: i ? "1px dashed #E8EEEC" : undefined }}><span style={{ position: "absolute", left: 9, top: 4, fontSize: 9, color: "#94a3b8", fontVariantNumeric: "tabular-nums" }}>{h}</span></div>
        ))}
        {appt(0, 0, 1, "Renata S.", BRAND)}
        {appt(1, 0, 1.5, "Larissa F.", "#7C6BC4")}
        {appt(1, 2, 1, "Paula M.", "#7C6BC4")}
        {appt(0, 3, 1, "Marcos T.", BRAND)}
        {/* encaixe livre */}
        <div style={{ position: "absolute", left: 38 + 4, top: 46 + 2 * ROW + 3, width: COL - 4, height: ROW - 6, borderRadius: 10, border: `1.5px dashed ${BRAND}`, opacity: dropped ? 0 : 0.25 + 0.6 * drag }} />
      </div>
      {/* contato arrastado */}
      {(() => {
        const w = lerp(230, COL - 4, drag), h = lerp(56, ROW - 6, drag);
        const px = lerp((W - 230) / 2, slotX, drag), py = lerp(86, slotY, drag);
        const pop = dropped ? 1 + 0.05 * Math.sin(Math.PI * seg(t, 2.3, 2.6)) : 1;
        return (
          <div style={{ ...card, position: "absolute", left: px, top: py, width: w, height: h, borderRadius: lerp(16, 10, drag), opacity: out(seg(t, 0.5, 0.9)), transform: `scale(${pop}) rotate(${Math.sin(Math.PI * drag) * -3}deg)`, background: dropped ? "#DDF3EC" : "#fff", boxShadow: dropped ? `inset 3px 0 0 ${BRAND}` : card.boxShadow, display: "flex", alignItems: "center", gap: 10, padding: `0 ${lerp(12, 9, drag)}px`, overflow: "hidden", zIndex: 10 }}>
            <span style={{ width: lerp(34, 0, drag), opacity: 1 - drag, height: 34, borderRadius: 99, background: "linear-gradient(140deg,#D6F3E6,#9EDFC4)", color: "#0C5F5C", fontWeight: 800, fontSize: 14, display: "flex", alignItems: "center", justifyContent: "center", flex: "none", overflow: "hidden", marginRight: lerp(0, -10, drag) }}>J</span>
            <div style={{ minWidth: 0, whiteSpace: "nowrap" }}>
              <p style={{ fontSize: lerp(13.5, 11.5, drag), fontWeight: 800, color: "#0f172a" }}>{x.lead}</p>
              <p style={{ fontSize: lerp(11, 10, drag), color: dropped ? "#0B7A4B" : "#64748b", fontWeight: dropped ? 700 : 400, display: "flex", alignItems: "center", gap: 3 }}>{dropped ? <><Check size={11} strokeWidth={3} /> {x.ok}</> : x.leadSub}</p>
            </div>
          </div>
        );
      })()}
      {t > 0.8 && t < 2.6 && <div style={{ position: "absolute", left: lerp((W - 230) / 2 + 190, slotX + COL - 26, drag), top: lerp(130, slotY + 34, drag), width: 28, height: 28, borderRadius: 99, background: "rgba(11,43,42,.28)", border: "2px solid rgba(255,255,255,.9)", opacity: span(t, 0.85, 2.6, 0.2), zIndex: 30 }} />}
      {/* ficha */}
      {sheet > 0 && (
        <div style={{ ...card, position: "absolute", left: 14, right: 14, bottom: lerp(-240, -18, sheet), height: lerp(212, 262, sheet2), borderRadius: 24, padding: "16px 18px", zIndex: 20 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 11 }}>
            <span style={{ width: 40, height: 40, borderRadius: 99, background: "linear-gradient(140deg,#D6F3E6,#9EDFC4)", color: "#0C5F5C", fontWeight: 800, fontSize: 16, display: "flex", alignItems: "center", justifyContent: "center" }}>J</span>
            <div><p style={{ fontSize: 15.5, fontWeight: 800, color: "#0f172a", letterSpacing: "-0.01em" }}>{x.file}</p><p style={{ fontSize: 11, color: "#0B7A4B", fontWeight: 600, display: "flex", gap: 4, alignItems: "center" }}><Check size={11} strokeWidth={3} /> {x.ok}</p></div>
          </div>
          <div style={{ position: "relative", marginTop: 12 }}>
            <div style={{ opacity: 1 - sheet2, position: "absolute", left: 0, right: 0 }}>
              {x.rows.map(([a, b], i) => {
                const o = out(seg(t, 3.5 + i * 0.22, 3.85 + i * 0.22));
                return (
                  <div key={a} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "9px 0", borderTop: "1px solid #EEF2F1", fontSize: 12.5, opacity: o, transform: `translateY(${lerp(8, 0, o)}px)` }}>
                    <span style={{ color: "#64748b" }}>{a}</span><span style={{ fontWeight: 700, color: "#0f172a", display: "flex", gap: 5, alignItems: "center" }}>{i === 0 && <Megaphone size={13} color={BRAND} />}{b}</span>
                  </div>
                );
              })}
            </div>
            <div style={{ opacity: sheet2 }}>
              <p style={{ fontSize: 12, fontWeight: 700, color: "#475569", marginBottom: 8 }}>{x.offer}</p>
              {x.offers.map(([a, b], i) => {
                const o = out(seg(t, 5.9 + i * 0.45, 6.25 + i * 0.45));
                return (
                  <div key={a} style={{ border: `1.5px solid ${i ? "#F3E3C2" : "#BFE7D5"}`, background: i ? "#FFFBF2" : "#F1FBF6", borderRadius: 13, padding: "9px 12px", marginTop: 7, display: "flex", alignItems: "center", justifyContent: "space-between", opacity: o, transform: `translateX(${lerp(20, 0, o)}px)` }}>
                    <div><p style={{ fontSize: 13, fontWeight: 700, color: "#0f172a" }}>{a}</p>{i === 1 && <p style={{ fontSize: 10.5, color: "#92600A", marginTop: 1, display: "flex", gap: 3, alignItems: "center", opacity: out(seg(t, 6.9, 7.2)) }}><RotateCcw size={10} /> {x.to}</p>}</div>
                    <span style={{ fontSize: 11, fontWeight: 700, borderRadius: 99, padding: "4px 10px", background: i ? "#FBEBC8" : "#D3F2E2", color: i ? "#92600A" : "#0B7A4B" }}>{b}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/* ------------------------------ cena 3 ------------------------------ */

function Cena3({ t, L }: { t: number; L: (typeof TX)["pt"] }) {
  const x = L.s3;
  const inn = out(seg(t, 0.1, 0.8));
  const openMsg = io(seg(t, 2.15, 2.6));
  const sent = t >= 3.95;
  const gone = io(seg(t, 4.75, 5.15));
  const toGoal = io(seg(t, 5.35, 5.9));
  const pct = lerp(0.64, 0.82, io(seg(t, 6.1, 7.3)));
  const R = 62, C = 2 * Math.PI * R;
  return (
    <>
      <Caption t={t} list={[[x.caps[0], 0, 2.2], [x.caps[1], 2.2, 5.4], [x.caps[2], 5.4, 9.6]]} />
      {/* fila do dia */}
      <div style={{ ...card, position: "absolute", left: 22, right: 22, top: 88 + lerp(40, 0, inn), opacity: inn * (1 - toGoal), transform: `translateX(${-60 * toGoal}px)`, padding: 16 }}>
        <p style={{ fontSize: 14, fontWeight: 800, color: "#0f172a", display: "flex", alignItems: "center", gap: 8, letterSpacing: "-0.01em" }}>
          <span style={{ background: BRAND, color: "#fff", borderRadius: 9, minWidth: 26, height: 26, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 13 }}>{gone > 0.5 ? 2 : 3}</span>{x.title[0]}
        </p>
        {x.rows.map(([n, why], i) => {
          const o = out(seg(t, 0.6 + i * 0.16, 1 + i * 0.16));
          const me = i === 0;
          const h = me ? lerp(50, 182, openMsg) * (1 - gone) : 50;
          return (
            <div key={n} style={{ opacity: o * (me ? 1 - gone : 1), height: h, overflow: "hidden", marginTop: me ? 10 * (1 - gone) + 4 : 4, borderRadius: 15, background: me && openMsg > 0 ? "#F4FAF8" : "#fff", border: `1.5px solid ${me && openMsg > 0 ? "#BFE3DC" : "#EEF2F1"}` }}>
              <div style={{ height: 47, display: "flex", alignItems: "center", gap: 10, padding: "0 11px" }}>
                <span style={{ width: 32, height: 32, borderRadius: 99, background: ["#DDF3EC", "#EDE8FB", "#FDEBD3"][i], color: ["#0C5F5C", "#5B4AA8", "#92600A"][i], fontWeight: 800, fontSize: 13, display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}>{n[0]}</span>
                <div style={{ flex: 1, minWidth: 0 }}><p style={{ fontSize: 13, fontWeight: 800, color: "#0f172a" }}>{n}</p><p style={{ fontSize: 10.5, color: "#64748b", whiteSpace: "nowrap" }}>{why}</p></div>
                <span style={{ width: 34, height: 34, borderRadius: 99, background: "#22A45D", display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}><MessageCircle size={16} color="#fff" /></span>
              </div>
              {me && (
                <div style={{ padding: "2px 11px 0", opacity: seg(t, 2.4, 2.7) }}>
                  <div style={{ background: "#D9FDD3", borderRadius: "13px 3px 13px 13px", padding: "9px 11px", fontSize: 12, lineHeight: 1.38, color: "#12302b", marginLeft: 30 }}>{x.msg}</div>
                  {!sent ? (
                    <div style={{ marginTop: 9, height: 38, borderRadius: 12, background: "#22A45D", color: "#fff", fontWeight: 700, fontSize: 13, display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}><Send size={14} /> {x.send}</div>
                  ) : (
                    <div style={{ marginTop: 9, display: "inline-block", background: "#fff", borderRadius: "3px 13px 13px 13px", padding: "9px 13px", fontSize: 12.5, fontWeight: 600, color: "#12302b", boxShadow: "0 1px 3px rgba(0,0,0,.14)", transformOrigin: "0 0", transform: `scale(${lerp(0.6, 1, out(seg(t, 4.2, 4.5)))})`, opacity: seg(t, 4.2, 4.35) }}>{x.reply}</div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <Tap t={t} at={2.1} x={W - 22 - 16 - 11 - 18} y={88 + 16 + 26 + 14 + 24} />
      <Tap t={t} at={3.9} x={W / 2} y={88 + 16 + 26 + 14 + 144} />
      {/* meta */}
      {toGoal > 0 && (
        <div style={{ ...card, position: "absolute", left: 22, right: 22, top: 96, padding: 18, opacity: toGoal, transform: `translateX(${lerp(60, 0, toGoal)}px)` }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <div style={{ position: "relative", width: 136, height: 136, flex: "none" }}>
              <svg viewBox="0 0 144 144" width="136" height="136" style={{ transform: "rotate(-90deg)" }}>
                <circle cx="72" cy="72" r={R} fill="none" stroke="#E6EFEC" strokeWidth="14" />
                <circle cx="72" cy="72" r={R} fill="none" stroke={BRAND} strokeWidth="14" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - pct)} />
              </svg>
              <p style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 30, fontWeight: 800, letterSpacing: "-0.04em", color: "#0f172a", fontVariantNumeric: "tabular-nums" }}>{Math.round(pct * 100)}%</p>
            </div>
            <div style={{ minWidth: 0 }}>
              <p style={{ fontSize: 12, fontWeight: 600, color: "#64748b" }}>{x.goal}</p>
              <p style={{ fontSize: 21, fontWeight: 800, letterSpacing: "-0.03em", color: "#0f172a", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{x.val(pct * 60)}</p>
              <p style={{ fontSize: 12, color: "#64748b" }}>{x.of}</p>
              <p style={{ marginTop: 8, display: "inline-block", fontSize: 11, fontWeight: 700, color: "#92600A", background: "#FDF1D8", borderRadius: 99, padding: "4px 9px", whiteSpace: "nowrap" }}>{x.left((1 - pct) * 60)}</p>
            </div>
          </div>
          <div style={{ marginTop: 14, borderTop: "1px solid #EEF2F1", paddingTop: 6 }}>
            {x.team.map(([n, v], i) => (
              <div key={n} style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 11 }}>
                <span style={{ width: 52, fontSize: 12.5, fontWeight: 700, color: "#0f172a" }}>{n}</span>
                <div style={{ flex: 1, height: 11, borderRadius: 9, background: "#EEF3F1", overflow: "hidden" }}><div style={{ height: "100%", borderRadius: 9, width: `${v * 100 * out(seg(t, 6 + i * 0.15, 7 + i * 0.15))}%`, background: i ? "#8FCFC0" : BRAND }} /></div>
              </div>
            ))}
            <p style={{ marginTop: 13, fontSize: 11.5, color: "#92600A", fontWeight: 700, display: "flex", alignItems: "center", gap: 5, opacity: out(seg(t, 7.1, 7.5)) }}><Crown size={14} fill="#F4C95D" color="#B7821A" /> Carla: {x.top}</p>
          </div>
        </div>
      )}
    </>
  );
}

/* ------------------------------ palco ------------------------------ */

export function Palco({ s, lang, t }: { s: 1 | 2 | 3; lang: Lang; t: number }) {
  const L = TX[lang] as (typeof TX)["pt"];
  const d = DUR[s];
  const fade = Math.min(seg(t, 0, 0.15), 1 - seg(t, d - 0.35, d));
  return (
    <div style={{ position: "relative", width: W, height: H, overflow: "hidden", background: "linear-gradient(165deg,#DDF1E8 0%,#EEF8F4 45%,#D5EDE9 100%)", fontFamily: "var(--font-sans)" }}>
      <div style={{ position: "absolute", width: 300, height: 300, borderRadius: 999, right: -120, top: 120, background: "radial-gradient(circle,rgba(255,255,255,.9),rgba(255,255,255,0) 70%)" }} />
      <div style={{ position: "absolute", inset: 0, opacity: fade }}>
        {s === 1 && <Cena1 t={t} L={L} />}
        {s === 2 && <Cena2 t={t} L={L} />}
        {s === 3 && <Cena3 t={t} L={L} />}
      </div>
      <p style={{ position: "absolute", left: 0, right: 0, bottom: 7, textAlign: "center", fontSize: 9, fontWeight: 600, color: "rgba(11,43,42,.5)", zIndex: 60 }}><span style={{ background: "rgba(238,248,244,.85)", borderRadius: 99, padding: "2px 8px" }}>{L.fake}</span></p>
    </div>
  );
}
