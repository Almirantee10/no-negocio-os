# NO NEGÓCIO O.S. — Arquitetura (Fase 1)

Status: proposta aprovada pelo usuário ("pode seguir"). Pendente: decisão sobre o projeto Supabase (ver §10).

## 1. Decisões técnicas
| Tema | Decisão |
|---|---|
| App | Expo (React Native) + TypeScript + Expo Router. Mesmo código roda em Android, iOS e web (react-native-web). |
| Backend | Supabase: Postgres, Auth, Storage, Edge Functions (Deno). |
| Portal do cliente | Rotas web públicas do mesmo app (`/p/<token>`), acesso só via Edge Function com token. |
| IA | Edge Functions chamam API de transcrição + LLM. Chaves só nos secrets do Supabase. |
| PDF | Edge Function gera HTML→PDF; arquivo vai ao Storage privado. |
| Estado/dados | TanStack Query + cliente supabase-js. Validação com Zod. |
| Testes | Vitest (unidade), testes SQL de RLS (pgTAP/SQL), Playwright (web e2e). |

**Link de acesso web:** o app é distribuído também como site (export web do Expo). O prestador entra pelo navegador e o cliente final acessa o portal por link seguro (`/p/<token>`). Hospedagem e domínio serão definidos na Fase 3, com confirmação do usuário antes de qualquer deploy.

## 2. Multiempresa e base compartilhada (preparada para outros produtos)
Schema `core` (compartilhado): `empresas`, `perfis` (1:1 auth.users), `membros` (usuário↔empresa+papel), `permissoes_papel`, `planos`, `assinaturas`, `uso_ia`, `auditoria`, `notificacoes`, `arquivos`.
Schema `os` (este produto): clientes, endereços, equipamentos, O.S., orçamentos, catálogo, estoque, financeiro, garantias, agenda, manutenção.
Regra: toda tabela de negócio tem `empresa_id NOT NULL`. Futuros produtos criam schema próprio e reutilizam `core`.

## 3. Segurança
- RLS ativa em todas as tabelas. Função `core.empresa_ids()` (SECURITY DEFINER, `search_path` fixo) retorna empresas do `auth.uid()`; função `core.tem_permissao(empresa_id, 'chave')`.
- Política padrão: `USING (empresa_id IN (select core.empresa_ids()))` + checagem de permissão por operação.
- Admin da plataforma: tabela `core.admins_plataforma`; nunca por claim editável pelo cliente.
- Portal do cliente: tabela `portal_tokens` (token aleatório 256 bits, guardado como hash, validade, escopo: orçamento/O.S., revogável). Acesso só por Edge Function com service role; nunca RLS aberta.
- Storage: buckets privados, caminho `empresa_id/...`, URLs assinadas curtas.
- Senhas: Supabase Auth (hash). Nenhuma chave privada no cliente.
- Auditoria: triggers gravam `auditoria` (quem, quando, tabela, antes/depois) e `os_historico_status`.

## 4. Papéis e permissões
Papéis: `proprietario`, `gestor`, `tecnico` (+ `admin_plataforma` fora da empresa; cliente final só via token).
Permissões por chave (editáveis por empresa, padrão por papel): `os.ver_todas`, `os.criar`, `os.editar`, `os.concluir`, `orcamento.aprovar`, `cliente.gerenciar`, `financeiro.ver`, `financeiro.editar`, `equipe.gerenciar`, `config.editar`, `relatorios.ver`.
Técnico por padrão: vê só O.S. atribuídas, sem valores financeiros (configurável).

