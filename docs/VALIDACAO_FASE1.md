# Validação da Fase 1 — NO NEGÓCIO O.S.

Branch `fase1-mvp`. Projeto Supabase `no-negocio-os` (ref `znbaxawfobfeufioknau`, sa-east-1).

## Resultado dos testes (última execução)
| Suíte | Resultado |
|---|---|
| Vitest (unitário: validações, dinheiro, status, catálogo/CSV, agenda, Pix, resolvedor de IA, tema) | 65/65 |
| SQL (`supabase/tests`): clientes, os, orcamentos, agenda, financeiro, catalogo, itens, storage, dashboard, ia | todos `TESTES_OK` |
| E2E real (Playwright contra Supabase real): onboarding, clientes, produtos, orcamentos, os, agenda, financeiro, dashboard, pdf | todos ok (re-executados no fim) |
| `tsc --noEmit` | limpo |
| Advisor de segurança | só achados intencionais (ver abaixo) |

Após a validação, os dados de teste (empresa/usuários "E2E", schema `tests`) foram removidos do banco. Arquivos de teste enviados ao Storage (fotos/PDFs) ficam órfãos: o Supabase não permite apagar por SQL; podem ser removidos pelo painel (bucket `midias`).

## Checklist da seção 29
- Sem telas de demonstração; botões funcionais: sim, nas telas da Fase 1 (cadastro/onboarding, clientes, equipamentos, produtos, orçamentos + portal por link, O.S., agenda, financeiro, dashboard, PDF).
- Formulários gravam no banco; validações; estados de carregando/erro/sucesso: sim.
- Sem dados fictícios em produção: sim (o banco foi limpo).
- KPIs reais: faturamento (O.S. concluídas) separado de recebimento (pagamentos); ticket médio = faturado/concluídas; testado em SQL.
- Evitar duplicidade: índices únicos (documento/WhatsApp por empresa, código de produto), numeração atômica, `finalizar_os` e `converter_orcamento` idempotentes.
- Segurança: RLS em 26/26 tabelas, sem leitura anônima; chaves privadas só em Edge Functions; portal por token com hash, expiração e revogação; testes de isolamento entre empresas e de perfil técnico; recibo diz "não é nota fiscal".
- Integrações: não marcadas como feitas sem teste (ver pendências).

## Achados do advisor (intencionais / ação do usuário)
- `rls_enabled_no_policy` em `admins_plataforma`, `contadores`, `portal_tokens`: acesso só por funções internas, de propósito.
- RPCs `SECURITY DEFINER` executáveis por usuários logados (`criar_empresa`, `criar_token_portal`, `dashboard`, `fin_resumo`, `finalizar_os`, `reservar_uso_ia`): cada uma valida empresa/permissão internamente (coberto por testes).
- Corrigido: `search_path` mutável em 4 funções `core` (migração 0012).
- **Ação sua:** ativar "Leaked password protection" em Authentication do painel Supabase (não é configurável por migração).

## Pendências honestas
1. **Task 17 — O.S. por áudio com IA: ADIADA por decisão do usuário (sem IA por enquanto; recomendação: OpenAI para transcrição e extração, uma chave).** Pronto e testado: limite mensal por plano (`reservar_uso_ia`), resolvedor de rascunho (cliente/técnico/data amanhã 08:00 no fuso; pergunta quando ambíguo) e função com resposta 503 sem chave. Falta a chave do provedor (transcrição de áudio + extração) e então: chamada ao provedor, `GravadorAudio`, tela de confirmação do rascunho, teste real. A IA nunca grava a O.S. sem confirmação.
2. PDF: o logo da empresa e a imagem da assinatura (SVG) ainda não são embutidos no PDF (o PDF indica "assinatura registrada no aplicativo"). Recibo sem sequência numérica própria (usa prefixo do id).
3. Limite de requisições do portal é em memória por instância (suficiente para MVP; Redis/tabela em produção).
4. Técnico consegue ler valores dos itens da O.S. mesmo sem `financeiro.ver` (adiado; esconder na UI/limitar via view).
5. Envio por WhatsApp abre `wa.me` com o link assinado de 10 min; não há envio automático (API oficial é Fase 3).
6. Link de acesso web: o app roda na web (`expo export`); hospedagem (ex.: Vercel) só com sua confirmação, Fase 3.
7. Offline, equipe/convites, estoque, garantias, assinatura eletrônica avançada, portal do cliente completo: Fases 2/3.
8. Chave Pix: QR estático sem confirmação automática (o app avisa).
9. **Recuperação de senha + cadastro/checkout do Asaas (anotado a pedido do usuário, a fazer juntos):** (a) no painel do Supabase, em Authentication > URL Configuration, deixar Site URL `https://app.nonegocioos.com.br` e incluir `https://app.nonegocioos.com.br/**` em Redirect URLs; configurar SMTP próprio; (b) testar ponta a ponta o fluxo "Esqueceu sua senha?" (e-mail chega, link abre, nova senha salva, login com a nova senha); (c) testar no Asaas **sandbox** o cadastro/checkout da assinatura (chaves já cadastradas pelo usuário no Supabase), webhook e liberação do plano. Nada disso foi testado ainda.

