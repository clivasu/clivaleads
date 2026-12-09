// Quiz de vendas da Cliva para donos de clínica no México (tráfego pago).
// Conteúdo em espanhol (América Latina); a página usa "Idioma do funil: es".
// Fim: leva ao cadastro com 7 dias grátis (redirectUrl das configurações).
//
// Gera o SQL para a conta clivasuporte@gmail.com:
//   QUIZ_SQL=1 npx vite-node -c vitest.config.ts scripts/quiz-vendas-cliva-es.ts > supabase/deploy/QUIZ_VENDAS_CLIVA_ES.sql
//   QUIZ_SQL=remove npx vite-node -c vitest.config.ts scripts/quiz-vendas-cliva-es.ts > supabase/deploy/quiz_vendas_cliva_es_remove.sql
//
// Regras do conteúdo: só prova verificável. Sem depoimento inventado, sem
// número de resultado prometido, sem preço (a moeda do México ainda não
// está definida). Fontes dos números:
// - Salário mínimo geral 2026: $315.04 MXN/dia (CONASAMI/STPS) × 30.4 dias.
// - Inasistência de 10% a 22% em estudos de clínicas de língua espanhola
//   (Espanha 13% a 13.8%, Chile 15.6%); o esquecimento é o motivo mais citado.
import type { FlowStep, StepConfig, StepType } from "@/lib/types";

const IMG = "/materiais/quiz-cliva-es";
export const SIGNUP_URL = "https://cliva.me/login?cadastro=1&lang=es";

let seq = 0;
// Ids estáveis para os blocos de dentro das seções (só vivem no JSON).
const child = (type: StepType, config: StepConfig): FlowStep => ({
  id: `c11a${String(++seq).padStart(4, "0")}-0000-4000-8000-000000000000`,
  flow_id: "",
  position: 0,
  type,
  config,
});
const step = (type: StepType, config: StepConfig, children?: FlowStep[]): FlowStep => ({
  ...child(type, config),
  ...(children ? { children } : {}),
});

