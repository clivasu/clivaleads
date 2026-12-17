import { z } from "zod";

// Ficha do paciente (clínicas de estética/saúde). Pura: usada no servidor e na tela.

export const onlyDigits = (v: string) => (v ?? "").replace(/\D/g, "");

export function isValidCpf(raw: string): boolean {
  const c = onlyDigits(raw);
  if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false;
  const dv = (len: number) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(c[i]) * (len + 1 - i);
    const r = (sum * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(9) === Number(c[9]) && dv(10) === Number(c[10]);
}

export function formatCpf(raw: string): string {
  const c = onlyDigits(raw).slice(0, 11);
  return c.replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})\.(\d{3})(\d)/, "$1.$2.$3").replace(/(\d{3})\.(\d{3})\.(\d{3})(\d{1,2})$/, "$1.$2.$3-$4");
}

export function formatPhone(raw: string): string {
  let d = onlyDigits(raw);
  if (d.length > 11 && d.startsWith("55")) d = d.slice(2);
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return raw ?? "";
}

export function ageFrom(birth: string | null | undefined, now = new Date()): number | null {
  if (!birth || !/^\d{4}-\d{2}-\d{2}$/.test(birth)) return null;
  const [y, m, d] = birth.split("-").map(Number);
  let age = now.getFullYear() - y;
  if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) age--;
  return age >= 0 && age < 130 ? age : null;
}

// ── Anamnese ─────────────────────────────────────────────────────────
// Opção de escala clínica: desenho (art, feito em SVG no código, sem arquivo
// guardado) ou amostra de cor (swatch).
export interface ScaleOpt { v: string; label: string; hint?: string; art?: string; swatch?: string }
export type AnamField =
  | { key: string; label: string; kind: "text"; placeholder?: string; long?: boolean; alertIfFilled?: boolean }
  | { key: string; label: string; kind: "flag"; alert?: boolean; hint?: string }
  | { key: string; label: string; kind: "select"; options: string[] }
  | { key: string; label: string; kind: "scale"; options: ScaleOpt[]; multi?: boolean; help?: string }
  | { key: string; label: string; kind: "number"; unit: string; min: number; max: number };

