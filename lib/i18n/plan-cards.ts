// Textos dos cards de plano (site, /assinar e troca de plano), nas três línguas.
// Os nomes e o preço vêm de lib/plans.ts; aqui fica só o que cada plano entrega.

import type { Locale } from "@/lib/i18n/config";
import type { PlanKey } from "@/lib/plans";

export interface PlanCardText {
  names: Record<PlanKey, string>;
  eyebrow: Record<PlanKey, string>;
  descs: Record<PlanKey, string>;
  mostChosen: string;
  perMonth: string;
  perDay: string;           // {price}
  funnel: [string, string]; // singular, plural
  leads: string;
  staff: [string, string];
  unlimited: string;
  thousand: string;         // {n}
  plus: string;             // {plan}
  features: Record<PlanKey, string[]>;
  ai: string;
  soon: string;
  selected: string;
  current: string;
  pros: [string, string, string]; // "Agenda para 1 profissional", "Agenda para até {n} profissionais", "Profissionais sem limite na agenda"
  upgrade: { eyebrow: string; title: string; one: string; body: string; upTo: string; unlimited: string; cta: string; later: string };
}

const pt: PlanCardText = {
  names: { inicial: "Inicial", essencial: "Essencial", pro: "Pro", elite: "Elite" },
  eyebrow: { inicial: "Organizar", essencial: "Organizar", pro: "Vender mais", elite: "Escalar" },
  descs: {
    inicial: "Para quem quer a agenda organizada e pacientes marcando pelo link.",
    essencial: "Para começar a lotar a agenda com tranquilidade.",
    pro: "Para a clínica que anuncia e quer transformar lead em consulta.",
    elite: "Para clínicas com equipe, várias unidades ou muito movimento.",
  },
  mostChosen: "Mais escolhido",
  perMonth: "/mês",
  perDay: "{price} por dia",
  funnel: ["funil", "funis"],
  leads: "leads/mês",
  staff: ["acesso da equipe", "acessos da equipe"],
  unlimited: "Sem limite",
  thousand: "{n} mil",
  plus: "Tudo do {plan}, e mais:",
  features: {
    inicial: ["Agenda com agendamento online", "Fichas e histórico dos pacientes", "Ecossistema de vendas", "Link na bio, pixel e UTMs"],
    essencial: ["Agenda com agendamento online", "Fichas e histórico dos pacientes", "Ecossistema de vendas", "Link na bio, pixel e UTMs"],
    pro: ["Leads enviados para o seu CRM (webhook)", "Recepção e profissionais com acesso próprio", "Funis para testar ofertas e anúncios"],
    elite: ["Equipe sem limite de acessos", "Funis para várias unidades"],
  },
  ai: "Atendente IA no WhatsApp 24h",
  soon: "Em breve",
  selected: "Selecionado",
  current: "Seu plano",
  pros: ["Agenda para 1 profissional", "Agenda para até {n} profissionais", "Profissionais sem limite na agenda"],
  upgrade: {
    eyebrow: "Agenda com mais profissionais",
    title: "O plano {plan} tem agenda para {n}.",
    one: "1 profissional",
    body: "Para abrir a agenda de outra pessoa da clínica, mude de plano. Tudo o que você já cadastrou continua do mesmo jeito.",
    upTo: "até {n} profissionais",
    unlimited: "profissionais sem limite",
    cta: "Ver planos",
    later: "Agora não",
  },
};

