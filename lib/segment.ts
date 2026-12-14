// Segmento da clínica: saúde (padrão) ou beleza (salão, estúdio de cílios,
// sobrancelha, unhas, barbearia). Na beleza, quem é atendido é "cliente".
// Gravado em organizations.segment (0027); sem a coluna, vale saúde.

export const SEGMENTS = ["saude", "beleza"] as const;
export type Segment = (typeof SEGMENTS)[number];

export function asSegment(v: unknown): Segment {
  return v === "beleza" ? "beleza" : "saude";
}

// Trocas de palavra para a beleza, nas três línguas. Só "paciente" muda:
// "cliente" serve para homem e mulher, então a frase continua certa.
const SWAPS: [RegExp, string][] = [
  [/\bPacientes\b/g, "Clientes"], [/\bpacientes\b/g, "clientes"], [/\bPACIENTES\b/g, "CLIENTES"],
  [/\bPaciente\b/g, "Cliente"], [/\bpaciente\b/g, "cliente"], [/\bPACIENTE\b/g, "CLIENTE"],
  [/\bPatients\b/g, "Clients"], [/\bpatients\b/g, "clients"],
  [/\bPatient\b/g, "Client"], [/\bpatient\b/g, "client"],
];

export function segText(text: string, segment: Segment): string {
  if (segment !== "beleza" || !text) return text;
  let out = text;
  for (const [re, to] of SWAPS) out = out.replace(re, to);
  return out;
}

// Aplica as trocas em todos os textos de um dicionário (objetos, listas, strings).
export function segDict<T>(value: T, segment: Segment): T {
  if (segment !== "beleza") return value;
  const walk = (v: unknown): unknown =>
    typeof v === "string" ? segText(v, segment)
    : Array.isArray(v) ? v.map(walk)
    : v && typeof v === "object" ? Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, walk(x)]))
    : v;
  return walk(value) as T;
}

// Textos da escolha de segmento (cadastro e Configurações).
export const SEGMENT_TEXT = {
  pt: {
    question: "Qual é o seu negócio?",
    title: "Tipo de negócio",
    desc: "Muda as palavras do sistema e os modelos de funil sugeridos. Nada do que você já cadastrou é apagado.",
    saude: { label: "Saúde", hint: "Médicos, dentistas, fisioterapeutas, psicólogos, nutricionistas" },
    beleza: { label: "Beleza", hint: "Salão, cílios, sobrancelha, unhas, barbearia" },
    saved: "Salvo.",
    needDb: "Falta aplicar a atualização do banco (0027).",
    error: "Não foi possível salvar. Tente de novo.",
  },
  en: {
    question: "What is your business?",
    title: "Business type",
    desc: "Changes the words used in the system and the suggested funnel templates. Nothing you have set up is deleted.",
    saude: { label: "Health", hint: "Doctors, dentists, physical therapists, psychologists, nutritionists" },
    beleza: { label: "Beauty", hint: "Salon, lashes, brows, nails, barbershop" },
    saved: "Saved.",
    needDb: "The database update (0027) still needs to be applied.",
    error: "Could not save. Please try again.",
  },
  es: {
    question: "¿Cuál es tu negocio?",
    title: "Tipo de negocio",
    desc: "Cambia las palabras del sistema y las plantillas de embudo sugeridas. No se borra nada de lo que ya registraste.",
    saude: { label: "Salud", hint: "Médicos, dentistas, fisioterapeutas, psicólogos, nutriólogos" },
    beleza: { label: "Belleza", hint: "Salón, pestañas, cejas, uñas, barbería" },
    saved: "Guardado.",
    needDb: "Falta aplicar la actualización de la base de datos (0027).",
    error: "No se pudo guardar. Inténtalo de nuevo.",
  },
} as const;
