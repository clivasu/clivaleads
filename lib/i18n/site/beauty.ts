// Página de beleza (/beleza, /en/beauty, /es/belleza): salão, cílios,
// sobrancelha, unhas e barbearia. Mesma Cliva, com textos para quem atende cliente.
// "|palavra|" vira a palavra em serifa metálica (ver Title).

import type { Locale } from "@/lib/i18n/config";

export const BEAUTY_PATH: Record<Locale, string> = { pt: "/beleza", en: "/en/beauty", es: "/es/belleza" };

const pt = {
  meta: {
    title: "Cliva para beleza | Agenda online, funis e retorno de clientes",
    description: "Agenda pelo link da bio, fila de manutenção e funis que qualificam a cliente antes do WhatsApp. Para salão, cílios, sobrancelha, unhas e barbearia.",
  },
  nav: { links: [["Como funciona", "#como"], ["Modelos", "#modelos"], ["Planos", "#planos"], ["Dúvidas", "#faq"]] as [string, string][], health: "Para saúde", login: "Entrar", cta: "Testar 7 dias grátis", short: "Testar grátis" },
  hero: {
    eyebrow: "Cliva para beleza",
    title: "Agenda cheia e |cliente que volta|.",
    sub: "A cliente marca pelo link da bio, e você vê quem sumiu e chama de volta pelo WhatsApp com um toque. Para salão, cílios, sobrancelha, unhas e barbearia.",
    emailLabel: "Seu e-mail",
    emailPlaceholder: "Seu melhor e-mail",
    cta: "Testar 7 dias grátis",
    note: "Nada é cobrado nos 7 primeiros dias. Cancele quando quiser.",
    kinds: ["Salão", "Cílios", "Sobrancelha", "Unhas", "Barbearia", "Estética"],
    card1: { title: "Horário marcado pelo link", body: "Design de sobrancelha · sáb 10:00" },
    card2: { title: "Bruna não vem há 34 dias", body: "Manutenção de cílios · Chamar no WhatsApp" },
  },
  pain: {
    title: "O dia a dia que |cansa|.",
    without: "Sem a Cliva",
    with: "Com a Cliva",
    sem: ["Horário combinado por áudio no WhatsApp", "Cliente some depois da primeira vez", "Ninguém lembra quem parou de vir", "Agenda de cada profissional num caderno", "Ninguém sabe quanto cada uma vendeu no mês"],
    com: ["Cliente marca sozinha pelo link da bio", "A lista mostra quem está há 30, 60 ou 90 dias sem vir", "Um toque abre o WhatsApp da cliente", "Uma agenda com uma coluna por profissional", "Vendas e comissão de cada profissional no painel"],
  },
  features: {
    title: "Tudo o que o seu estúdio precisa, |num lugar só|.",
    sub: "A mesma Cliva que as clínicas usam, com as palavras e os modelos do seu dia a dia.",
    items: [
      { title: "Agenda online pelo link", body: "Cada profissional vira uma coluna. A cliente escolhe serviço, dia e horário livre pelo link da bio, e o horário já aparece na agenda." },
      { title: "Cliente que sumiu volta", body: "A lista de clientes separa quem está há mais de 30, 60 ou 90 dias sem vir. Um toque abre o WhatsApp dela para chamar de volta." },
      { title: "Funil que qualifica antes do WhatsApp", body: "A cliente responde o que quer e você recebe nome, serviço e prazo. Menos \"quanto custa?\" sem contexto." },
      { title: "Equipe e comissão", body: "Recepção e profissionais entram por link e código. Cada uma vê a própria agenda, e você vê quanto cada uma vendeu." },
      { title: "Ficha da cliente", body: "Alergias, observações e o histórico de cada visita, à mão na hora do atendimento." },
      { title: "Link na bio que vende", body: "Uma página com os seus serviços, o botão de agendar e os funis, pronta para colocar no Instagram." },
    ],
  },
  models: {
    title: "Funis prontos para |o seu serviço|.",
    sub: "Responda como se fosse a sua cliente. Depois você troca textos, fotos e cores do seu jeito.",
    tryIt: "Toque para responder",
    labels: { sobrancelha: ["Sobrancelha", "Design de sobrancelhas"], cilios: ["Cílios", "Extensão de cílios"], unhas: ["Unhas", "Alongamento de unhas"], cabelo: ["Cabelo", "Tratamento capilar"], barba: ["Barbearia", "Corte e barba"] } as Record<string, [string, string]>,
  },
  pricing: {
    title: "Escolha o plano do |seu negócio|.",
    sub: "Profissional sozinha começa no Inicial. Salão com equipe vai de Pro. Rede ou muito movimento, Elite.",
  },
  faq: {
    title: "Perguntas |frequentes|.",
    items: [
      { q: "Serve para salão com várias funções?", a: "Serve. Cada profissional (manicure, cabeleireira, barbeiro) vira uma coluna na agenda. O Inicial tem agenda para 1 profissional, o Pro para até 5 e o Elite não tem limite." },
      { q: "A cliente consegue marcar sozinha?", a: "Consegue. Você coloca o bloco de agendamento num funil, põe o link na bio e a cliente escolhe um horário livre. O horário entra na agenda e você recebe o aviso." },
      { q: "Como eu chamo de volta quem sumiu?", a: "Na lista de clientes, você filtra quem está há mais de 30, 60, 90 dias ou 1 ano sem vir. Cada cliente tem o botão Chamar, que abre a conversa no WhatsApp." },
      { q: "Preciso entender de tecnologia?", a: "Não. Você escolhe um modelo de funil, troca textos e fotos e publica. A agenda funciona como um calendário comum." },
      { q: "Como funcionam os 7 dias grátis?", a: "Você cria a conta, escolhe o plano e cadastra o cartão. Nada é cobrado nos primeiros 7 dias. Se cancelar antes do fim do teste, não paga nada." },
      { q: "É o mesmo sistema das clínicas?", a: "É a mesma Cliva. Na conta de beleza, o sistema chama quem você atende de cliente e mostra os modelos de funil de beleza." },
    ],
  },
  final: {
    title: "Sua próxima cliente está a |um link| de distância.",
    sub: "Crie a conta, coloque o link na bio e acompanhe a agenda pelo celular.",
    cta: "Testar 7 dias grátis",
    note: "Sem cobrança nos 7 primeiros dias.",
  },
  footer: { tagline: "Agenda, funis e retorno de clientes para salão, cílios, sobrancelha, unhas e barbearia.", health: "Cliva para saúde", login: "Entrar", signup: "Criar conta", rights: "Todos os direitos reservados." },
};