// Seções da ficha. As fichas extras (facial, corporal, capilar, laser) ficam
// fechadas até a profissional abrir; tudo vai no mesmo campo de anamnese
// (texto e escolhas, sem fotos), então não pesa no armazenamento.
export interface AnamSection { title: string; extra?: boolean; fields: AnamField[] }
const SCALE_PICK = "Toque para marcar; toque de novo para desmarcar.";
export const ANAMNESIS: AnamSection[] = [
  {
    title: "Saúde geral",
    fields: [
      { key: "queixa", label: "Queixa principal / objetivo", kind: "text", long: true, placeholder: "O que a paciente quer tratar e o que espera do resultado" },
      { key: "alergias", label: "Alergias (medicamentos, cosméticos, látex, anestésicos)", kind: "text", alertIfFilled: true, placeholder: "Nenhuma conhecida" },
      { key: "medicamentos", label: "Medicamentos em uso", kind: "text", long: true },
      { key: "doencas", label: "Doenças / condições (diabetes, hipertensão, tireoide…)", kind: "text", long: true },
      { key: "cirurgias", label: "Cirurgias e internações anteriores", kind: "text" },
      { key: "gestante", label: "Gestante", kind: "flag", alert: true },
      { key: "lactante", label: "Amamentando", kind: "flag", alert: true },
      { key: "anticoagulante", label: "Usa anticoagulante / AAS", kind: "flag", alert: true },
      { key: "isotretinoina", label: "Usou isotretinoína (Roacutan) nos últimos 6 meses", kind: "flag", alert: true },
      { key: "queloide", label: "Tendência a queloide ou má cicatrização", kind: "flag", alert: true },
      { key: "herpes", label: "Herpes recorrente", kind: "flag", alert: true },
      { key: "autoimune", label: "Doença autoimune", kind: "flag", alert: true },
      { key: "marcapasso", label: "Marca-passo ou implante metálico", kind: "flag", alert: true },
      { key: "epilepsia", label: "Epilepsia / convulsões", kind: "flag", alert: true },
      { key: "fumante", label: "Fumante", kind: "flag" },
      { key: "alcool", label: "Consome álcool com frequência", kind: "flag" },
    ],
  },
  {
    title: "Avaliação estética",
    fields: [
      { key: "tipo_pele", label: "Tipo de pele", kind: "select", options: ["", "Normal", "Seca", "Oleosa", "Mista", "Sensível", "Acneica"] },
      { key: "fototipo", label: "Fototipo (Fitzpatrick)", kind: "scale", options: [
        { v: "I", label: "I", hint: "Sempre queima, nunca bronzeia", swatch: "#f6e0cf" },
        { v: "II", label: "II", hint: "Queima fácil, bronzeia pouco", swatch: "#ecc7a8" },
        { v: "III", label: "III", hint: "Queima às vezes, bronzeia aos poucos", swatch: "#d6a57e" },
        { v: "IV", label: "IV", hint: "Raramente queima, bronzeia fácil", swatch: "#b37c53" },
        { v: "V", label: "V", hint: "Quase nunca queima", swatch: "#7f5237" },
        { v: "VI", label: "VI", hint: "Nunca queima", swatch: "#4a2e20" },
      ] },
      { key: "protetor", label: "Usa protetor solar diariamente", kind: "flag" },
      { key: "exposicao_solar", label: "Exposição ao sol", kind: "select", options: ["", "Baixa", "Moderada", "Alta"] },
      { key: "rotina", label: "Rotina de cuidados / produtos em uso", kind: "text", long: true },
      { key: "procedimentos_anteriores", label: "Procedimentos estéticos anteriores (e reações)", kind: "text", long: true },
      { key: "observacoes_clinicas", label: "Observações clínicas da profissional", kind: "text", long: true },
    ],
  },
  {
    title: "Ficha facial",
    extra: true,
    fields: [
      { key: "baumann_o", label: "Oleosidade (Baumann)", kind: "scale", options: [{ v: "O", label: "Oleosa" }, { v: "D", label: "Seca" }] },
      { key: "baumann_s", label: "Sensibilidade (Baumann)", kind: "scale", options: [{ v: "S", label: "Sensível" }, { v: "R", label: "Resistente" }] },
      { key: "baumann_p", label: "Pigmentação (Baumann)", kind: "scale", options: [{ v: "P", label: "Pigmentada" }, { v: "N", label: "Não pigmentada" }] },
      { key: "baumann_w", label: "Rugas (Baumann)", kind: "scale", options: [{ v: "W", label: "Com rugas" }, { v: "T", label: "Firme" }] },
      { key: "acne_grau", label: "Grau da acne", kind: "scale", options: [
        { v: "0", label: "Sem acne" },
        { v: "I", label: "Grau I", hint: "Cravos, sem inflamação" },
        { v: "II", label: "Grau II", hint: "Pápulas e pústulas" },
        { v: "III", label: "Grau III", hint: "Nódulos e cistos" },
        { v: "IV", label: "Grau IV", hint: "Conglobata, lesões unidas" },
        { v: "V", label: "Grau V", hint: "Fulminans, com febre e dor" },
      ] },
      { key: "acne_cicatrizes", label: "Cicatrizes de acne", kind: "scale", multi: true, help: SCALE_PICK, options: [
        { v: "icepick", label: "Icepick", hint: "Furinho fundo e estreito", art: "scar-icepick" },
        { v: "boxcar", label: "Boxcar", hint: "Depressão de borda reta", art: "scar-boxcar" },
        { v: "rolling", label: "Rolling", hint: "Ondulada, borda suave", art: "scar-rolling" },
        { v: "hipertrofica", label: "Hipertrófica", hint: "Elevada", art: "scar-hyper" },
      ] },
      { key: "rosacea_subtipo", label: "Rosácea: subtipo", kind: "scale", multi: true, options: [
        { v: "eritemato", label: "Vascular", hint: "Eritemato-telangiectásica: vermelhidão e vasinhos" },
        { v: "papulo", label: "Inflamatória", hint: "Pápulo-pustulosa: bolinhas inflamadas" },
        { v: "fimatosa", label: "Fimatosa", hint: "Pele espessa, nariz" },
        { v: "ocular", label: "Ocular", hint: "Olhos irritados" },
      ] },
      { key: "rosacea_grau", label: "Rosácea: intensidade", kind: "scale", options: [{ v: "leve", label: "Leve" }, { v: "moderada", label: "Moderada" }, { v: "grave", label: "Grave" }] },
      { key: "mancha_tipo", label: "Tipo de mancha", kind: "select", options: ["", "Melasma", "Mancha pós-inflamatória (pós-acne)", "Mancha solar (lentigo)", "Sardas (efélides)", "Outra"] },
      { key: "mancha_local", label: "Onde estão as manchas", kind: "scale", multi: true, options: [
        { v: "centrofacial", label: "Centrofacial", hint: "Testa, nariz, buço e queixo", art: "face-centro" },
        { v: "malar", label: "Malar", hint: "Maçãs do rosto", art: "face-malar" },
        { v: "mandibular", label: "Mandibular", hint: "Linha da mandíbula", art: "face-mandib" },
      ] },
      { key: "olheira_tipo", label: "Tipo de olheira", kind: "scale", multi: true, options: [
        { v: "pigmentada", label: "Pigmentada", hint: "Amarronzada", art: "eye-pigment" },
        { v: "vascular", label: "Vascular", hint: "Arroxeada ou azulada", art: "eye-vascular" },
        { v: "estrutural", label: "Estrutural", hint: "Sombra do sulco", art: "eye-structural" },
        { v: "mista", label: "Mista", hint: "Mais de um tipo", art: "eye-mixed" },
      ] },
      { key: "glogau", label: "Envelhecimento (Glogau)", kind: "scale", options: [
        { v: "I", label: "Tipo I", hint: "Sem rugas (20 a 30 anos)" },
        { v: "II", label: "Tipo II", hint: "Rugas em movimento (30 a 40)" },
        { v: "III", label: "Tipo III", hint: "Rugas em repouso (40 a 60)" },
        { v: "IV", label: "Tipo IV", hint: "Rugas em toda a face (60+)" },
      ] },
      { key: "obs_facial", label: "Observações da avaliação facial", kind: "text", long: true },
    ],
  },
  {
    title: "Ficha corporal",
    extra: true,
    fields: [
      { key: "peso", label: "Peso", kind: "number", unit: "kg", min: 20, max: 400 },
      { key: "altura", label: "Altura", kind: "number", unit: "cm", min: 100, max: 230 },
      { key: "gordura_distribuicao", label: "Distribuição de gordura", kind: "scale", options: [
        { v: "androide", label: "Androide (maçã)", hint: "Mais na barriga", art: "body-android" },
        { v: "ginoide", label: "Ginoide (pera)", hint: "Mais no quadril e coxas", art: "body-gynoid" },
      ] },
      { key: "cintura", label: "Cintura", kind: "number", unit: "cm", min: 30, max: 250 },
      { key: "quadril", label: "Quadril", kind: "number", unit: "cm", min: 40, max: 250 },
      { key: "abdome", label: "Abdome (umbigo)", kind: "number", unit: "cm", min: 30, max: 250 },
      { key: "braco", label: "Braço", kind: "number", unit: "cm", min: 10, max: 80 },
      { key: "coxa", label: "Coxa", kind: "number", unit: "cm", min: 20, max: 120 },
      { key: "celulite_grau", label: "Grau de celulite", kind: "scale", options: [
        { v: "1", label: "Grau 1", hint: "Só aparece ao apertar", art: "cel-1" },
        { v: "2", label: "Grau 2", hint: "Aparece em pé", art: "cel-2" },
        { v: "3", label: "Grau 3", hint: "Em pé e deitada", art: "cel-3" },
        { v: "4", label: "Grau 4", hint: "Nódulos e dor ao toque", art: "cel-4" },
      ] },
      { key: "estrias", label: "Estrias", kind: "scale", multi: true, options: [
        { v: "rubra", label: "Rubras", hint: "Recentes, avermelhadas", swatch: "#e7a3a8" },
        { v: "alba", label: "Albas", hint: "Antigas, esbranquiçadas", swatch: "#f2ebe4" },
      ] },
      { key: "flacidez", label: "Flacidez", kind: "scale", options: [{ v: "leve", label: "Leve" }, { v: "moderada", label: "Moderada" }, { v: "grave", label: "Grave" }] },
      { key: "diastase", label: "Teste de diástase abdominal", kind: "scale", options: [{ v: "negativo", label: "Negativo" }, { v: "positivo", label: "Positivo", hint: "Afastamento do músculo do abdome" }] },
      { key: "obs_corporal", label: "Observações da avaliação corporal", kind: "text", long: true },
    ],
  },
  {
    title: "Ficha capilar",
    extra: true,
    fields: [
      { key: "ludwig", label: "Queda feminina (Ludwig)", kind: "scale", options: [
        { v: "I", label: "Grau I", hint: "Risca do meio mais aberta", art: "hair-1" },
        { v: "II", label: "Grau II", hint: "Topo bem mais ralo", art: "hair-2" },
        { v: "III", label: "Grau III", hint: "Topo quase sem fios", art: "hair-3" },
      ] },
      { key: "norwood", label: "Queda masculina (Norwood)", kind: "select", options: ["", "1: sem entradas", "2: entradas leves", "3: entradas marcadas", "4: entradas e coroa", "5: coroa maior", "6: topo aberto", "7: só laterais e nuca"] },
      { key: "couro_cabeludo", label: "Couro cabeludo", kind: "select", options: ["", "Normal", "Oleoso", "Seco", "Com caspa", "Sensível / irritado"] },
      { key: "tipo_fio", label: "Tipo de fio", kind: "select", options: ["", "Liso", "Ondulado", "Cacheado", "Crespo"] },
      { key: "queda_tempo", label: "Há quanto tempo nota a queda", kind: "text" },
      { key: "quimica", label: "Usa química (progressiva, coloração, descoloração)", kind: "flag" },
      { key: "obs_capilar", label: "Observações da avaliação capilar", kind: "text", long: true },
    ],
  },
  {
    title: "Ficha de depilação a laser",
    extra: true,
    fields: [
      { key: "cor_pelo", label: "Cor do pelo", kind: "scale", options: [
        { v: "preto", label: "Preto", swatch: "#1f1a17" },
        { v: "castanho", label: "Castanho", swatch: "#5b3a24" },
        { v: "ruivo", label: "Ruivo", swatch: "#b5532a" },
        { v: "loiro", label: "Loiro", swatch: "#d9b46a" },
        { v: "branco", label: "Branco / grisalho", swatch: "#e5e7eb" },
      ] },
      { key: "espessura_pelo", label: "Espessura do pelo", kind: "scale", options: [{ v: "fino", label: "Fino" }, { v: "medio", label: "Médio" }, { v: "grosso", label: "Grosso" }] },
      { key: "areas_laser", label: "Áreas a tratar", kind: "text", placeholder: "Axilas, virilha, buço…" },
      { key: "bronzeado", label: "Tomou sol ou bronzeou nos últimos 15 dias", kind: "flag", alert: true },
      { key: "obs_laser", label: "Observações", kind: "text", long: true },
    ],
  },
];