export const QUIZ = {
  name: "Quiz de ventas Cliva (México)",
  slug: "diagnostico-clinica",
  procedure: "Prueba de 7 días de Cliva",
  description: "Diagnóstico gratuito para dueños de clínicas en México. Termina en el registro con 7 días gratis.",
  settings: {
    language: "es",
    redirectUrl: SIGNUP_URL,
    allowBack: true,
    seoTitle: "Diagnóstico gratuito para clínicas | Cliva",
    seoDescription: "Descubre en 2 minutos dónde se escapan los pacientes de tu clínica y cómo ordenar la atención, la agenda y el seguimiento.",
    ogImage: `https://cliva.me${IMG}/og.jpg`,
    consentText: "Al continuar, aceptas que te contactemos. Tus datos están protegidos.",
    theme: {
      primaryColor: "#0E8481",
      backgroundColor: "#EEF6F2",
      textColor: "#0F172A",
      fontFamily: "sans",
      buttonRadius: 14,
      buttonFill: "solid",
      progressBar: true,
      logoUrl: "/cliva-logo.webp",
    },
  },
  steps: [
    // 1. Gancho
    step("hero", {
      image_url: `${IMG}/hero.webp`,
      title: "¿Cuántos pacientes pierde tu clínica cada mes sin que te des cuenta?",
      subtitle: "Haz el diagnóstico gratuito en 2 minutos y descubre dónde se escapan tus citas.",
      button_label: "Hacer mi diagnóstico gratis",
      hero_height: "lg",
      overlay_color: "#06302E",
      overlay_opacity: 78,
      overlay_dir: "bottom",
      text_align: "left",
    }),

    // 2. Especialidade (grade com fotos)
    step("question", {
      title: "¿Qué tipo de clínica tienes?",
      subtitle: "Así ajustamos el diagnóstico a tu especialidad.",
      key: "especialidad",
      options: [
        { label: "Medicina estética", value: "estetica", image_url: `${IMG}/estetica.webp`, image_style: "cover" },
        { label: "Odontología", value: "odontologia", image_url: `${IMG}/dental.webp`, image_style: "cover" },
        { label: "Dermatología", value: "dermatologia", image_url: `${IMG}/dermatologia.webp`, image_style: "cover" },
        { label: "Nutrición y peso", value: "nutricion", image_url: `${IMG}/nutricion.webp`, image_style: "cover" },
        { label: "Fisioterapia", value: "fisioterapia", image_url: `${IMG}/fisioterapia.webp`, image_style: "cover" },
        { label: "Otra especialidad", value: "otra", image_url: `${IMG}/consultorio.webp`, image_style: "cover" },
      ],
    }),

    // 3. Tamanho da equipe
    step("question", {
      title: "¿Cuántas personas trabajan en tu clínica?",
      key: "equipo",
      options: [
        { label: "Solo yo", value: "1", emoji: "👤" },
        { label: "De 2 a 5", value: "2-5", emoji: "👥" },
        { label: "De 6 a 15", value: "6-15", emoji: "🏥" },
        { label: "Más de 15", value: "15+", emoji: "🏢" },
      ],
    }),

    // 4. Onde escapam (pontua a dor)
    step("multi_choice", {
      title: "¿En qué momentos sientes que se te escapan pacientes?",
      subtitle: "Elige todos los que pasan en tu clínica.",
      key: "fugas",
      options: [
        { label: "Mensajes de WhatsApp que se quedan sin respuesta", value: "whatsapp", emoji: "💬", score: 8 },
        { label: "Personas que preguntan el precio y desaparecen", value: "precio", emoji: "💸", score: 8 },
        { label: "Pacientes que agendan y no llegan", value: "faltas", emoji: "📅", score: 8 },
        { label: "Pacientes que no regresan a su control", value: "control", emoji: "🔁", score: 8 },
        { label: "No sé qué anuncio o red social me trae pacientes", value: "origen", emoji: "🤷", score: 8 },
        { label: "Ofertas hechas en consulta que nadie vuelve a mencionar", value: "ofertas", emoji: "📝", score: 8 },
      ],
    }),

    // 5. Não é só você (dado verificado)
    step("stats", {
      title: "No le pasa solo a tu clínica",
      subtitle: "Estudios en clínicas de habla hispana encontraron que entre 10% y 22% de las citas terminan en inasistencia. El motivo que más dan los pacientes: se les olvidó.",
      stats: [
        { value: "10-22%", label: "de citas con inasistencia" },
        { value: "1 de 7", label: "pacientes faltó (España y Chile)" },
        { value: "#1", label: "motivo: el olvido" },
      ],
    }),

    // 6. Nome (bloco mágico)
    step("open_answer", {
      title: "Antes de seguir, ¿cómo te llamas?",
      subtitle: "Solo usamos tu nombre para personalizar tu diagnóstico.",
      answer_kind: "short",
      save_as: "name",
      placeholder: "Tu nombre",
      answer_required: true,
      answer_max: 60,
    }),

    // 7. Quem responde (personalizada)
    step("question", {
      title: "{nome}, hoy ¿quién contesta los mensajes de WhatsApp de la clínica?",
      options: [
        { label: "Yo, entre paciente y paciente", description: "Contesto cuando puedo, a veces de noche", value: "yo", score: 18 },
        { label: "Una recepcionista que hace de todo", description: "Agenda, cobra, recibe y contesta", value: "recepcion", score: 12 },
        { label: "Varias personas, cada quien a su manera", description: "No hay guion ni un orden", value: "varias", score: 14 },
        { label: "Un equipo solo para atención", description: "Con guion y horarios definidos", value: "equipo", score: 4 },
      ],
    }),

    // 8. Tempo de resposta
    step("question", {
      title: "¿Cuánto tarda tu clínica en contestar un mensaje nuevo?",
      subtitle: "Piensa en un martes normal, no en el mejor día.",
      options: [
        { label: "Menos de 5 minutos", value: "5min", emoji: "⚡", score: 0 },
        { label: "Entre 5 y 30 minutos", value: "30min", emoji: "⏱️", score: 6 },
        { label: "Unas horas", value: "horas", emoji: "🕐", score: 14 },
        { label: "Hasta el día siguiente", value: "dia", emoji: "🌙", score: 20 },
      ],
    }),

    // 9. Seguimento de quem pediu preço
    step("question", {
      title: "Cuando alguien pregunta el precio y no agenda, ¿qué pasa después?",
      options: [
        { label: "Le damos seguimiento con fecha y mensaje listo", value: "seguimiento", emoji: "✅", score: 0 },
        { label: "Le escribimos si alguien se acuerda", value: "aveces", emoji: "🤞", score: 12 },
        { label: "Casi nunca le volvemos a escribir", value: "nunca", emoji: "🚪", score: 20 },
      ],
    }),

    // 10. Já tentou
    step("question", {
      title: "¿Ya intentaste resolver esto antes?",
      key: "intento",
      options: [
        { label: "Contraté a más personal", value: "personal", emoji: "🧑‍💼" },
        { label: "Usé agenda en papel, Excel o notas", value: "papel", emoji: "📒" },
        { label: "Probé otro sistema y no se adaptó", value: "sistema", emoji: "🧩" },
        { label: "Todavía no intenté nada", value: "nada", emoji: "🌱" },
      ],
    }),

    // 11. Reenquadre: o problema é o processo
    step("container", { title: "{nome}, el problema no eres tú ni tu equipo", gap: 14 }, [
      child("image", { url: `${IMG}/recepcion.webp`, alt: "Recepción de una clínica con mucho trabajo" }),
      child("text", {
        body: "Cuando cada paso depende de que alguien se acuerde, los pacientes se pierden en los huecos: el mensaje que nadie contestó, el precio que nadie siguió, el control que nadie agendó. No es falta de esfuerzo. Es falta de un proceso que trabaje por ti.",
      }),
    ]),

    // 12. Prioridades
    step("multi_choice", {
      title: "¿Qué te gustaría resolver primero?",
      subtitle: "Elige hasta 3.",
      key: "prioridades",
      max_select: 3,
      options: [
        { label: "Que el paciente llegue a WhatsApp listo para agendar", value: "calificar", emoji: "🎯" },
        { label: "Saber de dónde viene cada paciente", value: "origen", emoji: "📍" },
        { label: "Llenar los huecos de la agenda", value: "agenda", emoji: "🗓️" },
        { label: "Que nadie se quede sin seguimiento", value: "seguimiento", emoji: "🔔" },
        { label: "Ver cuánto vende cada médico y cada persona", value: "equipo", emoji: "📊" },
        { label: "Llegar a la meta del mes", value: "meta", emoji: "🏁" },
      ],
    }),

    // 13. Âncora: resolver só contratando
    step("stats", {
      title: "Lo que cuesta resolverlo solo con más personal",
      subtitle: "Una recepcionista más cuesta como mínimo $9,582 MXN al mes con el salario mínimo de 2026, sin contar prestaciones. Y aun así no contesta a las 11 de la noche ni recuerda cada seguimiento.",
      stats: [
        { value: "$9,582", label: "MXN al mes, salario mínimo 2026" },
        { value: "8 h", label: "de jornada por persona" },
        { value: "24 h", label: "al día escriben tus pacientes" },
      ],
    }),

    // 14. Mecanismo 1: o paciente responde antes
    step("container", {
      title: "Paso 1: el paciente responde antes de llegar a WhatsApp",
      subtitle: "Así ordena Cliva la atención de tu clínica, en 4 pasos.",
      gap: 14,
    }, [
      child("image", { url: `${IMG}/paso-1-embudo.webp`, alt: "Embudo de preatención de Cliva en el celular" }),
      child("alert", {
        variant: "success",
        body: "Lo que estás respondiendo ahora es un embudo hecho con Cliva. Tu clínica tiene uno igual: preguntas que acogen, califican y explican el caso antes de la conversación.",
      }),
    ]),

    // 15. Mecanismo 2: chega com o caso explicado
    step("container", { title: "Paso 2: llega con nombre, caso y nivel de interés", gap: 14 }, [
      child("image", { url: `${IMG}/paso-2-lead.webp`, alt: "Lead que llega a WhatsApp con el caso explicado" }),
      child("text", {
        body: "Al final del embudo, Cliva arma un mensaje con las respuestas y abre el WhatsApp de tu clínica. Tu equipo deja de preguntar lo mismo y habla primero con quien está listo para agendar.",
      }),
    ]),

    // 16. Como agenda hoje
    step("question", {
      title: "Y hoy, ¿dónde agendas a tus pacientes?",
      key: "agenda_hoy",
      options: [
        { label: "En una agenda de papel", value: "papel", emoji: "📒" },
        { label: "En Google Calendar o Excel", value: "google", emoji: "🗓️" },
        { label: "En otro sistema", value: "sistema", emoji: "💻" },
        { label: "En el WhatsApp y en la memoria", value: "memoria", emoji: "🧠", score: 6 },
      ],
    }),

    // 17. Mecanismo 3: agenda
    step("container", { title: "Paso 3: el lead se convierte en cita en la agenda", gap: 14 }, [
      child("text", {
        body: "Agenda por profesional y procedimiento, con el expediente del paciente y de dónde vino. Lo que se ofreció en la consulta queda registrado, con quién lo ofreció.",
      }),
      child("image", { url: `${IMG}/paso-3-agenda.webp`, alt: "Agenda por profesional de Cliva" }),
    ]),

    // 18. Sabe quanto vendeu
    step("question", {
      title: "{nome}, ¿sabes cuánto vendió tu clínica este mes y quién lo vendió?",
      options: [
        { label: "Sí, al peso y por persona", value: "si", emoji: "🎯", score: 0 },
        { label: "Más o menos, sin detalle", value: "masomenos", emoji: "🤏", score: 8 },
        { label: "No, lo veo cuando llega el estado de cuenta", value: "no", emoji: "🙈", score: 15 },
      ],
    }),

    // 19. Mecanismo 4: Ecossistema (animação)
    step("container", { title: "Paso 4: sabes quién vende, quién deja ganancia y cuánto falta", gap: 14 }, [
      child("text", {
        body: "El Ecosistema muestra la meta del mes, el equipo comercial, los médicos y el camino de cada paciente, hasta el seguimiento. Ocho secuencias de seguimiento ya vienen listas, con el mensaje armado.",
      }),
      child("image", { url: `${IMG}/paso-4-ecosistema.webp`, alt: "Ecosistema de ventas de Cliva en movimiento" }),
    ]),

    // 20. Onde está hoje (gráfico)
    step("chart_growth", {
      title: "{nome}, así está tu clínica hoy",
      growth_style: "curve",
      chart_you_value: 32,
      chart_ideal_value: 84,
      chart_axis_labels: ["0%", "Hoy", "Con proceso", ""],
      chart_callout: "Según tus respuestas, parte de la atención de tu clínica **depende de la memoria** de alguien.",
      chart_warning: "**Atención:** cada mensaje sin respuesta es un paciente que puede agendar con otra clínica.",
      chart_message: "La buena noticia: estos huecos se cierran con proceso, no con más horas de trabajo.",
      chart_speed: 4,
    }),

    // 21. O que mudaria
    step("question", {
      title: "Si en 7 días tu clínica contestara rápido y diera seguimiento a cada paciente, ¿qué cambiaría para ti?",
      key: "cambio",
      options: [
        { label: "Tendría más tiempo para atender", value: "tiempo", emoji: "⏳" },
        { label: "Facturaría más sin contratar", value: "facturar", emoji: "📈" },
        { label: "La clínica dejaría de depender de mí", value: "depender", emoji: "🕊️" },
        { label: "Por fin vería los números con claridad", value: "numeros", emoji: "🔍" },
      ],
    }),

    // 22. Quando quer começar
    step("question", {
      title: "¿Cuándo te gustaría empezar a ordenar esto?",
      options: [
        { label: "Hoy mismo", value: "hoy", emoji: "🚀", score: 6 },
        { label: "Esta semana", value: "semana", emoji: "📆", score: 4 },
        { label: "Este mes", value: "mes", emoji: "🗓️", score: 2 },
        { label: "Solo estoy investigando", value: "investigando", emoji: "👀", score: 0 },
      ],
    }),

    // 23. Análise
    step("loading", {
      messages: [
        "Revisando tus respuestas, {nome}...",
        "Calculando dónde se escapan tus pacientes...",
        "Comparando con clínicas como la tuya...",
        "Armando tu diagnóstico...",
      ],
      duration_ms: 5200,
    }),

    // 24. Resultado (nível pela pontuação + faixas)
    step("container", { gap: 16 }, [
      child("level", {
        title: "Tu potencial de recuperación de pacientes",
        subtitle: "Cuanto más alto, más citas puedes recuperar ordenando el proceso.",
      }),
      child("result", {
        tiers: [
          {
            min: 0,
            badge: "Potencial inicial",
            title: "{nome}, tu clínica ya tiene buenas bases",
            body: "Contestas rápido y das seguimiento. El siguiente paso es medir: de dónde viene cada paciente, cuánto vende cada médico y cuánto falta para la meta.",
          },
          {
            min: 31,
            badge: "Buen potencial",
            title: "{nome}, hay pacientes escapándose en pasos clave",
            body: "Parte de tus mensajes, precios y controles depende de que alguien se acuerde. Con un proceso, esas citas regresan a la agenda sin contratar a nadie más.",
          },
          {
            min: 61,
            badge: "Potencial alto",
            title: "{nome}, tu clínica está dejando citas sobre la mesa",
            body: "Mensajes sin respuesta, precios sin seguimiento y controles sin fecha. Son justo los huecos que se cierran más rápido con un proceso.",
          },
        ],
      }),
      child("alert", { variant: "warning", body: "Lo que más te está costando hoy: {fugas}." }),
      child("alert", { variant: "success", body: "Tus prioridades: {prioridades}. Tu plan de 7 días empieza por ahí." }),
    ]),

    // 25. Plano pronto
    step("loading", {
      messages: ["Preparando tu plan de 7 días...", "Tu plan está listo, {nome}"],
      duration_ms: 3000,
    }),

    // 26. Oferta: 7 dias grátis (última etapa: o botão leva ao cadastro)
    step("container", {
      title: "{nome}, tu plan de 7 días está listo",
      subtitle: "Prueba Cliva gratis en tu clínica y mira el resultado en tu propia agenda.",
      gap: 16,
      hide_continue: true,
    }, [
      child("image", { url: `${IMG}/plan.webp`, alt: "Dueña de clínica revisando su agenda con tranquilidad" }),
      child("stats", {
        title: "Tu primera semana",
        stats: [
          { value: "Día 1", label: "tu primer embudo publicado" },
          { value: "Día 3", label: "leads llegando con el caso explicado" },
          { value: "Día 7", label: "agenda y seguimiento en orden" },
        ],
      }),
      child("buttons", { buttons: [{ label: "Empezar mis 7 días gratis" }], size: "lg" }),
      child("alert", {
        variant: "info",
        body: "Incluye embudos de preatención con más de 30 bloques, link en bio, agenda por profesional, expediente de pacientes, Ecosistema de ventas y 8 secuencias de seguimiento listas.",
      }),
      child("faq", {
        title: "Preguntas frecuentes",
        faqs: [
          { q: "¿De verdad no pago nada en 7 días?", a: "No se cobra nada en los primeros 7 días. Registras tu tarjeta al crear la cuenta y, si cancelas antes de que termine la prueba, no pagas nada." },
          { q: "¿Necesito saber de tecnología?", a: "No. Eliges una plantilla, cambias textos e imágenes y publicas. Todo es visual, arrastrando bloques." },
          { q: "¿Cómo llega el paciente a mi WhatsApp?", a: "Al final del embudo, Cliva arma un mensaje con las respuestas de la persona y abre tu WhatsApp, con nombre, motivo y plazo." },
          { q: "¿Los datos de mis pacientes están seguros?", a: "Cada clínica tiene su propia cuenta aislada, y los formularios piden el consentimiento del paciente antes de recopilar sus datos." },
          { q: "¿Puedo cancelar cuando quiera?", a: "Sí. Cancelas cuando quieras, y si es antes de terminar los 7 días, no se cobra nada." },
        ],
      }),
      child("buttons", { buttons: [{ label: "Quiero mi prueba gratis" }], size: "lg" }),
      child("text", { body: "No se cobra nada en los primeros 7 días. Cancela cuando quieras." }),
    ]),
  ] as FlowStep[],
};

