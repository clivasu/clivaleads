// Quiz de vendas da Cliva para donos de clínica no Brasil (tráfego pago).
// Fim: leva ao cadastro com 7 dias grátis (redirectUrl das configurações).
//
// O SQL dos dois quizzes (Brasil e México) sai de scripts/quiz-vendas-cliva-sql.ts.
//
// Regras do conteúdo: só o que a Cliva faz de verdade e só conta com os
// números que a própria pessoa deu. Sem depoimento inventado, sem resultado
// prometido. Fonte do salário mínimo de 2026 (R$ 1.621): Decreto 12.797/2025.
import type { FlowStep, PreviewMatch } from "@/lib/types";
import { blocks, type Quiz } from "./quiz-blocks";

const IMG = "/materiais/quiz-cliva-es"; // fotos (valem para os dois países)
const VID = "/materiais/quiz-cliva";
export const SIGNUP_URL = "https://cliva.me/login?cadastro=1&lang=pt";

const { child, step } = blocks("b2a5");

// O que a Cliva faz para cada vazamento marcado (tela do resultado).
const MATCHES: PreviewMatch[] = [
  { value: "whatsapp", pain: "Mensagem que ninguém respondeu", title: "Pré-atendimento 24 horas", body: "O quiz da clínica responde na hora e o paciente chega no WhatsApp com o caso explicado." },
  { value: "preco", pain: "Pergunta o preço e some", title: "Fila de retorno com a mensagem pronta", body: "A Cliva avisa quem chamar hoje e já deixa o texto escrito. É só tocar e enviar." },
  { value: "faltas", pain: "Marca e não aparece", title: "Aviso de falta no mesmo dia", body: "Quem cancelou ou faltou entra na lista para remarcar, antes de esfriar." },
  { value: "retorno", pain: "Faz uma vez e não volta", title: "Retorno com data certa", body: "Cada tratamento tem o seu prazo, e a Cliva lembra a equipe quando chega a hora." },
  { value: "origem", pain: "Não sabe qual anúncio traz paciente", title: "Origem de cada paciente", body: "Você vê de qual anúncio, post ou link a pessoa veio, até a venda." },
  { value: "previsao", pain: "Não sabe quanto vai faturar", title: "Meta do mês e quanto falta", body: "O Ecossistema mostra o que já entrou, quem vendeu e o ritmo para bater a meta." },
];