// ── Contas da ficha corporal ──────────────────────────────────────────
const num = (v: unknown) => (typeof v === "string" && v.trim() ? Number(v.replace(",", ".")) : NaN);
/** IMC com a faixa da OMS; null se faltar peso ou altura. */
export function bmiOf(a: Anamnesis): { value: number; label: string } | null {
  const kg = num(a.peso), cm = num(a.altura);
  if (!(kg > 0) || !(cm > 0)) return null;
  const value = kg / (cm / 100) ** 2;
  const label = value < 18.5 ? "Abaixo do peso" : value < 25 ? "Peso adequado" : value < 30 ? "Sobrepeso"
    : value < 35 ? "Obesidade grau I" : value < 40 ? "Obesidade grau II" : "Obesidade grau III";
  return { value: Math.round(value * 10) / 10, label };
}
/** Relação cintura-quadril; o risco depende do sexo (OMS). */
export function waistHipOf(a: Anamnesis, gender?: string | null): { value: number; risk: string } | null {
  const w = num(a.cintura), h = num(a.quadril);
  if (!(w > 0) || !(h > 0)) return null;
  const value = Math.round((w / h) * 100) / 100;
  const limit = gender === "M" ? 0.9 : 0.85;
  return { value, risk: value > limit ? "Risco aumentado" : "Dentro do esperado" };
}
/** Código de Baumann (ex.: OSPW) quando os 4 eixos foram marcados. */
export function baumannOf(a: Anamnesis): string | null {
  const code = ["baumann_o", "baumann_s", "baumann_p", "baumann_w"].map((k) => (typeof a[k] === "string" ? a[k] : "")).join("");
  return code.length === 4 ? code : null;
}