## 5. Modelo de dados (Fase 1)
- `core.empresas`(id, nome, responsavel, doc_tipo[cpf|cnpj|nenhum], doc, telefone, whatsapp, email, endereço…, segmento, qtd_funcionarios, logo_path, chave_pix, garantia_padrao, horario_funcionamento jsonb, dados_comerciais jsonb)
- `core.membros`(empresa_id, user_id, papel, ativo, permissoes_extra jsonb) UNIQUE(empresa_id,user_id)
- `os.clientes`(empresa_id, nome, doc, telefone, whatsapp, email, contato, obs) — UNIQUE parcial (empresa_id, doc) e (empresa_id, whatsapp) para evitar duplicidade
- `os.enderecos`(cliente_id, rótulo, logradouro…, lat, lng)
- `os.equipamentos`(cliente_id, categoria, nome, marca, modelo, serie, ano, instalado_em, local, medidor, obs, qr_token)
- `os.tipos_atendimento`, `os.categorias_servico`, `os.campos_personalizados`(definição por empresa) + valores em `jsonb` nas O.S./equipamentos
- `os.ordens_servico`(empresa_id, numero [sequencial por empresa via `os.contadores`], cliente_id, endereco_id, equipamento_id, tecnico_id, auxiliar_id, tipo_id, categoria_id, status, prioridade, descricao, defeito, diagnostico, servico, previsto_em, iniciado_em, finalizado_em, relatorio, recomendacoes, assinatura_cliente_path, assinatura_tecnico_path, garantia_dias, campos jsonb, orcamento_id) UNIQUE(empresa_id,numero)
- `os.os_itens`(os_id, tipo[servico|peca|material|desloc|despesa], produto_id?, descricao, qtd, valor_unit, custo_unit)  → totais calculados por função/view (`os.os_totais`), sem duplicar valores
- `os.os_historico`(os_id, de_status, para_status, user_id, em, nota)
- `os.os_midias`(os_id, tipo[foto|audio|video], fase[antes|depois|outro], arquivo_id, visivel_cliente)
- `os.orcamentos`(empresa_id, numero, cliente_id, equipamento_id, status, validade, prazo, condicoes_pgto, garantia, obs, versao, aprovado_em, aprovado_versao, os_id) + `os.orcamento_itens`
- `os.agendamentos`(empresa_id, os_id, tecnico_id, inicio, fim, endereço) com constraint de exclusão (`tstzrange` + `tecnico_id`) para conflito de horário
- `os.produtos`(catálogo de produtos/serviços; estoque na Fase 2)
- `os.contas_receber`(empresa_id, os_id UNIQUE-quando-gerada-por-os, cliente_id, valor_total, vencimento) + `os.parcelas` + `os.pagamentos`(parcela_id, valor, forma, pago_em, comprovante). Faturamento = O.S. concluída; recebimento = pagamento. Nunca misturados.
- `os.contas_pagar`(empresa_id, fornecedor, categoria, descricao, valor, vencimento, status)
- `core.planos`, `core.assinaturas`, `core.uso_ia`, `core.notificacoes`, `core.arquivos`, `core.auditoria` (estruturas já criadas; telas de admin na Fase 3).
Fase 2/3 acrescentam: estoque/movimentações, garantias, manutenção preventiva, fornecedores, portal completo.

## 6. Regras anti-duplicidade
- Número de O.S./orçamento: função `os.proximo_numero(empresa, tipo)` com lock de linha.
- Conta a receber da O.S.: `UNIQUE(os_id)`; finalizar/editar faz UPSERT, nunca INSERT cego.
- Cadastros: índices únicos parciais; criação por IA e offline usa `client_uuid` (idempotência).
- Baixa de estoque (Fase 2): chave `(os_item_id)` única na movimentação.

## 7. Máquina de status da O.S.
aberta → agendada → em_deslocamento → em_atendimento → aguardando_orcamento/aprovacao/pecas → em_execucao → aguardando_pagamento → concluida; cancelada a partir de qualquer estado não final. Transições validadas por trigger; cada mudança grava `os_historico`. Campos obrigatórios para concluir configuráveis por empresa.

## 8. IA (Fase 1: O.S. por áudio)
Fluxo: app grava áudio → Storage → Edge Function `ia-os-audio`: transcreve → LLM com saída estruturada (JSON schema) + resolve cliente/técnico por busca nos dados da empresa → retorna **rascunho** → usuário confirma/edita → salva. A IA nunca grava direto. Campos ambíguos voltam como perguntas. Cada chamada grava `uso_ia` e respeita limite do plano. Relatório técnico por áudio: instrução rígida de não inventar peças/valores/diagnósticos.

## 9. Fluxos de navegação (mobile-first)
Abas: Início · O.S. · **+ Nova O.S.** (botão central) · Agenda · Mais (Orçamentos, Clientes, Produtos, Financeiro, Equipe, Relatórios, Assistente IA, Configurações).
Fluxo prioritário do autônomo: Nova O.S./Orçamento → escolher ou cadastrar cliente inline → itens do catálogo → enviar link/WhatsApp → aprovado converte em O.S. → executar (iniciar/fotos/relatório) → finalizar (assinatura, PDF, garantia) → gera conta a receber → registrar recebimento.
Onboarding: nome, responsável, CPF/CNPJ opcional, segmento (sugere categorias/campos/modelos), Pix, logo.

## 10. Pendências e limites honestos
- Projeto Supabase: existe `gestao-jaragua` (outro projeto, ativo) na conta. Não será usado sem autorização. Opção: criar projeto novo (pode ter custo).
- IA, WhatsApp API oficial, Pix com confirmação, pagamentos de assinatura: exigem credenciais/provedores. Fase 1 usa link `wa.me` para WhatsApp e QR Pix estático; integrações só são marcadas como concluídas após configuradas e testadas.
- Builds iOS/Android e lojas: fora deste ambiente (Fase 3); Fase 1 é validada na web.
- Offline completo: Fase 2 (modelo já usa UUID gerado no cliente e `updated_at` para sincronizar).