const en: PlanCardText = {
  names: { inicial: "Starter", essencial: "Essential", pro: "Pro", elite: "Elite" },
  eyebrow: { inicial: "Organize", essencial: "Organize", pro: "Sell more", elite: "Scale" },
  descs: {
    inicial: "For practitioners who want an organized calendar and patients booking from a link.",
    essencial: "Start filling your calendar with peace of mind.",
    pro: "For clinics running ads that want leads to become appointments.",
    elite: "For clinics with a team, several locations or high volume.",
  },
  mostChosen: "Most popular",
  perMonth: "/mo",
  perDay: "{price} a day",
  funnel: ["funnel", "funnels"],
  leads: "leads/month",
  staff: ["team login", "team logins"],
  unlimited: "Unlimited",
  thousand: "{n}k",
  plus: "Everything in {plan}, plus:",
  features: {
    inicial: ["Calendar with online booking", "Patient records and history", "Sales Ecosystem", "Link in bio, pixel and UTMs"],
    essencial: ["Calendar with online booking", "Patient records and history", "Sales Ecosystem", "Link in bio, pixel and UTMs"],
    pro: ["Leads sent to your CRM (webhook)", "Front desk and practitioners with their own login", "Funnels to test offers and ads"],
    elite: ["Unlimited team logins", "Funnels for several locations"],
  },
  ai: "24/7 AI assistant on WhatsApp",
  soon: "Coming soon",
  selected: "Selected",
  current: "Your plan",
  pros: ["Calendar for 1 practitioner", "Calendar for up to {n} practitioners", "Unlimited practitioners on the calendar"],
  upgrade: {
    eyebrow: "Calendar with more practitioners",
    title: "The {plan} plan has a calendar for {n}.",
    one: "1 practitioner",
    body: "To open a calendar for someone else at the clinic, change your plan. Everything you have already set up stays the same.",
    upTo: "up to {n} practitioners",
    unlimited: "unlimited practitioners",
    cta: "See plans",
    later: "Not now",
  },
};

const es: PlanCardText = {
  names: { inicial: "Inicial", essencial: "Esencial", pro: "Pro", elite: "Elite" },
  eyebrow: { inicial: "Organizar", essencial: "Organizar", pro: "Vender más", elite: "Escalar" },
  descs: {
    inicial: "Para quien quiere su agenda en orden y pacientes agendando desde un enlace.",
    essencial: "Para empezar a llenar la agenda con tranquilidad.",
    pro: "Para la clínica que invierte en anuncios y quiere convertir leads en consultas.",
    elite: "Para clínicas con equipo, varias sedes o mucho movimiento.",
  },
  mostChosen: "Más elegido",
  perMonth: "/mes",
  perDay: "{price} al día",
  funnel: ["embudo", "embudos"],
  leads: "leads/mes",
  staff: ["acceso del equipo", "accesos del equipo"],
  unlimited: "Sin límite",
  thousand: "{n} mil",
  plus: "Todo lo del {plan}, y además:",
  features: {
    inicial: ["Agenda con citas en línea", "Expedientes e historial de pacientes", "Ecosistema de ventas", "Link en bio, pixel y UTMs"],
    essencial: ["Agenda con citas en línea", "Expedientes e historial de pacientes", "Ecosistema de ventas", "Link en bio, pixel y UTMs"],
    pro: ["Leads enviados a tu CRM (webhook)", "Recepción y profesionales con acceso propio", "Embudos para probar ofertas y anuncios"],
    elite: ["Equipo sin límite de accesos", "Embudos para varias sedes"],
  },
  ai: "Asistente IA en WhatsApp 24/7",
  soon: "Próximamente",
  selected: "Seleccionado",
  current: "Tu plan",
  pros: ["Agenda para 1 profesional", "Agenda para hasta {n} profesionales", "Profesionales sin límite en la agenda"],
  upgrade: {
    eyebrow: "Agenda con más profesionales",
    title: "El plan {plan} tiene agenda para {n}.",
    one: "1 profesional",
    body: "Para abrir la agenda de otra persona de la clínica, cambia de plan. Todo lo que ya registraste sigue igual.",
    upTo: "hasta {n} profesionales",
    unlimited: "profesionales sin límite",
    cta: "Ver planes",
    later: "Ahora no",
  },
};

const TEXT: Record<Locale, PlanCardText> = { pt, en, es };

export function planCardText(locale: Locale): PlanCardText {
  return TEXT[locale] ?? pt;
}
