// Gera as etapas dos 4 funis da clínica de demonstração (endocrinologia) com o
// mesmo construtor dos modelos do app, para colar em supabase/seed/demo_ao_vivo.sql.
// Uso: npx vite-node -c vitest.config.ts scripts/demo-ao-vivo-flows.ts > /tmp/flows.sql
import { buildSpecialtySteps } from "@/lib/specialty-templates";

type Spec = Parameters<typeof buildSpecialtySteps>[0];
const ILLUSTRATIVE = "Imagem ilustrativa. Use fotos reais com autorização do paciente.";

// key = pasta de imagens em public/templates (reaproveitadas).
export const DEMO_FLOWS: (Spec & { slug: string })[] = [
  {
    key: "nutri", slug: "emagrecimento-metabolismo", specialty: "Endocrinologia",
    name: "Avaliação de emagrecimento e metabolismo", procedure: "Consulta endocrinológica",
    description: "Mostra se vale uma avaliação do metabolismo com o endocrinologista.", accent: "#0d9488",
    hero: { title: "Você faz dieta, perde peso e ele volta?", subtitle: "Responda em 2 minutos e veja se vale uma avaliação do seu metabolismo com o endocrinologista.", button: "Começar avaliação" },
    goal: { title: "O que você mais quer hoje?", options: ["Perder peso com acompanhamento", "Entender meu metabolismo", "Controlar a ansiedade com comida", "Cuidar da tireoide e dos hormônios"], emojis: ["⚖️", "🔬", "🍫", "🦋"] },
    pains: { title: "Você percebe algum destes sinais?", options: ["Cansaço mesmo dormindo bem", "Fome fora de hora", "Peso que volta depois da dieta", "Inchaço frequente", "Exames alterados"] },
    rating: { title: "O quanto o peso atrapalha a sua rotina?", low: "Pouco", high: "Muito" },
    beforeAfter: { title: "Acompanhamento com metas por etapa", caption: ILLUSTRATIVE },
    chart: {
      axis: ["0%", "Início", "> 75%", "100%"],
      callout: "**Atenção:** o ideal é chegar a **75%** de equilíbrio entre alimentação, sono e exames",
      warning: "⭕ **Efeito sanfona:** dietas sem acompanhamento costumam trazer o peso de volta.",
      message: "Uma avaliação com exames mostra o que está travando e qual caminho faz sentido para você.",
    },
    interest: { title: "Você gostaria de agendar uma consulta com o endocrinologista?", yes: "Sim, quero agendar", soon: "Quero saber valores primeiro" },
    whatsapp: { title: "Sua avaliação está pronta", body: "Envie suas respostas para a equipe e escolha o melhor horário para a consulta.", button: "Falar com a clínica no WhatsApp" },
    exitBody: "Tudo bem! Quando quiser cuidar disso, volte por aqui. A gente te ajuda a dar o primeiro passo.",
    final_message: "Olá! Fiz a avaliação de emagrecimento e quero agendar uma consulta.",
  },
  {
    key: "enfermagem", slug: "protese-mamaria", specialty: "Cirurgia plástica",
    name: "Prótese mamária: avaliação com a cirurgiã", procedure: "Consulta cirurgia plástica",
    description: "Prepara a paciente para a consulta de avaliação de prótese mamária.", accent: "#e11d48",
    hero: { title: "Pensando em colocar prótese de silicone?", subtitle: "Responda algumas perguntas e chegue à consulta sabendo o que perguntar à cirurgiã plástica.", button: "Começar" },
    goal: { title: "O que você busca?", options: ["Mais volume", "Recuperar após a gestação", "Corrigir assimetria", "Trocar uma prótese antiga"], emojis: ["✨", "🤱", "⚖️", "🔁"] },
    pains: { title: "O que mais pesa na sua decisão?", options: ["Medo da cirurgia", "Tempo de recuperação", "Resultado natural", "Valor e formas de pagamento", "Opinião da família"] },
    rating: { title: "O quanto isso mexe com a sua autoestima?", low: "Pouco", high: "Muito" },
    chart: {
      axis: ["0%", "Dúvidas", "> 75%", "100%"],
      callout: "**Importante:** uma decisão segura começa com **avaliação presencial** e exames",
      warning: "⭕ **Cada corpo é um caso:** tipo de prótese, tamanho e técnica só são definidos na avaliação.",
      message: "Na consulta, a cirurgiã explica as opções, os riscos e a recuperação, sem compromisso de cirurgia.",
    },
    interest: { title: "Você gostaria de agendar a consulta de avaliação?", yes: "Sim, quero agendar", soon: "Quero entender valores primeiro" },
    whatsapp: { title: "Suas respostas estão prontas", body: "Envie para a equipe da Dra. Helena e combine o melhor horário.", button: "Falar com a clínica no WhatsApp" },
    exitBody: "Tudo bem! Essa é uma decisão importante. Quando quiser conversar, é só voltar por aqui.",
    final_message: "Olá! Respondi a avaliação de prótese mamária e quero agendar uma consulta.",
  },
  {
    key: "estetica", slug: "pele-rejuvenescimento", specialty: "Dermatologia",
    name: "Pele e rejuvenescimento: diagnóstico", procedure: "Consulta dermatológica",
    description: "Diagnóstico de pele que leva para a consulta dermatológica.", accent: "#7c3aed",
    hero: { title: "Manchas, rugas ou flacidez te incomodam no espelho?", subtitle: "Faça o diagnóstico gratuito e veja qual cuidado dermatológico combina com a sua pele.", button: "Começar diagnóstico" },
    goal: { title: "O que você quer melhorar primeiro?", options: ["Rugas e linhas de expressão", "Manchas e melasma", "Flacidez", "Acne e oleosidade"], emojis: ["🪞", "🌞", "💆", "💧"] },
    pains: { title: "Quais destes você percebe?", options: ["Pele sem viço", "Olheiras marcadas", "Poros dilatados", "Manchas que voltam", "Bigode chinês"] },
    rating: { title: "O quanto isso afeta a sua confiança?", low: "Pouco", high: "Muito" },
    beforeAfter: { title: "Tratamento planejado por etapas", caption: ILLUSTRATIVE },
    chart: {
      axis: ["0%", "Sinais leves", "> 75%", "100%"],
      callout: "**Atenção:** a pele saudável fica acima de **75%** de hidratação e proteção",
      warning: "⭕ **Sem proteção diária:** manchas e linhas tendem a se aprofundar com o tempo.",
      message: "A consulta define o tratamento certo para o seu tipo de pele, sem excessos.",
    },
    interest: { title: "Você gostaria de agendar uma consulta com a dermatologista?", yes: "Sim, quero agendar", soon: "Quero saber valores primeiro" },
    whatsapp: { title: "Seu diagnóstico está pronto", body: "Envie suas respostas para a equipe da Dra. Camila e escolha o melhor horário.", button: "Falar com a clínica no WhatsApp" },
    exitBody: "Tudo bem! Quando quiser cuidar da sua pele, volte por aqui.",
    final_message: "Olá! Fiz o diagnóstico de pele e quero agendar uma consulta.",
  },
  {
    key: "fisio", slug: "vasinhos-varizes", specialty: "Angiologia",
    name: "Vasinhos e varizes: avaliação vascular", procedure: "Consulta vascular + Doppler",
    description: "Mostra se é hora de uma avaliação vascular com Doppler.", accent: "#0284c7",
    hero: { title: "Vasinhos nas pernas ou sensação de peso no fim do dia?", subtitle: "Responda em 2 minutos e veja se é hora de uma avaliação com o angiologista.", button: "Começar avaliação" },
    goal: { title: "O que mais te incomoda?", options: ["Vasinhos aparentes", "Varizes", "Pernas pesadas e inchadas", "Dor ou câimbra à noite"], emojis: ["🦵", "🩺", "🎈", "🌙"] },
    pains: { title: "Você percebe algum destes sinais?", options: ["Inchaço no fim do dia", "Coceira ou queimação", "Manchas escuras na pele", "Piora no calor", "Histórico na família"] },
    rating: { title: "O quanto isso atrapalha o seu dia a dia?", low: "Pouco", high: "Muito" },
    chart: {
      axis: ["0%", "Sinais leves", "> 75%", "100%"],
      callout: "**Atenção:** a circulação ideal das pernas fica acima de **75%**",
      warning: "⭕ **Sem cuidado:** vasinhos e varizes costumam aumentar com os anos.",
      message: "O exame com Doppler mostra a causa e o tratamento indicado para o seu caso.",
    },
    interest: { title: "Você gostaria de agendar a avaliação vascular com Doppler?", yes: "Sim, quero agendar", soon: "Quero saber valores primeiro" },
    whatsapp: { title: "Sua avaliação está pronta", body: "Envie suas respostas para a equipe do Dr. André e escolha o melhor horário.", button: "Falar com a clínica no WhatsApp" },
    exitBody: "Tudo bem! Se os sinais aumentarem, volte por aqui.",
    final_message: "Olá! Fiz a avaliação vascular e quero agendar uma consulta.",
  },
];

// SQL: um literal jsonb por funil, com as etapas na ordem ([{type, config}]).
const q = (s: string) => `'${s.replace(/'/g, "''")}'`;
const lines = DEMO_FLOWS.map((f) => {
  const steps = buildSpecialtySteps(f).map((s) => ({ type: s.type, config: s.config }));
  return `    (${q(f.slug)}, ${q(f.name)}, ${q(f.procedure)}, ${q(f.description)}, ${q(`/templates/${f.key}/cover.webp`)}, ${q(f.final_message)},\n     ${q(JSON.stringify(steps))}::jsonb)`;
});
console.log(lines.join(",\n"));
