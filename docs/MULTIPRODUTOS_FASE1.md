# NO NEGÓCIO — Arquitetura multiprodutos (Fase 1: auditoria e arquitetura)

Status: **proposta para aprovação**. Nada foi alterado em produção (somente consultas de leitura).

## 1. Auditoria do que existe hoje

**Banco (Supabase `no-negocio-os`)**
- `public`: 90 tabelas, todas com RLS (136 políticas). 75 tabelas têm `empresa_id`. `crm`: 19 tabelas, todas com RLS, acessadas só por Edge Functions.
- Schema `core`: 83 funções (quase todas `SECURITY DEFINER`): `empresa_ids()`, `tem_permissao()`, `eh_admin()`, `exigir_assinatura()`, `assinatura_estado()`, `auditar()` etc. É a infraestrutura compartilhada pronta.
- **Não existe noção de produto.** A única coluna "produto" (`os_itens`, `orcamento_itens`) é item de catálogo, não produto da plataforma.
- `ordens_servico`: 80 colunas, já acumula regras de 3 segmentos (`agro | urbano | interna`, coluna `tipo_negocio`). Reforça a decisão de **não** reutilizá-la para o Automotivo.
- `planos` (7 linhas; PRO, MASTER e VIP atuais + 4 legados) e `assinaturas` ligam só a `empresa_id` e `plano_id`; `contratacoes` guarda `plano_codigo`. Hoje 2 empresas de teste + a empresa real (Almirante, plano PRO cortesia).
- CRM (`crm.*`): já tem `produtos`, `planos`, `assinaturas`, `pagamentos`, `oportunidades`, `eventos`, `funis`, `etapas`, `integracao_log`. **Reaproveitar, não criar outro.**

**Edge Functions (16):** `contratar`, `asaas-webhook`, `assinatura`, `cancelamento`, `crm`, `crm-api`, `crm-central`, `admin-acao`, `portal`, `pdf`, `etiqueta`, `convidar-tecnico`, `equipe-usuario`, `email-verificacao`, `email-entrada` (inerte), `limpar-fotos`. Todas assumem um único produto.

**App (Expo/RN Web, um build):** rotas em `app/` (`(tabs)`, `os`, `orcamentos`, `clientes`, `equipamentos`, `financeiro`, `garantias`, `manutencao`, `relatorios`, `admin/*` com ~30 telas). Segmentação atual por `src/lib/tiposNegocio.ts`, `recursos.ts`, `painelSegmento.ts`.

**Site (`landing/`, Next.js):** uma página de vendas do O.S. + CRM em `crm.nonegocioos.com.br`.

## 2. O que compartilhar e o que separar

| Compartilhar (já existe) | Separar por produto (novo) |
|---|---|
| Autenticação, perfis, `membros`, papéis/permissões (`core.tem_permissao`) | Clientes, veículos, O.S., orçamentos, checklists, peças, estoque, compras, agenda, financeiro, garantias, comissões do Automotivo |
| Asaas (`contratar`, `asaas-webhook`), assinaturas, notificações, e-mail (Resend), Storage, auditoria | Dashboard, menu, relatórios, PDFs, planos e limites do Automotivo |
| Painel admin, CRM, componentes visuais (`ui.tsx`, gráficos, seletores) | Página de vendas e cadastro do Automotivo |

## 3. Proposta de arquitetura

1. **Catálogo de produtos:** tabela `produtos_plataforma(codigo, nome, status[ativo|em_desenvolvimento], venda_aberta bool, teste_dias, recursos jsonb)`. Linhas: `os` (ativo, venda aberta), `automotivo` (em_desenvolvimento, venda fechada), `transportadora`, `aluguel` (em_desenvolvimento).
2. **Direito de uso:** tabela `empresa_produtos(empresa_id, produto, assinatura_id, liberado_em)` com `UNIQUE(empresa_id, produto)`. Backfill: toda empresa existente recebe `os`. Acesso = linha aqui **e** assinatura válida (`core.exigir_assinatura` estendida por produto).
3. **Planos e assinaturas por produto:** coluna `produto` (default `'os'`) em `planos` e `assinaturas`; `contratacoes` ganha `produto`. Os defaults garantem que nada do O.S. muda. Planos do Automotivo (PRO/MASTER/VIP) entram sem preço público até você definir.
4. **Isolamento por produto no banco:** função `core.tem_produto(empresa_id, 'automotivo')` usada em toda política RLS das tabelas `auto_*`. Mesmo um usuário logado, com a URL digitada à mão, não lê nem grava nada de produto que não contratou.
5. **Tabelas do Automotivo:** prefixo `auto_` (`auto_clientes`, `auto_veiculos`, `auto_os`, `auto_os_recebimento`, `auto_orcamentos`…). Prefixo em `public` em vez de schema novo para não depender de expor schema na API; mantém o mesmo padrão de RLS já testado. Não mexe em `ordens_servico`.
6. **Login e direcionamento:** login único; após autenticar, `empresa_produtos` decide o destino (`/` do O.S. ou `/auto`). Se houver mais de um produto, tela de escolha só com os autorizados. Layout de cada produto valida o acesso, mas a autoridade é o RLS.
7. **App:** mesmo build e domínio (`app.nonegocioos.com.br`), grupo de rotas próprio `app/auto/*` com menu e dashboard próprios. Componentes reaproveitados (campos, abas, PDF, gráficos). Sem subdomínio novo: menos infraestrutura e cookies/sessão únicos.
8. **Admin e CRM:** filtro global por produto nas telas `admin/*` existentes; `crm.produtos` recebe o Automotivo; eventos do CRM passam a levar o produto. Sem segundo painel.
9. **Site:** página institucional em `/`, O.S. mantém os endereços atuais (redirecionar nada), Automotivo em página própria com botões de cadastro desativados até aprovação (`venda_aberta=false`).
10. **Trava de lançamento:** `venda_aberta=false` + cadastro do Automotivo só por convite/flag interna. Nenhum cliente real vê o produto até você aprovar.