export type Anamnesis = Record<string, string | boolean>;

/** Alertas que aparecem no topo da ficha (e na Agenda). */
export function healthAlerts(a: Anamnesis): string[] {
  const out: string[] = [];
  for (const sec of ANAMNESIS) for (const f of sec.fields) {
    const v = a?.[f.key];
    if (f.kind === "flag" && f.alert && v === true) out.push(f.label.split(" (")[0].split(" / ")[0]);
    if (f.kind === "text" && f.alertIfFilled && typeof v === "string") {
      const t = v.trim();
      if (t && !/^(nenhum|nenhuma|não|nao|nada|-)\.?$/i.test(t)) out.push(`Alergia: ${t.slice(0, 60)}`);
    }
  }
  return out;
}

const KNOWN = new Map(ANAMNESIS.flatMap((s) => s.fields.map((f) => [f.key, f] as const)));
export function cleanAnamnesis(raw: unknown): Anamnesis {
  const src = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out: Anamnesis = {};
  for (const [k, f] of KNOWN) {
    const v = src[k];
    if (f.kind === "flag") { if (v === true) out[k] = true; }
    else if (f.kind === "scale") {
      if (typeof v !== "string") continue;
      const ok = new Set(f.options.map((o) => o.v));
      const picked = [...new Set(v.split("|").filter((x) => ok.has(x)))];
      if (picked.length) out[k] = f.multi ? picked.join("|") : picked[0];
    } else if (f.kind === "number") {
      const n = num(v);
      if (Number.isFinite(n) && n >= f.min && n <= f.max) out[k] = String(Math.round(n * 10) / 10);
    } else if (typeof v === "string" && v.trim()) {
      if (f.kind === "select" && !f.options.includes(v)) continue;
      out[k] = v.trim().slice(0, 2000);
    }
  }
  return out;
}

