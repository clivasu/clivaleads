// Quiz de vendas da Cliva para donos de clínica no México (tráfego pago).
// Conteúdo em espanhol (América Latina); a página usa "Idioma do funil: es".
// Fim: leva ao cadastro com 7 dias grátis (redirectUrl das configurações).
//
// O SQL dos dois quizzes (Brasil e México) sai de scripts/quiz-vendas-cliva-sql.ts.
//
// Regras do conteúdo: só prova verificável e só conta com os números que a
// própria pessoa deu. Sem depoimento inventado, sem resultado prometido.
// Fontes dos números:
// - Salário mínimo geral 2026: $315.04 MXN/dia (CONASAMI/STPS) x 30.4 dias.
// - Inasistência de 10% a 22% em estudos de clínicas de língua espanhola
//   (Espanha 13% a 13.8%, Chile 15.6%); o esquecimento é o motivo mais citado.
import type { FlowStep, PreviewMatch } from "@/lib/types";
import { blocks, type Quiz } from "./quiz-blocks";

const IMG = "/materiais/quiz-cliva-es"; // fotos (valem para os dois países)
const VID = "/materiais/quiz-cliva";
export const SIGNUP_URL = "https://cliva.me/login?cadastro=1&lang=es";

// Variáveis em espanhol que alimentam a prévia da clínica.
const KEYS = { clinic: "clinica", leads: "contactos", rate: "agendan", ticket: "ticket", pains: "fugas" };

const { child, step } = blocks("c11a");

// O que a Cliva faz para cada fuga marcada (tela do resultado).
const MATCHES: PreviewMatch[] = [
  { value: "whatsapp", pain: "Mensajes que nadie contestó", title: "Preatención las 24 horas", body: "El quiz de tu clínica contesta al momento y el paciente llega a WhatsApp con el caso explicado." },
  { value: "precio", pain: "Pregunta el precio y desaparece", title: "Lista de seguimiento con el mensaje listo", body: "Cliva te dice a quién escribir hoy y ya deja el texto escrito. Solo tocas y envías." },
  { value: "faltas", pain: "Agenda y no llega", title: "Aviso de falta el mismo día", body: "Quien canceló o faltó pasa a la lista para reagendar, antes de que se enfríe." },
  { value: "control", pain: "Viene una vez y no regresa", title: "Control con fecha definida", body: "Cada tratamiento tiene su plazo, y Cliva le recuerda a tu equipo cuando llega la hora." },
  { value: "origen", pain: "No sabe qué anuncio trae pacientes", title: "Origen de cada paciente", body: "Ves de qué anuncio, publicación o enlace llegó cada persona, hasta la venta." },
  { value: "prevision", pain: "No sabe cuánto va a facturar", title: "Meta del mes y cuánto falta", body: "El Ecosistema muestra lo que ya entró, quién vendió y el ritmo para llegar a la meta." },
];

