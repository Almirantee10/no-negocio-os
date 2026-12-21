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