export const QUIZ_BR: Quiz = {
  name: "Quiz de vendas Cliva (Brasil)",
  slug: "raio-x-da-clinica",
  procedure: "Teste de 7 dias da Cliva",
  description: "Raio-X gratuito para donos de clínica no Brasil. Termina no cadastro com 7 dias grátis.",
  settings: {
    language: "pt",
    redirectUrl: SIGNUP_URL,
    allowBack: true,
    seoTitle: "Raio-X gratuito da sua clínica | Cliva",
    seoDescription: "Em 2 minutos, veja onde os pacientes escapam e como fica a sua clínica com o primeiro atendimento no automático.",
    ogImage: `https://cliva.me${VID}/og-br.jpg`,
    consentText: "Ao continuar, você aceita receber nosso contato. Seus dados estão protegidos (LGPD).",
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
    // 1. Gancho: previsibilidade
    step("hero", {
      image_url: `${VID}/capa.webp`,
      title: "Quanto a sua clínica vai faturar no mês que vem?",
      subtitle: "Faça o Raio-X grátis: em 2 minutos você vê onde os pacientes escapam e como prever o mês.",
      button_label: "Fazer o Raio-X grátis",
      hero_height: "lg",
      overlay_color: "#06302E",
      overlay_opacity: 60,
      overlay_dir: "bottom",
      text_align: "left",
    }),

    // 2. Especialidade
    step("question", {
      title: "Qual é a sua especialidade?",
      subtitle: "O Raio-X se ajusta ao seu tipo de clínica.",
      key: "especialidade",
      options: [
        { label: "Estética", value: "estetica", image_url: `${IMG}/estetica.webp`, image_style: "cover" },
        { label: "Odontologia", value: "odontologia", image_url: `${IMG}/dental.webp`, image_style: "cover" },
        { label: "Dermatologia", value: "dermatologia", image_url: `${IMG}/dermatologia.webp`, image_style: "cover" },
        { label: "Nutrição e emagrecimento", value: "nutricao", image_url: `${IMG}/nutricion.webp`, image_style: "cover" },
        { label: "Fisioterapia", value: "fisioterapia", image_url: `${IMG}/fisioterapia.webp`, image_style: "cover" },
        { label: "Outra especialidade", value: "outra", image_url: `${IMG}/consultorio.webp`, image_style: "cover" },
      ],
    }),

    // 3. Nome (bloco mágico)
    step("open_answer", {
      title: "Como posso te chamar?",
      subtitle: "Seu nome aparece só no seu Raio-X.",
      answer_kind: "short",
      save_as: "name",
      placeholder: "Seu primeiro nome",
      answer_required: true,
      answer_max: 60,
    }),

    // 4. Nome da clínica (aparece na prévia do Ecossistema)
    step("open_answer", {
      title: "{nome}, qual é o nome da sua clínica?",
      subtitle: "No final, você vê o sistema funcionando já com o nome dela.",
      key: "clinica",
      answer_kind: "short",
      placeholder: "Ex.: Clínica Bem Viver",
      answer_required: false,
      answer_max: 40,
    }),

    // 5. Onde escapa (pontua e alimenta o resultado)
    step("multi_choice", {
      title: "Onde você sente que mais perde paciente?",
      subtitle: "Marque tudo o que acontece por aí.",
      key: "vazamentos",
      options: [
        { label: "Mensagem no WhatsApp que ninguém respondeu", value: "whatsapp", emoji: "💬", score: 8 },
        { label: "Pergunta o preço e some", value: "preco", emoji: "💸", score: 8 },
        { label: "Marca e não aparece", value: "faltas", emoji: "📅", score: 8 },
        { label: "Faz uma vez e não volta", value: "retorno", emoji: "🔁", score: 8 },
        { label: "Não sei qual anúncio traz paciente", value: "origem", emoji: "🤷", score: 8 },
        { label: "Não sei quanto vou faturar no mês", value: "previsao", emoji: "📉", score: 8 },
      ],
    }),

    // 6. Tempo de resposta
    step("question", {
      title: "Um paciente novo manda mensagem às 21h. Quando a clínica responde?",
      options: [
        { label: "Na hora, sempre tem alguém", value: "hora", emoji: "⚡", score: 4 },
        { label: "Quando eu vejo, às vezes de casa", value: "eu", emoji: "🌙", score: 14 },
        { label: "Só no dia seguinte", value: "dia", emoji: "🕗", score: 18 },
        { label: "Tem mensagem que fica sem resposta", value: "nunca", emoji: "🙈", score: 20 },
      ],
    }),

    // 7. Follow-up
    step("question", {
      title: "Ele perguntou o preço e não marcou. O que acontece depois?",
      options: [
        { label: "Temos dia certo para chamar de novo", value: "processo", emoji: "✅", score: 4 },
        { label: "Chamamos se alguém lembrar", value: "lembrar", emoji: "🤞", score: 14 },
        { label: "Nada. Ele some", value: "nada", emoji: "🚪", score: 20 },
      ],
    }),

    // 8 a 10. A conta da clínica
    step("question", {
      title: "{nome}, quantas pessoas chamam a clínica por mês?",
      subtitle: "Some WhatsApp, Instagram, telefone e indicação. Pode ser por alto.",
      key: "contatos",
      options: [
        { label: "Até 30", value: "20", emoji: "🌱" },
        { label: "De 30 a 80", value: "55", emoji: "🌿" },
        { label: "De 80 a 200", value: "140", emoji: "🌳" },
        { label: "Mais de 200", value: "250", emoji: "🌲" },
      ],
    }),
    step("question", {
      title: "De cada 10 pessoas que chamam, quantas marcam?",
      key: "marcam",
      options: [
        { label: "1 ou 2", value: "1.5", emoji: "😕", score: 10 },
        { label: "3 ou 4", value: "3.5", emoji: "😐", score: 8 },
        { label: "5 ou 6", value: "5.5", emoji: "🙂", score: 5 },
        { label: "7 ou mais", value: "7.5", emoji: "😃", score: 2 },
      ],
    }),
    step("question", {
      title: "Quanto um paciente novo costuma gastar na primeira vez?",
      key: "ticket",
      options: [
        { label: "Até R$ 200", value: "150" },
        { label: "De R$ 200 a R$ 500", value: "350" },
        { label: "De R$ 500 a R$ 1.500", value: "1000" },
        { label: "Mais de R$ 1.500", value: "2000" },
      ],
    }),

    // 11. Previsibilidade
    step("question", {
      title: "E hoje você consegue prever o faturamento do mês que vem?",
      options: [
        { label: "Sim, sei quanto vai entrar", value: "sim", emoji: "🎯", score: 2 },
        { label: "Tenho uma ideia", value: "ideia", emoji: "🤏", score: 8 },
        { label: "Não, descubro no fim do mês", value: "nao", emoji: "🙃", score: 14 },
      ],
    }),

    // 12 e 13. A conta
    step("loading", {
      messages: ["Somando os contatos do mês...", "Vendo quem fica pelo caminho...", "Fechando a conta da sua clínica..."],
      duration_ms: 3600,
    }),
    step("clinic_preview", {
      title: "{nome}, esta é a conta da sua clínica",
      subtitle: "Feita com os números que você acabou de me dar.",
      preview_view: "forecast",
      preview_currency: "BRL",
    }),

    // 14. Virada
    step("container", { title: "O problema não é você, {nome}. É depender da memória.", gap: 14 }, [
      child("image", { url: `${IMG}/recepcion.webp`, alt: "Recepção de uma clínica com muito trabalho" }),
      child("text", {
        body: "Quando cada passo depende de alguém lembrar, o paciente escapa nos intervalos: a mensagem da noite, o preço sem resposta, o retorno que ninguém marcou. Veja como a Cliva fecha cada um deles.",
      }),
    ]),

    // 15. Vídeo 1: pré-atendimento
    step("container", { title: "1. O pré-atendimento responde por você", gap: 14 }, [
      child("video", { url: `${VID}/pre-atendimento-pt.mp4`, video_poster: `${VID}/pre-atendimento-pt.webp`, video_provider: "mp4", video_autoplay: true, video_aspect: "4:5", alt: "Vídeo: paciente responde o quiz da clínica e chega no WhatsApp com o caso explicado" }),
      child("alert", { variant: "success", body: "Este quiz que você está respondendo foi feito na Cliva. O da sua clínica funciona igual, 24 horas por dia." }),
    ]),

    // 16. Microcompromisso
    step("question", {
      title: "Se o paciente já chegasse no WhatsApp dizendo o que quer e para quando, o que mudaria?",
      key: "mudanca",
      options: [
        { label: "Minha equipe ganharia tempo", value: "tempo", emoji: "⏳" },
        { label: "Fecharíamos mais", value: "fechar", emoji: "🤝" },
        { label: "Eu pararia de responder à noite", value: "noite", emoji: "😴" },
        { label: "Tudo isso", value: "tudo", emoji: "🙌" },
      ],
    }),

    // 17. Vídeo 2: agenda
    step("container", { title: "2. Cada contato vira horário na agenda", gap: 14 }, [
      child("video", { url: `${VID}/agenda-pt.mp4`, video_poster: `${VID}/agenda-pt.webp`, video_provider: "mp4", video_autoplay: true, video_aspect: "4:5", alt: "Vídeo: o contato vira horário na agenda, com a ficha do paciente e a oferta da consulta" }),
      child("text", { body: "Agenda por profissional, ficha do paciente e o que foi oferecido na consulta, tudo no mesmo lugar." }),
    ]),

    // 18. Agenda hoje
    step("question", {
      title: "E hoje, onde fica a agenda da clínica?",
      key: "agenda_hoje",
      options: [
        { label: "No caderno ou na agenda de papel", value: "papel", emoji: "📒", score: 4 },
        { label: "No Google Agenda ou na planilha", value: "google", emoji: "🗓️", score: 2 },
        { label: "Em outro sistema", value: "sistema", emoji: "💻" },
        { label: "No WhatsApp e na cabeça", value: "cabeca", emoji: "🧠", score: 6 },
      ],
    }),

    // 19. Vídeo 3: retorno e meta
    step("container", { title: "3. Quem sumiu volta para a fila", gap: 14 }, [
      child("video", { url: `${VID}/retorno-pt.mp4`, video_poster: `${VID}/retorno-pt.webp`, video_provider: "mp4", video_autoplay: true, video_aspect: "4:5", alt: "Vídeo: fila de retorno do dia com a mensagem pronta e a meta do mês subindo" }),
      child("text", { body: "A Cliva monta a lista de quem chamar hoje, com a mensagem pronta. Sua equipe só toca e envia, e você acompanha a meta do mês." }),
    ]),

    // 20. Ecossistema interativo
    step("clinic_preview", {
      title: "{nome}, sua clínica com a Cliva",
      subtitle: "Um mês em 24 segundos, com seus números.",
      preview_view: "map",
      preview_currency: "BRL",
    }),

    // 21. Quando
    step("question", {
      title: "Quando você quer a sua clínica funcionando assim?",
      options: [
        { label: "Hoje mesmo", value: "hoje", emoji: "🚀", score: 6 },
        { label: "Esta semana", value: "semana", emoji: "📆", score: 4 },
        { label: "Este mês", value: "mes", emoji: "🗓️", score: 2 },
        { label: "Só estou conhecendo", value: "conhecendo", emoji: "👀" },
      ],
    }),

    // 22. WhatsApp (opcional)
    step("open_answer", {
      title: "Quer ajuda para montar a sua?",
      subtitle: "Deixe seu WhatsApp e a equipe da Cliva te chama. Se preferir seguir sozinho, é só pular.",
      answer_kind: "short",
      save_as: "phone",
      placeholder: "(00) 00000-0000",
      answer_required: false,
      answer_max: 20,
    }),

    // 23 e 24. Resultado
    step("loading", {
      messages: ["Cruzando suas respostas, {nome}...", "Vendo o que a Cliva resolve aí...", "Seu Raio-X está pronto"],
      duration_ms: 3600,
    }),
    step("clinic_preview", {
      title: "{nome}, seu Raio-X está pronto",
      preview_view: "match",
      preview_matches: MATCHES,
      tiers: [
        { min: 0, badge: "Boa base, falta medir", title: "Sua clínica já tem organização", body: "O próximo passo é ver de onde vem cada paciente, quanto cada profissional vende e quanto falta para a meta." },
        { min: 45, badge: "Boa hora para começar", title: "Tem paciente escapando em pontos-chave", body: "Parte do atendimento depende de alguém lembrar. Com processo, esses horários voltam para a agenda." },
        { min: 72, badge: "A Cliva é para você agora", title: "Sua clínica está deixando consulta na mesa", body: "São os pontos que mais melhoram quando atendimento, agenda e retorno trabalham juntos." },
      ],
    }),

    // 25. Oferta (última etapa: o botão leva ao cadastro)
    step("container", {
      title: "{nome}, monte a sua clínica na Cliva hoje",
      subtitle: "Teste 7 dias grátis, com pacientes de verdade.",
      gap: 16,
      hide_continue: true,
    }, [
      child("image", { url: `${IMG}/plan.webp`, alt: "Dona de clínica acompanhando a agenda com tranquilidade" }),
      child("stats", {
        title: "Sua primeira semana",
        stats: [
          { value: "Dia 1", label: "seu quiz de pré-atendimento no ar" },
          { value: "Dia 3", label: "agenda e fichas na Cliva" },
          { value: "Dia 7", label: "sua meta do mês na tela" },
        ],
      }),
      child("buttons", { buttons: [{ label: "Começar meus 7 dias grátis" }], size: "lg" }),
      child("alert", { variant: "info", body: "Para comparar: uma pessoa a mais na recepção custa pelo menos R$ 1.621 por mês (salário mínimo de 2026, sem encargos). A Cliva começa em R$ 49,90 por mês, só depois do teste." }),
      child("faq", {
        title: "Perguntas frequentes",
        faqs: [
          { q: "Não pago nada mesmo em 7 dias?", a: "Nada. Você cadastra o cartão ao criar a conta e, se cancelar antes de o teste acabar, não paga." },
          { q: "Quanto custa depois do teste?", a: "A partir de R$ 49,90 por mês. Agenda, pacientes e Ecossistema vêm em todos os planos. O que muda é a quantidade de quizzes e de contatos." },
          { q: "Preciso entender de tecnologia?", a: "Não. Você escolhe um modelo, troca os textos e as fotos e publica. É tudo visual." },
          { q: "Já uso outro sistema. E agora?", a: "Dá para começar só pelo pré-atendimento e manter a sua agenda atual. Quando quiser, você traz o resto." },
          { q: "Como o paciente chega no meu WhatsApp?", a: "No fim do quiz, a Cliva monta a mensagem com as respostas e abre a conversa no seu WhatsApp, com nome, motivo e prazo." },
          { q: "Os dados dos pacientes ficam seguros?", a: "Cada clínica tem a sua conta separada, e os formulários pedem o consentimento do paciente, como manda a LGPD." },
        ],
      }),
      child("buttons", { buttons: [{ label: "Quero testar na minha clínica" }], size: "lg" }),
      child("text", { body: "7 dias grátis. Cancele quando quiser." }),
    ]),
  ] as FlowStep[],
};