## Atualizações posteriores (interface, horas/km, financeiro, Kanban)

Verificado (testes unitários 98/98 + e2e em navegador contra o Supabase real):
- Barra inferior Mais, Início, +, O.S., Agenda; "Mais" abre menu lateral; menu "+" em semicírculo; seletores com busca.
- Controle de horas por O.S. (automático, manual por horário, manual por total, sem controle), pausas com motivo, edição com justificativa e histórico, km com vários deslocamentos, cobrança automática por hora/km, PDF v5.
- Financeiro: painel (competência x caixa), indicadores por situação das O.S. com detalhamento, gráficos, metas do mês. Contas a pagar/despesas são opcionais (Meu negócio · Atendimento).
- Kanban de O.S.: 9 colunas, arrastar (web) e menu "Mover para…" (toque longo/⋯), regras de início/pausa/retomada reaproveitadas, bloqueio de "Finalizadas" por arraste, filtros, visões Kanban/Lista/Calendário com preferência por usuário, atualização em tempo real.

Não implementado / limites conhecidos:
- Sem teste em aparelho real (iOS/Android); sem fila offline real; áudio com IA e login Google/Apple pendentes.
- Financeiro: status financeiro por O.S. na tela da O.S., recebimento com desconto/juros/comprovante, parcelamento/alteração de vencimento, contas bancárias e fluxo por conta, rentabilidade detalhada, despesas recorrentes/parceladas, limite de desconto por usuário, IA financeira e relatórios PDF/Excel.
- Kanban: no celular a movimentação é por toque longo/⋯ (sem arrastar com o dedo); o nome do técnico aparece como "você"/"equipe".

## Atualização: recebimento completo, administrador-técnico e equipe

**Recebimento (migração 0024)** — desconto adicional, juros/multa, conta bancária, data, observações e comprovante; alterar vencimento (motivo obrigatório, auditado); parcelar saldo (2–24x, parcela original preservada); estorno com motivo (lançamento compensatório, histórico mantido); contas bancárias (saldo registrado no app = saldo inicial + recebimentos lançados, **não** é o saldo real do banco); situação financeira (Pendente/A receber/Parcial/Recebido/Vencido/Sem cobrança/Estornado) separada do status operacional, na O.S., na lista e no Kanban. Teste: `tests/e2e/recebimento.mjs` (20 checagens).

**Administrador também é técnico (migração 0025)** — o proprietário é profissional (`membros`), aparece no seletor "Técnico responsável" (marcado "você"), botão "Atribuir a mim", responsável automático quando trabalha sozinho; alternância "Meu trabalho" / "Gestão do negócio" (preferência salva, sem trocar de conta) que filtra O.S., agenda, painel e menu; painel "Meu trabalho" (hoje, próximos, abertas, em atendimento, pendências, finalizadas, horas, km, orçamentos, notificações). **Plano PRO = 1 administrador + 3 técnicos adicionais**: o limite é aplicado no servidor (trigger `core.membros_regras`), o administrador não consome vaga, o proprietário não pode ser desativado. Notificação automática ao técnico quando recebe uma O.S. Produtividade por profissional (administrador incluído, mesmos critérios). Minha equipe: vagas, convite por e-mail (Edge Function `convidar-tecnico`, chave privada só no servidor; o técnico cria a própria senha), editar, desativar/reativar sem perder histórico, permissões extras por técnico. Testes: `equipe.mjs` (administrador sozinho) e `equipe-time.mjs` (com técnico: isolamento de dados, notificação, sem acesso a financeiro/equipe) + teste do limite no servidor (4º técnico bloqueado) em transação revertida.

**Limites conhecidos:** o envio real do e-mail de convite não foi testado (evita disparar e-mail de verdade; depende do SMTP e das URLs de redirecionamento no painel do Supabase); permissões "alterar preços", "conceder desconto", "cancelar atendimento" e "editar horas" por técnico ainda não existem como chaves separadas; "Meu negócio" completo (logo, cores, documentos personalizados, dados bancários múltiplos, PDF via WhatsApp) e relatórios PDF/Excel financeiros seguem pendentes.