## 4. Estratégia de migração e reversão

- Somente migrações **aditivas** (colunas com default, tabelas novas). Nenhum `DROP`/`ALTER` destrutivo; O.S. continua lendo as mesmas tabelas.
- Antes da primeira migração estrutural: snapshot das contagens (empresas, assinaturas, O.S., pagamentos) e comparação depois; testes de regressão do O.S. (387 testes + e2e quando houver máquina).
- Reversão: cada migração acompanha um script de desfazer (remover colunas/tabelas novas); como é aditivo, o app antigo segue funcionando mesmo sem desfazer.
- Backup: o plano gratuito do Supabase não tem backup diário nem branches. **Risco conhecido** (ver decisão 3).

## 5. Riscos encontrados

- Tudo depende de `empresa_id`; empresa única por produto evita misturar dados, mas um mesmo e-mail com 2 empresas exige escolher a empresa ativa (hoje o app assume uma).
- `assinatura_estado`/`exigir_assinatura` e o `asaas-webhook` assumem um produto por empresa: precisam aprender o produto antes de vender o Automotivo (Fase 2).
- Sem ambiente de staging, qualquer teste roda no mesmo projeto. Mitigação: empresa de teste própria + flag fechada.

## 6. Decisões que preciso da sua aprovação

1. **Modelo de conta:** uma *empresa por produto* (recomendado: dados 100% separados; o mesmo e-mail pode ter duas empresas) ou uma empresa com vários produtos?
2. **Tabelas:** prefixo `auto_` em `public` (recomendado) ou schema `auto` separado?
3. **Ambiente de testes:** (a) novo projeto Supabase de staging, (b) upgrade para Supabase Pro (branches + backup diário, já previsto antes do lançamento), (c) seguir no mesmo projeto com flag fechada e empresa de teste.
4. **Rota:** `app.nonegocioos.com.br/auto` no mesmo app (recomendado) ou subdomínio próprio?
5. **Escala:** o Automotivo completo são as Fases 3 a 8, vários ciclos de trabalho. Confirmo começar pela Fase 2 (infraestrutura aditiva) e entregar relatório a cada fase.

## 7. Próximo passo após aprovação (Fase 2)

Migração aditiva `produtos_plataforma` + `empresa_produtos` + coluna `produto` em planos/assinaturas/contratacoes (backfill `os`), `core.tem_produto`, ajuste de `assinatura_estado`, `contratar` e `asaas-webhook` para o produto, filtro por produto no admin/CRM, roteamento pós-login, testes de isolamento e regressão do O.S.

## 8. Decisões aprovadas e Fase 2 — andamento

Aprovadas as 5 recomendações (empresa por produto; tabelas `auto_`; rota `/auto`; Supabase Pro; começar pela Fase 2).
Ajuste: como `assinaturas` já é `UNIQUE(empresa_id)` e cada produto terá sua própria empresa, **não é necessária** a tabela `empresa_produtos`; o produto fica em `empresas.produto`.

**Feito (migração 0117, aditiva, aplicada):** `produtos_plataforma` (O.S. ativo; Automotivo/Transportadora/Aluguel em desenvolvimento, venda e cadastro fechados), colunas `produto` (default `os`) em `empresas`, `planos`, `contratacoes`, `core.tem_produto()` e `core.meus_produtos()`.
Verificação: antes/depois idênticos (3 empresas, 3 assinaturas, 41 O.S., 12 pagamentos); as 3 empresas e os 7 planos ficaram como `os`.

**Próximos passos da Fase 2:** roteamento pós-login por produto; `contratar`/`asaas-webhook`/`assinatura` cientes do produto; filtro por produto no admin e no CRM; testes de isolamento.

### Fase 2 — relatório de encerramento

**Migrações (todas aditivas, aplicadas):** 0117 base multiprodutos · 0118 produto no provisionamento e cadastro (`criar_empresa` bloqueia produto sem cadastro aberto, LOS81) · 0119 `admin_empresas_v2` devolve `produto` · 0120 CRM multiprodutos (`crm.jornada` com produto, 3 produtos inativos em `crm.produtos`).
**App:** direcionamento pós-login por produto, tela `/auto` de bloqueio, filtro Produto na lista de empresas do admin. 391 testes passando.
**Verificado (transações desfeitas):** Automotivo/Transportadora barrados no cadastro; cadastro O.S. intacto; eventos do CRM gravados com o produto certo; chamadas antigas do CRM continuam funcionando; Almirante com acesso total e as 40 O.S. dela preservadas (41 no total da plataforma).
**Não mexido de propósito:** função `contratar` (planos PRO/MASTER são do O.S.; ajustar na Fase 7 junto com os planos do Automotivo), e-mail de ativação (texto do O.S.), `asaas-webhook` (não precisou: a empresa nasce com o produto da contratação via banco).
**Pendências:** upgrade do Supabase para Pro (backup/branches); teste de login no navegador por você; isolamento RLS de tabelas `auto_*` só pode ser testado quando elas existirem (Fase 3); filtro por produto na interface do CRM e dashboard admin por produto ficam para quando houver dados do Automotivo.
