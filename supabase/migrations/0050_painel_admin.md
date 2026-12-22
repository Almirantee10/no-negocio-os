# 0050 — Painel administrativo da plataforma

Aplicada via MCP: `painel_admin_base` e `painel_admin_rpcs`.

- Preço do plano PRO: **R$ 99,99** (definido pelo dono; configurável em Planos e preços).
- `empresas.codigo` (ID legível), `assinaturas.valor_contratado` (+ trigger ao ficar `ativa`; reajuste de preço não muda contratos existentes), `assinatura_pagamentos.taxa`.
- `admins_plataforma`: `papel` (super, comercial, financeiro, suporte), `nome`, `ativo`. Permissões em `core.admin_pode(chave)`; dados pessoais/financeiros mascarados por papel.
- Tabelas: `admin_historico` (todas as ações administrativas), `crm_empresas`, `plataforma_despesas`, `comunicados`, `modelos_mensagem`, `integracao_falhas` (RLS ligada, sem políticas: só via funções).
- Funções `admin_*` (todas checam permissão): empresas_v2, ficha, acao_acesso, desconto, editar_empresa, crm_salvar, registrar, financeiro, pagamentos, despesas, despesa_salvar/excluir, planos, plano_salvar, cupom_criar/ativo, comunicar, comunicacao, modelo_salvar/excluir, admins, admin_salvar, historico_geral, falhas_integracao, minhas_permissoes.
- Funções antigas (v1) removidas: admin_empresas, admin_empresa_detalhe, admin_resumo, admin_liberar, admin_config*.
- Edge function `admin-acao` (cobrança Asaas, cancelar recorrência, link de redefinição de senha) e `asaas-webhook` v2 (grava taxa).
- Ações de administrador ignoram o bloqueio por assinatura via `app.admin_acao`.