// ── Validação da ficha ───────────────────────────────────────────────
const opt = (max: number) => z.string().trim().max(max).optional().transform((v) => (v ? v : null));

export const patientSchema = z.object({
  id: z.guid().optional(), // não .uuid(): o Zod 4 recusaria ids válidos no Postgres, como os do seed
  name: z.string().trim().min(2, "Informe o nome completo").max(160),
  phone: z.string().optional().transform((v) => { const d = onlyDigits(v ?? ""); return d ? d : null; })
    .refine((v) => v === null || (v.length >= 10 && v.length <= 13), "Telefone com DDD"),
  cpf: z.string().optional().transform((v) => { const d = onlyDigits(v ?? ""); return d ? d : null; })
    .refine((v) => v === null || isValidCpf(v), "CPF inválido"),
  rg: opt(30),
  birth_date: z.string().optional().transform((v) => (v ? v : null))
    .refine((v) => v === null || (/^\d{4}-\d{2}-\d{2}$/.test(v) && v >= "1900-01-01" && v <= new Date().toISOString().slice(0, 10)), "Data de nascimento inválida"),
  gender: z.enum(["F", "M", "O", "N", ""]).optional().transform((v) => (v ? v : null)),
  email: z.union([z.string().trim().email("E-mail inválido").max(200), z.literal("")]).optional().transform((v) => (v ? v : null)),
  occupation: opt(120),
  source: opt(60),
  notes: opt(2000),
  address: z.object({
    cep: opt(9), street: opt(160), number: opt(20), complement: opt(80), district: opt(80), city: opt(80), state: opt(2),
  }).partial().default({}),
  emergency_contact: z.object({ name: opt(120), phone: opt(20), relation: opt(40) }).partial().default({}),
  anamnesis: z.record(z.string(), z.union([z.string(), z.boolean()])).default({}).transform(cleanAnamnesis),
  consent: z.boolean().default(false),
});
export type PatientInput = z.input<typeof patientSchema>;