export type BeautyDict = typeof pt;

const en: BeautyDict = {
  meta: {
    title: "Cliva for beauty | Online booking, funnels and repeat clients",
    description: "Booking from your bio link, a maintenance queue and funnels that qualify clients before WhatsApp. For salons, lashes, brows, nails and barbershops.",
  },
  nav: { links: [["How it works", "#como"], ["Templates", "#modelos"], ["Plans", "#planos"], ["FAQ", "#faq"]], health: "For health", login: "Sign in", cta: "Try 7 days free", short: "Try free" },
  hero: {
    eyebrow: "Cliva for beauty",
    title: "A full calendar and |clients who come back|.",
    sub: "Clients book from your bio link, and you see who went quiet and bring them back on WhatsApp with one tap. For salons, lashes, brows, nails and barbershops.",
    emailLabel: "Your email",
    emailPlaceholder: "Your best email",
    cta: "Try 7 days free",
    note: "Nothing is charged in the first 7 days. Cancel anytime.",
    kinds: ["Salon", "Lashes", "Brows", "Nails", "Barbershop", "Aesthetics"],
    card1: { title: "Booked from the link", body: "Brow design · Sat 10:00 AM" },
    card2: { title: "Bruna hasn't been in for 34 days", body: "Lash fill · Message on WhatsApp" },
  },
  pain: {
    title: "The daily routine that |wears you out|.",
    without: "Without Cliva",
    with: "With Cliva",
    sem: ["Appointments set by WhatsApp voice notes", "Clients disappear after the first visit", "Nobody notices who stopped coming", "Each practitioner's calendar in a different notebook", "Nobody knows how much each one sold this month"],
    com: ["Clients book on their own from your bio link", "The list shows who hasn't come in for 30, 60 or 90 days", "One tap opens the client's WhatsApp", "One calendar with a column per practitioner", "Sales and commission per practitioner on the dashboard"],
  },
  features: {
    title: "Everything your studio needs, |in one place|.",
    sub: "The same Cliva clinics use, with the words and templates of your daily work.",
    items: [
      { title: "Online booking from a link", body: "Each practitioner becomes a column. Clients pick the service, day and an open slot from your bio link, and it shows up on the calendar." },
      { title: "Bring back clients who went quiet", body: "Your client list separates who hasn't come in for more than 30, 60 or 90 days. One tap opens their WhatsApp so you can invite them back." },
      { title: "A funnel that qualifies before WhatsApp", body: "Clients answer what they want and you get their name, service and timing. Fewer \"how much?\" messages with no context." },
      { title: "Team and commission", body: "Front desk and practitioners sign in with a link and a code. Each one sees their own calendar, and you see how much each one sold." },
      { title: "Client record", body: "Allergies, notes and the history of every visit, at hand during the appointment." },
      { title: "A bio link that sells", body: "One page with your services, the booking button and your funnels, ready for Instagram." },
    ],
  },
  models: {
    title: "Funnels ready for |your service|.",
    sub: "Answer as if you were your client. Later you change texts, photos and colors your way.",
    tryIt: "Tap to answer",
    labels: { sobrancelha: ["Brows", "Brow design"], cilios: ["Lashes", "Lash extensions"], unhas: ["Nails", "Nail extensions"], cabelo: ["Hair", "Hair treatment"], barba: ["Barbershop", "Cut and beard"] },
  },
  pricing: {
    title: "Choose the plan for |your business|.",
    sub: "Solo practitioners start on Starter. Salons with a team go Pro. Chains or high volume, Elite.",
  },
  faq: {
    title: "Frequently asked |questions|.",
    items: [
      { q: "Does it work for a salon with several services?", a: "Yes. Each practitioner (manicurist, hairdresser, barber) becomes a column on the calendar. Starter has a calendar for 1 practitioner, Pro for up to 5 and Elite has no limit." },
      { q: "Can clients book on their own?", a: "Yes. Add the booking block to a funnel, put the link in your bio and clients pick an open slot. It lands on your calendar and you get notified." },
      { q: "How do I bring back clients who went quiet?", a: "In the client list, filter who hasn't come in for more than 30, 60, 90 days or 1 year. Each client has a button that opens the chat on WhatsApp." },
      { q: "Do I need to be good with technology?", a: "No. Pick a funnel template, change texts and photos and publish. The calendar works like a regular calendar." },
      { q: "How does the 7-day free trial work?", a: "Create your account, choose a plan and add your card. Nothing is charged in the first 7 days. Cancel before the trial ends and you pay nothing." },
      { q: "Is it the same system clinics use?", a: "It is the same Cliva. In a beauty account, the system calls the people you serve clients and shows the beauty funnel templates." },
    ],
  },
  final: {
    title: "Your next client is |one link| away.",
    sub: "Create your account, put the link in your bio and follow your calendar from your phone.",
    cta: "Try 7 days free",
    note: "No charge in the first 7 days.",
  },
  footer: { tagline: "Booking, funnels and repeat clients for salons, lashes, brows, nails and barbershops.", health: "Cliva for health", login: "Sign in", signup: "Create account", rights: "All rights reserved." },
};