// ---------------------------------------------------------------- SQL ----
const sqlText = (s: string) => `'${s.replace(/'/g, "''")}'`;
const sqlJson = (v: unknown) => {
  const j = JSON.stringify(v);
  if (j.includes("$cfg$")) throw new Error("conteúdo com $cfg$");
  return `$cfg$${j}$cfg$::jsonb`;
};

// O editor guarda os blocos de uma seção em config.__children.
function stored(s: FlowStep): Record<string, unknown> {
  return s.children?.length ? { ...s.config, __children: s.children } : { ...s.config };
}

export function quizSql(email = "clivasuporte@gmail.com"): string {
  const q = QUIZ;
  const inserts = q.steps
    .map((s, i) => `  insert into public.flow_steps (flow_id, position, type, config) values (v_flow, ${i}, ${sqlText(s.type)}, ${sqlJson(stored(s))});`)
    .join("\n");
  return `-- ============================================================================
-- Cliva: "${q.name}"
-- Conta: ${email}. Rodar no SQL Editor do Supabase.
-- Gerado por scripts/quiz-vendas-cliva-es.ts (não editar à mão).
-- Requer o deploy com "Idioma do funil" (textos fixos da página em espanhol).
-- ============================================================================
--
-- Só acrescenta, e só na clínica dessa conta:
--   - 1 funil em RASCUNHO (${q.steps.length} etapas), slug ${q.slug}.
-- Não altera nem apaga nada que já existe. Rodar de novo não duplica.
-- Desfazer: quiz_vendas_cliva_es_remove.sql

begin;
do $$
declare
  v_email text := ${sqlText(email)};
  v_slug  text := ${sqlText(q.slug)};
  v_org   uuid;
  v_flow  uuid;
begin
  select o.id into v_org
  from public.organizations o
  join public.organization_members m on m.organization_id = o.id and m.role = 'owner'
  join auth.users u on u.id = m.user_id
  where lower(u.email) = lower(v_email)
  order by o.created_at
  limit 1;
  if v_org is null then raise exception 'Conta % não encontrada (ou sem clínica).', v_email; end if;

  if exists (select 1 from public.flows where organization_id = v_org and slug = v_slug) then
    raise notice 'O funil % já existe nesta conta. Nada foi alterado.', v_slug;
    return;
  end if;

  insert into public.flows (organization_id, name, slug, procedure, description, status, settings)
  values (v_org, ${sqlText(q.name)}, v_slug, ${sqlText(q.procedure)}, ${sqlText(q.description)}, 'draft', ${sqlJson(q.settings)})
  returning id into v_flow;

${inserts}

  raise notice 'Funil criado em rascunho para %.', v_email;
end $$;
commit;

-- Resumo (confira o resultado)
with org as (
  select o.id, o.slug from public.organizations o
  join public.organization_members m on m.organization_id = o.id and m.role = 'owner'
  join auth.users u on u.id = m.user_id
  where lower(u.email) = ${sqlText(email)} order by o.created_at limit 1
)
select 'funil' as item, f.name || ' · ' || f.status || ' · cliva.me/' || org.slug || '/' || f.slug as valor
  from org join public.flows f on f.organization_id = org.id and f.slug = ${sqlText(q.slug)}
union all
select 'etapas', count(*)::text from org join public.flows f on f.organization_id = org.id and f.slug = ${sqlText(q.slug)}
  join public.flow_steps s on s.flow_id = f.id
union all
select 'idioma', coalesce(f.settings->>'language', 'pt') from org join public.flows f on f.organization_id = org.id and f.slug = ${sqlText(q.slug)}
union all
select 'leva para', coalesce(f.settings->>'redirectUrl', '-') from org join public.flows f on f.organization_id = org.id and f.slug = ${sqlText(q.slug)};
`;
}

export function quizRemoveSql(email = "clivasuporte@gmail.com"): string {
  return `-- Desfaz QUIZ_VENDAS_CLIVA_ES.sql: apaga o funil "${QUIZ.slug}" da conta ${email}
-- (as etapas saem junto). Leads e eventos que ele já recebeu também saem.
begin;
delete from public.flows f
using public.organizations o
join public.organization_members m on m.organization_id = o.id and m.role = 'owner'
join auth.users u on u.id = m.user_id
where f.organization_id = o.id and lower(u.email) = ${sqlText(email)} and f.slug = ${sqlText(QUIZ.slug)};
commit;
`;
}

// Rodando como script (QUIZ_SQL=1 ou QUIZ_SQL=remove): imprime o SQL.
// O vite-node não repassa o caminho do arquivo em process.argv.
const mode = typeof process !== "undefined" ? process.env.QUIZ_SQL : undefined;
if (mode) process.stdout.write(mode === "remove" ? quizRemoveSql() : quizSql());