export const QUIZ: Quiz = {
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
      logoUrl: "/brand/cliva-mark.png",
    },
  },
  steps: [
    // 1. Gancho
    step("hero", {
      image_url: `${VID}/capa.webp`,
      title: "¿Cuántos pacientes pierde tu clínica cada mes?",
      subtitle: "Haz el diagnóstico gratis: en 2 minutos ves dónde se escapan y cómo prever el mes.",
      button_label: "Hacer mi diagnóstico gratis",
      hero_height: "lg",
      overlay_color: "#06302E",
      overlay_opacity: 60,
      overlay_dir: "bottom",
      text_align: "left",
    }),

    // 2. Especialidade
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

    // 3. Nome (bloco mágico)
    step("open_answer", {
      title: "¿Cómo te llamas?",
      subtitle: "Tu nombre aparece solo en tu diagnóstico.",
      answer_kind: "short",
      save_as: "name",
      placeholder: "Tu nombre",
      answer_required: true,
      answer_max: 60,
    }),

    // 4. Nome da clínica (aparece na prévia do Ecossistema)
    step("open_answer", {
      title: "{nome}, ¿cómo se llama tu clínica?",
      subtitle: "Al final, ves el sistema funcionando con su nombre.",
      key: "clinica",
      answer_kind: "short",
      placeholder: "Ej.: Clínica Bienestar",
      answer_required: false,
      answer_max: 40,
    }),

    // 5. Onde escapa (pontua e alimenta o resultado)
    step("multi_choice", {
      title: "¿Dónde sientes que se te escapan más pacientes?",
      subtitle: "Marca todo lo que pasa en tu clínica.",
      key: "fugas",
      options: [
        { label: "Mensajes de WhatsApp que nadie contestó", value: "whatsapp", emoji: "💬", score: 8 },
        { label: "Preguntan el precio y desaparecen", value: "precio", emoji: "💸", score: 8 },
        { label: "Agendan y no llegan", value: "faltas", emoji: "📅", score: 8 },
        { label: "Vienen una vez y no regresan", value: "control", emoji: "🔁", score: 8 },
        { label: "No sé qué anuncio me trae pacientes", value: "origen", emoji: "🤷", score: 8 },
        { label: "No sé cuánto voy a facturar en el mes", value: "prevision", emoji: "📉", score: 8 },
      ],
    }),

    // 6. Não é só você (dado verificado)
    step("stats", {
      title: "No le pasa solo a tu clínica",
      subtitle: "Estudios en clínicas de habla hispana encontraron que entre 10% y 22% de las citas terminan en inasistencia. El motivo que más dan los pacientes: se les olvidó.",
      stats: [
        { value: "10-22%", label: "de citas con inasistencia" },
        { value: "1 de 7", label: "pacientes faltó (España y Chile)" },
        { value: "#1", label: "motivo: el olvido" },
      ],
    }),

    // 7. Tempo de resposta
    step("question", {
      title: "Un paciente nuevo te escribe a las 9 de la noche. ¿Cuándo le contestan?",
      options: [
        { label: "Al momento, siempre hay alguien", value: "momento", emoji: "⚡", score: 4 },
        { label: "Cuando yo lo veo, a veces desde casa", value: "yo", emoji: "🌙", score: 14 },
        { label: "Hasta el día siguiente", value: "dia", emoji: "🕗", score: 18 },
        { label: "Hay mensajes que se quedan sin respuesta", value: "nunca", emoji: "🙈", score: 20 },
      ],
    }),

    // 8. Seguimento
    step("question", {
      title: "Preguntó el precio y no agendó. ¿Qué pasa después?",
      options: [
        { label: "Tenemos fecha para volver a escribirle", value: "proceso", emoji: "✅", score: 4 },
        { label: "Le escribimos si alguien se acuerda", value: "acordarse", emoji: "🤞", score: 14 },
        { label: "Nada. Se pierde", value: "nada", emoji: "🚪", score: 20 },
      ],
    }),

    // 9 a 11. A conta da clínica (pesos mexicanos)
    step("question", {
      title: "{nome}, ¿cuántas personas contactan a tu clínica al mes?",
      subtitle: "Suma WhatsApp, Instagram, teléfono y recomendaciones. Puede ser aproximado.",
      key: "contactos",
      options: [
        { label: "Hasta 30", value: "20", emoji: "🌱" },
        { label: "De 30 a 80", value: "55", emoji: "🌿" },
        { label: "De 80 a 200", value: "140", emoji: "🌳" },
        { label: "Más de 200", value: "250", emoji: "🌲" },
      ],
    }),
    step("question", {
      title: "De cada 10 personas que escriben, ¿cuántas agendan?",
      key: "agendan",
      options: [
        { label: "1 o 2", value: "1.5", emoji: "😕", score: 10 },
        { label: "3 o 4", value: "3.5", emoji: "😐", score: 8 },
        { label: "5 o 6", value: "5.5", emoji: "🙂", score: 5 },
        { label: "7 o más", value: "7.5", emoji: "😃", score: 2 },
      ],
    }),
    step("question", {
      title: "¿Cuánto gasta un paciente nuevo en su primera visita?",
      subtitle: "En pesos mexicanos.",
      key: "ticket",
      options: [
        { label: "Hasta $600", value: "450" },
        { label: "De $600 a $1,500", value: "1000" },
        { label: "De $1,500 a $4,000", value: "2500" },
        { label: "Más de $4,000", value: "5000" },
      ],
    }),

    // 12. Previsibilidade
    step("question", {
      title: "Y hoy, ¿puedes prever cuánto va a facturar tu clínica el próximo mes?",
      options: [
        { label: "Sí, sé cuánto va a entrar", value: "si", emoji: "🎯", score: 2 },
        { label: "Tengo una idea", value: "idea", emoji: "🤏", score: 8 },
        { label: "No, me entero a fin de mes", value: "no", emoji: "🙃", score: 14 },
      ],
    }),

    // 13 e 14. A conta
    step("loading", {
      messages: ["Sumando los contactos del mes...", "Viendo quién se queda en el camino...", "Cerrando la cuenta de tu clínica..."],
      duration_ms: 3600,
    }),
    step("clinic_preview", {
      title: "{nome}, esta es la cuenta de tu clínica",
      subtitle: "Hecha con los números que me acabas de dar.",
      preview_view: "forecast",
      preview_currency: "MXN",
      preview_keys: KEYS,
    }),

    // 15. Virada
    step("container", { title: "El problema no eres tú, {nome}. Es depender de la memoria.", gap: 14 }, [
      child("image", { url: `${IMG}/recepcion.webp`, alt: "Recepción de una clínica con mucho trabajo" }),
      child("text", {
        body: "Cuando cada paso depende de que alguien se acuerde, el paciente se escapa en los huecos: el mensaje de la noche, el precio sin respuesta, el control que nadie agendó. Mira cómo Cliva cierra cada uno.",
      }),
    ]),

    // 16. Vídeo 1: pré-atendimento
    step("container", { title: "1. La preatención contesta por ti", gap: 14 }, [
      child("video", { url: `${VID}/pre-atendimento-es.mp4`, video_poster: `${VID}/pre-atendimento-es.webp`, video_provider: "mp4", video_autoplay: true, video_aspect: "4:5", alt: "Video: una paciente responde el quiz de la clínica y llega a WhatsApp con el caso explicado" }),
      child("alert", { variant: "success", body: "Este quiz que estás respondiendo se hizo en Cliva. El de tu clínica funciona igual, las 24 horas." }),
    ]),

    // 17. Microcompromisso
    step("question", {
      title: "Si el paciente llegara a WhatsApp diciendo qué quiere y para cuándo, ¿qué cambiaría?",
      key: "cambio",
      options: [
        { label: "Mi equipo ganaría tiempo", value: "tiempo", emoji: "⏳" },
        { label: "Cerraríamos más", value: "cerrar", emoji: "🤝" },
        { label: "Dejaría de contestar de noche", value: "noche", emoji: "😴" },
        { label: "Todo lo anterior", value: "todo", emoji: "🙌" },
      ],
    }),

    // 18. Vídeo 2: agenda
    step("container", { title: "2. Cada contacto se vuelve una cita", gap: 14 }, [
      child("video", { url: `${VID}/agenda-es.mp4`, video_poster: `${VID}/agenda-es.webp`, video_provider: "mp4", video_autoplay: true, video_aspect: "4:5", alt: "Video: el contacto se vuelve cita en la agenda, con el expediente del paciente y lo ofrecido en la consulta" }),
      child("text", { body: "Agenda por profesional, expediente del paciente y lo que se ofreció en la consulta, todo en un solo lugar." }),
    ]),

    // 19. Agenda hoje
    step("question", {
      title: "Y hoy, ¿dónde llevas la agenda?",
      key: "agenda_hoy",
      options: [
        { label: "En una agenda de papel", value: "papel", emoji: "📒", score: 4 },
        { label: "En Google Calendar o Excel", value: "google", emoji: "🗓️", score: 2 },
        { label: "En otro sistema", value: "sistema", emoji: "💻" },
        { label: "En WhatsApp y en la memoria", value: "memoria", emoji: "🧠", score: 6 },
      ],
    }),

    // 20. Vídeo 3: seguimento e meta
    step("container", { title: "3. Quien desapareció regresa a la lista", gap: 14 }, [
      child("video", { url: `${VID}/retorno-es.mp4`, video_poster: `${VID}/retorno-es.webp`, video_provider: "mp4", video_autoplay: true, video_aspect: "4:5", alt: "Video: lista de seguimiento del día con el mensaje listo y la meta del mes subiendo" }),
      child("text", { body: "Cliva arma la lista de a quién escribir hoy, con el mensaje listo. Tu equipo solo toca y envía, y tú sigues la meta del mes." }),
    ]),

    // 21. Ecossistema interativo
    step("clinic_preview", {
      title: "{nome}, tu clínica con Cliva",
      subtitle: "Un mes en 24 segundos, con tus números.",
      preview_view: "map",
      preview_currency: "MXN",
      preview_keys: KEYS,
    }),

    // 22. Quando
    step("question", {
      title: "¿Cuándo quieres ver tu clínica funcionando así?",
      options: [
        { label: "Hoy mismo", value: "hoy", emoji: "🚀", score: 6 },
        { label: "Esta semana", value: "semana", emoji: "📆", score: 4 },
        { label: "Este mes", value: "mes", emoji: "🗓️", score: 2 },
        { label: "Solo estoy conociendo", value: "conociendo", emoji: "👀" },
      ],
    }),

    // 23. WhatsApp (opcional)
    step("open_answer", {
      title: "¿Quieres ayuda para montar la tuya?",
      subtitle: "Deja tu WhatsApp y el equipo de Cliva te escribe. Si prefieres seguir por tu cuenta, solo salta este paso.",
      answer_kind: "short",
      save_as: "phone",
      placeholder: "+52 55 0000 0000",
      answer_required: false,
      answer_max: 20,
    }),

    // 24 e 25. Resultado
    step("loading", {
      messages: ["Cruzando tus respuestas, {nome}...", "Viendo qué resuelve Cliva en tu clínica...", "Tu diagnóstico está listo"],
      duration_ms: 3600,
    }),
    step("clinic_preview", {
      title: "{nome}, tu diagnóstico está listo",
      preview_view: "match",
      preview_matches: MATCHES,
      preview_keys: KEYS,
      tiers: [
        { min: 0, badge: "Buena base, falta medir", title: "Tu clínica ya tiene orden", body: "El siguiente paso es ver de dónde viene cada paciente, cuánto vende cada profesional y cuánto falta para la meta." },
        { min: 45, badge: "Buen momento para empezar", title: "Hay pacientes escapándose en puntos clave", body: "Parte de la atención depende de que alguien se acuerde. Con un proceso, esas citas regresan a la agenda." },
        { min: 72, badge: "Cliva es para ti, ahora", title: "Tu clínica está dejando citas sobre la mesa", body: "Son los puntos que más mejoran cuando la atención, la agenda y el seguimiento trabajan juntos." },
      ],
    }),

    // 26. Oferta (última etapa: o botão leva ao cadastro)
    step("container", {
      title: "{nome}, monta tu clínica en Cliva hoy",
      subtitle: "Prueba 7 días gratis, con pacientes reales.",
      gap: 16,
      hide_continue: true,
    }, [
      child("image", { url: `${IMG}/plan.webp`, alt: "Dueña de clínica revisando su agenda con tranquilidad" }),
      child("stats", {
        title: "Tu primera semana",
        stats: [
          { value: "Día 1", label: "tu quiz de preatención publicado" },
          { value: "Día 3", label: "agenda y expedientes en Cliva" },
          { value: "Día 7", label: "tu meta del mes en pantalla" },
        ],
      }),
      child("buttons", { buttons: [{ label: "Empezar mis 7 días gratis" }], size: "lg" }),
      child("alert", { variant: "info", body: "Para comparar: una persona más en recepción cuesta al menos $9,582 MXN al mes (salario mínimo de 2026, sin prestaciones). Cliva empieza en US$ 24 al mes, solo después de la prueba." }),
      child("faq", {
        title: "Preguntas frecuentes",
        faqs: [
          { q: "¿De verdad no pago nada en 7 días?", a: "Nada. Registras tu tarjeta al crear la cuenta y, si cancelas antes de que termine la prueba, no pagas." },
          { q: "¿Cuánto cuesta después de la prueba?", a: "Desde US$ 24 al mes. La agenda, los pacientes y el Ecosistema vienen en todos los planes. Lo que cambia es la cantidad de quizzes y de contactos." },
          { q: "¿Necesito saber de tecnología?", a: "No. Eliges una plantilla, cambias los textos y las fotos y publicas. Todo es visual." },
          { q: "Ya uso otro sistema. ¿Qué hago?", a: "Puedes empezar solo con la preatención y mantener tu agenda actual. Cuando quieras, traes lo demás." },
          { q: "¿Cómo llega el paciente a mi WhatsApp?", a: "Al final del quiz, Cliva arma el mensaje con las respuestas y abre la conversación en tu WhatsApp, con nombre, motivo y plazo." },
          { q: "¿Los datos de mis pacientes están seguros?", a: "Cada clínica tiene su propia cuenta separada, y los formularios piden el consentimiento del paciente antes de recopilar sus datos." },
        ],
      }),
      child("buttons", { buttons: [{ label: "Quiero probarlo en mi clínica" }], size: "lg" }),
      child("text", { body: "7 días gratis. Cancela cuando quieras." }),
    ]),
  ] as FlowStep[],
};