const es: BeautyDict = {
  meta: {
    title: "Cliva para belleza | Agenda en línea, embudos y clientas que regresan",
    description: "Citas desde el link de tu bio, fila de mantenimiento y embudos que califican a la clienta antes de WhatsApp. Para salón, pestañas, cejas, uñas y barbería.",
  },
  nav: { links: [["Cómo funciona", "#como"], ["Plantillas", "#modelos"], ["Planes", "#planos"], ["Preguntas", "#faq"]], health: "Para salud", login: "Entrar", cta: "Probar 7 días gratis", short: "Probar gratis" },
  hero: {
    eyebrow: "Cliva para belleza",
    title: "Agenda llena y |clientas que regresan|.",
    sub: "La clienta agenda desde el link de tu bio, y tú ves quién dejó de venir y la llamas por WhatsApp con un toque. Para salón, pestañas, cejas, uñas y barbería.",
    emailLabel: "Tu correo",
    emailPlaceholder: "Tu mejor correo",
    cta: "Probar 7 días gratis",
    note: "No se cobra nada los primeros 7 días. Cancela cuando quieras.",
    kinds: ["Salón", "Pestañas", "Cejas", "Uñas", "Barbería", "Estética"],
    card1: { title: "Cita agendada desde el link", body: "Diseño de cejas · sáb 10:00" },
    card2: { title: "Bruna no viene hace 34 días", body: "Retoque de pestañas · Escribir por WhatsApp" },
  },
  pain: {
    title: "El día a día que |cansa|.",
    without: "Sin Cliva",
    with: "Con Cliva",
    sem: ["Citas acordadas por audios de WhatsApp", "La clienta desaparece después de la primera vez", "Nadie nota quién dejó de venir", "La agenda de cada profesional en una libreta distinta", "Nadie sabe cuánto vendió cada una en el mes"],
    com: ["La clienta agenda sola desde el link de tu bio", "La lista muestra quién lleva 30, 60 o 90 días sin venir", "Un toque abre el WhatsApp de la clienta", "Una agenda con una columna por profesional", "Ventas y comisión de cada profesional en el panel"],
  },
  features: {
    title: "Todo lo que tu estudio necesita, |en un solo lugar|.",
    sub: "La misma Cliva que usan las clínicas, con las palabras y plantillas de tu día a día.",
    items: [
      { title: "Agenda en línea desde un link", body: "Cada profesional es una columna. La clienta elige servicio, día y horario libre desde el link de tu bio, y la cita aparece en la agenda." },
      { title: "La clienta que dejó de venir regresa", body: "Tu lista de clientas separa a quien lleva más de 30, 60 o 90 días sin venir. Un toque abre su WhatsApp para invitarla a regresar." },
      { title: "Embudo que califica antes de WhatsApp", body: "La clienta responde lo que quiere y recibes nombre, servicio y plazo. Menos \"¿cuánto cuesta?\" sin contexto." },
      { title: "Equipo y comisión", body: "Recepción y profesionales entran con link y código. Cada una ve su propia agenda, y tú ves cuánto vendió cada una." },
      { title: "Expediente de la clienta", body: "Alergias, notas y el historial de cada visita, a la mano durante la cita." },
      { title: "Link en bio que vende", body: "Una página con tus servicios, el botón para agendar y tus embudos, lista para Instagram." },
    ],
  },
  models: {
    title: "Embudos listos para |tu servicio|.",
    sub: "Responde como si fueras tu clienta. Después cambias textos, fotos y colores a tu manera.",
    tryIt: "Toca para responder",
    labels: { sobrancelha: ["Cejas", "Diseño de cejas"], cilios: ["Pestañas", "Extensión de pestañas"], unhas: ["Uñas", "Uñas esculpidas"], cabelo: ["Cabello", "Tratamiento capilar"], barba: ["Barbería", "Corte y barba"] },
  },
  pricing: {
    title: "Elige el plan de |tu negocio|.",
    sub: "Si trabajas sola, empieza en Inicial. Salón con equipo, Pro. Cadena o mucho movimiento, Elite.",
  },
  faq: {
    title: "Preguntas |frecuentes|.",
    items: [
      { q: "¿Sirve para un salón con varios servicios?", a: "Sí. Cada profesional (manicurista, estilista, barbero) es una columna en la agenda. Inicial tiene agenda para 1 profesional, Pro para hasta 5 y Elite no tiene límite." },
      { q: "¿La clienta puede agendar sola?", a: "Sí. Agregas el bloque de citas a un embudo, pones el link en tu bio y la clienta elige un horario libre. La cita entra en la agenda y recibes el aviso." },
      { q: "¿Cómo llamo de vuelta a quien dejó de venir?", a: "En la lista de clientas, filtras a quien lleva más de 30, 60, 90 días o 1 año sin venir. Cada clienta tiene un botón que abre la conversación en WhatsApp." },
      { q: "¿Necesito saber de tecnología?", a: "No. Eliges una plantilla de embudo, cambias textos y fotos y publicas. La agenda funciona como un calendario normal." },
      { q: "¿Cómo funcionan los 7 días gratis?", a: "Creas la cuenta, eliges el plan y registras la tarjeta. No se cobra nada los primeros 7 días. Si cancelas antes de que termine la prueba, no pagas nada." },
      { q: "¿Es el mismo sistema de las clínicas?", a: "Es la misma Cliva. En una cuenta de belleza, el sistema llama clientas a quienes atiendes y muestra las plantillas de embudo de belleza." },
    ],
  },
  final: {
    title: "Tu próxima clienta está a |un link| de distancia.",
    sub: "Crea tu cuenta, pon el link en tu bio y sigue tu agenda desde el celular.",
    cta: "Probar 7 días gratis",
    note: "Sin cobro los primeros 7 días.",
  },
  footer: { tagline: "Agenda, embudos y clientas que regresan para salón, pestañas, cejas, uñas y barbería.", health: "Cliva para salud", login: "Entrar", signup: "Crear cuenta", rights: "Todos los derechos reservados." },
};

export const beautyDicts: Record<Locale, BeautyDict> = { pt, en, es };
