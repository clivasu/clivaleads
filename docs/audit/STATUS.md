# Status da auditoria

Legenda: **feito** (código pronto na branch) · **testado** (teste automatizado ou manual executado) · **pendente** · **bloqueado** · **autorização** (precisa de autorização para produção).

Branch: `fix/security-integrity-cliva`, com merge na `main` (PR #1, `bdffdaf`) em 2026-10-12.

**Produção (2026-10-12):** migrations 0010 a 0014 aplicadas no Supabase; deploy `bdffdaf` no ar em cliva.me; teste com login aprovado (funis, imagens, leads, Analytics, Agenda, admin). Pendentes: rotação das credenciais expostas, rate limit no firewall da Vercel, variável `LEAD_TOKEN_SECRET`.

## Entrega A — Fase 0 e Fase 1

| Item | Situação | Evidência |
|---|---|---|
| Inventário e baseline | feito | `docs/audit/BASELINE.md` |
| Next.js 16.3.5 → 16.3.8, `npm audit` de produção zerado | feito, testado | `npm audit --omit=dev`: 0 vulnerabilidades |
| `npm run lint` (ESLint 9) | feito, testado | 0 erros, 24 avisos registrados (nenhum nos arquivos da Entrega C) |
| `npm run typecheck` | testado | sem erros |
| `npm test` (Vitest + Postgres real via PGlite) | feito, testado | 133 testes passando (após a Entrega D) |
| `npm run build` / `build:local` | testado | build local com webpack passa |
| CI (GitHub Actions) | feito | `.github/workflows/ci.yml`; roda quando a branch for enviada |
| 1.1 Sem autoelevação a superadmin | feito, testado | grant por coluna + trigger; teste ANTES/DEPOIS |
| 1.2 Sem vínculo/criação de clínica pelo cliente | feito, testado | policies removidas; teste ANTES/DEPOIS |
| 1.2 Papéis owner/admin/attendant | feito, testado | atendente lê e atualiza leads, não edita funil nem clínica |
| 1.2 Identificador reservado no banco | feito, testado | trigger `organizations_guard_slug` |
| 1.2 Convite de equipe com token | pendente | não existe tela de equipe hoje; vínculo só pelo cadastro |
| 1.3 Storage por pasta da clínica | feito, testado | policies + upload em `<clinica>/img|video/` |
| 1.3 Limite de tipo/tamanho no Storage | feito, testado | 50 MB, sem SVG |
| 1.4 Segredos fora do funil público | feito, testado | `flow_private_settings`; funil público sem `settings` |
| 1.4 Segredo mascarado no editor | feito | campo mostra "configurado"; vazio mantém o atual |
| 1.4 Rotação dos segredos já expostos | autorização | segredos que estavam públicos devem ser trocados no CRM de destino |
| 1.5 APIs públicas validadas (Zod, 64 KB, rate limit) | feito, testado | testes de unidade + chamadas reais ao servidor local |
| 1.5 Clínica derivada do funil; score no servidor | feito, testado | `lib/security/scoring.ts` |
| 1.5 Token de posse para o PATCH do WhatsApp | feito, testado | `lib/security/lead-token.ts` |
| 1.5 Idempotência da captura (`client_ref`) | feito, testado no banco | índice único + reaproveitamento no POST |
| 1.5 Rate limit distribuído (firewall Vercel) | autorização | configurar no painel da Vercel |
| 1.6 Scripts livres no `<head>` desativados | feito | campo substituído por aviso; conteúdo antigo guardado e não executado |
| 1.6 Mapa de dados e LGPD | feito | `docs/audit/LGPD.md` (revisão jurídica recomendada) |
| Aplicar 0010 em produção | feito (2026-10-12) | seguir `docs/audit/DEPLOY_SAFE.md` |

## Entrega B — Fase 2

| Item | Situação | Evidência |
|---|---|---|
| 2.1 Save atômico do funil (função `save_flow`, RLS valendo) | feito, testado | erro numa etapa desfaz tudo; teste em `tests/db/integrity.test.ts` |
| 2.1 Ids de etapas estáveis e lógica (goto) preservada ao salvar | feito, testado | bug encontrado: salvar quebrava "vá para a etapa Y"; `tests/unit/flow-persistence.test.ts` |
| 2.1 Modelos criados com lógica entre etapas preservada | feito | mesmo mecanismo de ids |
| 2.2 Configurações salvas recarregam no editor | feito, testado | teste de ida e volta (SEO, pixels, cookies, privacidade, redirecionamento) |
| 2.3 Lead incompleto não é gravado (respostas falharam = lead desfeito) | feito (Entrega A) | `app/api/sessions/route.ts` |
| 2.3 Excluir lead funciona (policy de DELETE, respostas em cascata) | feito, testado | antes devolvia sucesso sem apagar |
| 2.3 Editar/excluir lead informa falha real | feito | `lib/data/leads.ts` |
| 2.4 Agenda no banco (profissionais, procedimentos, pacientes, agendamentos) | feito, testado no banco | `0012_schedule.sql`, `tests/db/schedule.test.ts` |
| 2.4 Sem horário sobreposto por profissional (cancelado não conta) | feito, testado | restrição `schedule_no_overlap` |
| 2.4 Isolamento entre clínicas e atendente com acesso | feito, testado | 9 testes |
| 2.4 Importação da agenda do navegador com confirmação e resumo | feito | banner na Agenda; cópia local só apagada a pedido |
| 2.4 Atualização entre dispositivos | feito | refresh ao voltar para a aba e a cada 60 s |
| 2.4 Teste em dois navegadores com Supabase real | autorização | depende de staging/produção |
| 2.5 Webhook Stripe idempotente e à prova de ordem | feito, testado | `lib/billing/sync.ts`, `tests/unit/billing.test.ts` |
| 2.5 Assinatura do webhook inválida/adulterada rejeitada | testado | 400 nos testes |
| 2.5 Origem canônica no checkout/portal | feito, testado | `lib/site-url.ts` |
| 2.5 Corrida no limite de funis publicados | pendente (risco aceito) | exige duas publicações simultâneas da mesma clínica; avaliar trigger no banco |
| 2.6 `/f/<slug>` → URL canônica, determinístico | feito | funil publicado mais antigo com o slug (dono do link antes da 0004) |
| Aplicar 0011 e 0012 em produção | feito (2026-10-12) | `docs/audit/DEPLOY_SAFE.md` |

## Entrega C — Fase 3

| Item | Situação | Evidência |
|---|---|---|
| Eventos padronizados (`page_view`, `flow_started`, `step_view`, `step_completed`, `flow_completed`, `flow_exited`, `whatsapp_clicked`, `lead_qualified`, `appointment_booked`) | feito, testado | `0013_events.sql`; tipos antigos mantidos no check |
| `flow_started` só na primeira interação real (não na abertura) | feito | `components/flow-runner/flow-runner.tsx` |
| `step_view`/`step_completed` só com posição e id interno da etapa (nunca resposta) | feito, testado | validação Zod recusa metadados |
| `flow_completed` não conta quem foi para o final "sem interesse" (`flow_exited`) | feito, testado | fixture v3 |
| `whatsapp_clicked` só quando o WhatsApp abre; formulário/"Continuar" viram `final_cta_clicked` | feito, testado | fixture v4; PATCH com `action` |
| Corrida POST × PATCH (clique enquanto o lead é gravado) | feito | cliques pendentes aplicados após o POST |
| `lead_qualified` gravado pelo servidor (score ≥ 61), uma vez por lead | feito, testado | índice único `(lead_session_id, type)` |
| `appointment_booked` só quando a clínica marca agendado/convertido, uma vez por lead | feito, testado | gatilho no banco; vale para qualquer tela |
| Código de tracking morto removido (`question_viewed`, `option_clicked`, `flow_disqualified`) | feito | eram descartados pelo servidor |
| `event_id` e deduplicação de reenvio | feito, testado | índice único + upsert `ignoreDuplicates` |
| Visitas × visitantes únicos × inícios × conclusões × leads com contato × cliques × agendamentos | feito, testado | `analytics_overview` (números exatos na fixture) |
| Agregações no banco (sem o limite de 1.000 linhas nem o recorte de 200 leads) | feito, testado | RPCs `analytics_overview` e `analytics_answers` (RLS valendo) |
| Isolamento entre clínicas nas métricas | feito, testado | clínica B pedindo o id da A recebe zeros |
| Taxas com denominador explícito e período anterior comparável | feito, testado | `lib/analytics/metrics.ts`, `period.ts` |
| Filtros: período, funil, procedimento, origem, campanha | feito, testado | UTM gravada também nos eventos |
| Paginação da lista de leads no banco | feito | 50 por página, total exato |
| "Receita" renomeada para **potencial estimado** | feito | tooltip explica que não é faturamento |
| Sem números demo com banco real; "sem dados" quando vazio | feito | demo só sem Supabase |
| Gráficos (Recharts) com definição de cada métrica no ⓘ | feito | `/analytics` e resumo em `/flows` |
| Editar/excluir lead desfaz na tela se o banco recusar | feito | `components/leads/leads-table.tsx` |
| Abandono por etapa | feito | só com funil selecionado e só com dados registrados após a 0013 |
| Preço por procedimento configurável pela clínica | pendente | hoje usa ticket fixo (rotulado como estimativa) |
| Receita confirmada | pendente | não existe fonte de receita real no sistema |
| Aplicar 0013 em produção | feito (2026-10-12) | `docs/audit/DEPLOY_SAFE.md` |
| Bug: `cliva.me/<identificador>` dava 404 para conta só com Link na Bio publicado (ou sem funil publicado) | feito, testado | `0014_public_handle.sql`, `tests/db/public-handle.test.ts`; independe das outras migrations |

## Entrega D — Fase 4

| Item | Situação | Evidência |
|---|---|---|
| Pixels Meta, GA4 e TikTok funcionando (antes: só salvos, nada carregava) | feito, testado | `components/flow-runner/marketing-pixels.tsx`; verificado no navegador |
| IDs de pixel validados por provedor (editor e servidor) | feito, testado | `lib/public-funnel-config.ts` |
| Pixels só após consentimento; "Recusar" impede carregamento; link "Cookies" para rever | feito, testado | rede: 0 requisições antes de aceitar |
| Eventos aos pixels sem respostas, contato ou score | feito, testado | rede: só `PageView`, `Lead`, `Contact`, sem parâmetros |
| GTM desativado (scripts livres) | feito | ID salvo guardado e não carregado |
| Microsoft Clarity / gravação de sessão | não usado | nenhum script no projeto |
| SEO do funil: título, descrição, imagem OG, favicon, noindex, canonical | feito, testado | `lib/seo.ts`; rota `/<identificador>/<funil>` |
| `robots.txt` (painel e APIs fora do índice) | feito | `app/robots.ts` |
| Redirecionar após conversão (https) | feito | `flow-runner.tsx` |
| Texto de consentimento e link de privacidade no funil | feito | formulário e rodapé |
| Webhook: fila durável, idempotente, 6 tentativas com espera crescente | feito, testado | `0015_webhooks.sql`, `lib/integrations/webhook-outbox.ts` |
| Webhook: assinatura HMAC, segredo gerado e rotacionável, nunca exibido de novo | feito, testado | `X-Cliva-Signature`; `docs/integrations/WEBHOOKS.md` |
| Webhook: proteção contra SSRF (https público, IP checado depois do DNS, sem redirecionamento) | feito, testado | 30 casos em `tests/unit/integrations.test.ts` |
| Webhook: respostas do questionário só com opt-in | feito, testado | desligado por padrão |
| "Testar webhook" real, sem criar lead | feito | `lib/actions/webhooks.ts` |
| Histórico de entregas e "Reenviar" | feito, testado | RLS: só owner/admin da clínica |
| Reiniciar ao concluir, Permitir voltar, Salvar progresso, CSS personalizado | em breve | marcados no editor; antes pareciam ativos |
| Notificação de novo lead por e-mail/WhatsApp | pendente | não aparece no editor; sem envio |
| Domínio personalizado | em breve | arquitetura em `docs/integrations/CUSTOM_DOMAINS.md` |
| Aplicar 0015 em produção e `CRON_SECRET` na Vercel | autorização | `docs/audit/DEPLOY_SAFE.md` |

## Demonstração e Dashboard real (fora do plano da auditoria)

| Item | Situação | Evidência |
|---|---|---|
| Dashboard inicial lê a agenda (antes: zeros fixos em conta real) | feito, testado | `0016_dashboard_home.sql`, `lib/data/home.ts` |
| Preço por procedimento; receita = atendimentos concluídos | feito, testado | `schedule_procedures.price_cents` |
| Script de demonstração da Dra. Marina (dados fictícios) e remoção | feito, testado | `supabase/seed/`, `tests/db/demo-seed.test.ts` |

## Agendamento online (fora do plano da auditoria)

| Item | Situação | Evidência |
|---|---|---|
| Bloco "Agendamento" no funil com horários livres reais | feito, testado | `components/flow-runner/booking-step.tsx`, `lib/booking/slots.ts` |
| Regras por clínica (horário, pausa, antecedência, janela, feriados, bloqueios, confirmação) | feito, testado | Configurações; `0018_online_booking.sql` |
| Sem horário duplo (concorrência) e sem pedido duplicado | feito, testado | `tests/db/booking.test.ts` |
| Notificações no calendário do topo (contagem de não lidas) | feito, testado | `components/dashboard/booking-notifications.tsx`; RLS testada |
| Aplicar 0018 em produção | autorização | `docs/integrations/AGENDAMENTO_ONLINE.md` |

## Fichas de pacientes e lead manual (fora do plano da auditoria)

| Item | Situação | Evidência |
|---|---|---|
| Página Pacientes (busca por nome/telefone/CPF, atendimentos, último e próximo) | feito | `app/(dashboard)/patients` |
| Ficha completa: dados pessoais, endereço, emergência, anamnese, alertas de saúde, consentimento LGPD | feito, testado | `lib/patients.ts`, `components/patients/patient-chart.tsx` |
| Histórico de atendimentos e origem (lead do funil e respostas) | feito | aba Atendimentos / Origem |
| CPF validado e único por clínica | feito, testado | `0019_patient_records.sql`, `tests/db/patients.test.ts` |
| Lead manual (página Leads) fora das métricas e da cota do plano | feito, testado | RLS `source = 'manual'` |
| Novo agendamento: busca de pacientes e leads, preenchimento automático | feito | `components/schedule/appointment-modal.tsx` |
| Aplicar 0019 em produção | autorização | `supabase/deploy/APLICAR_0019.sql` |

## App no celular e segurança (nov/2026)

| Item | Situação | Evidência |
|---|---|---|
| Next 16.4.5 (corrige GHSA-2464-fhr4-w9xw, GHSA-673q-mjm6-r5xr, GHSA-p3m5-59mp-jv5r) | feito, testado | `npm audit`: sem críticas |
| Otimizador de imagens sem domínios externos | feito | nenhuma tela usa `next/image` |
| Zod < 4.6.6 (GHSA-mrhx-c7xc-m3w5, alta) | pendente | exige migrar para Zod 4; APIs públicas já limitam o corpo a 64 KB |
| App instalável (PWA), sem dados no aparelho | feito, testado | `docs/integrations/APP_CELULAR.md`, `tests/unit/pwa.test.ts` |
| Navegação no celular (antes não existia menu) | feito | `components/dashboard/mobile-nav.tsx` |
| "Sair" encerra a sessão (antes só abria /login) | feito | `components/dashboard/sign-out-button.tsx` |
| Instalação em aparelho real | pendente | conferir depois do deploy (Android e iPhone) |

## Próximas entregas

| Entrega | Itens | Situação |
|---|---|---|
| E | medições de performance, fontes, headers de segurança, observabilidade | pendente |

## Auditoria de acesso público (27/11/2026)

Verificado com todas as migrations aplicadas (PGlite) e nas rotas do app.

Já protegido: leads, respostas, eventos, pacientes e fichas, agenda, notificações, cobrança, configurações privadas dos funis, webhooks e perfis só são lidos por membros da clínica (RLS). APIs públicas derivam a clínica do funil publicado, validam a entrada, têm limite de requisições e o lead só é alterado com token assinado. Ações do servidor que usam a service role conferem permissão antes (admin geral, owner/admin do funil). Cron exige `CRON_SECRET`; webhook da Stripe confere a assinatura.

Corrigido (0020 + deploy):
- `cliva.me/<identificador>` listava todos os funis publicados da conta. Agora mostra só o Link na Bio publicado; sem bio, 404.
- Com a chave pública (anon), dava para listar pela API todas as clínicas com algo publicado (nome, WhatsApp, Instagram), todos os funis publicados com as etapas e todas as bios. Agora o público só abre pelo endereço exato (`public_funnel`, `public_bio`, `public_legacy_path`).
- Storage: qualquer pessoa listava os arquivos de todas as clínicas. Agora cada clínica lista só os seus; os links públicos continuam funcionando.
- Painel e login não podem ser abertos dentro de outro site (X-Frame-Options/frame-ancestors). Cabeçalhos nosniff, Referrer-Policy, HSTS e Permissions-Policy em todo o site.

Pendente (não é código): revogar os tokens expostos no chat, rate limit no firewall da Vercel (o limite atual é por instância), conferir no painel do Supabase a confirmação de e-mail e a proteção contra senhas vazadas.

## Revisão de segurança de 2026-12-12 (partes criadas depois de outubro)

Revisado por leitura do código e com os testes automáticos: agendamento online, fichas de paciente, área da equipe por link e código, Ecossistema, ponte e servidor do WhatsApp. Nada foi feito no banco de produção. E1 a E3 publicados junto com o Reviver por período.

| # | Achado | Gravidade | Situação |
|---|---|---|---|
| E1 | Profissional da área da equipe conseguia abrir a ficha de qualquer paciente da clínica: bastava marcar um horário usando o id dela. | Média | Corrigido em `lib/actions/staff-portal.ts` (só reaproveita ficha de quem ele já atende) |
| E2 | Agendamento online ligava ao horário um lead de outra clínica se o token do lead fosse válido. Não expunha dados, mas misturava registros. | Baixa | Corrigido em `lib/booking/server.ts` (`linkLead` confere a clínica) |
| E3 | Página da área da equipe (`/equipe/<link>`) podia ser aberta dentro de outro site e não pedia para ficar fora do Google. | Baixa | Corrigido em `next.config.mjs` (sem iframe, `noindex`, sem cache) |
| E4 | Servidor do WhatsApp entregava fotos e PDFs da biblioteca sem isolamento. | Baixa | Corrigido em `cliva-whatsapp/servidor/src/http.mjs` (CSP `sandbox`), fora deste repositório e ainda não publicado |

Conferido e sem problema: funis públicos, agendamento online (só horários, sem nomes), login da equipe (código em scrypt, trava após 5 erros), ponte assinada com hora, passe do WhatsApp de 10 minutos, isolamento por clínica no servidor do WhatsApp, chaves fora do código, `npm audit` de produção com 0 falhas.

Pendente (painel, não é código): `LEAD_TOKEN_SECRET`, `STAFF_SESSION_SECRET` e `CRON_SECRET` próprios na Vercel; rate limit no firewall da Vercel; proteção contra senhas vazadas e MFA no Supabase; MFA nas contas da Vercel, Supabase, GitHub, Stripe e OpenAI; backup do banco.
