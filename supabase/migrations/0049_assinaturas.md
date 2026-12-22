# 0049 — Assinaturas, teste grátis e controle de liberações

Migrations aplicadas via MCP: `assinaturas_controle_acesso`, `assinaturas_admin_notificacoes`, `assinaturas_bloqueio_servidor`.

- **Plano único** `pro` (NO NEGÓCIO O.S. PRO, R$ 99,99, 4 usuários). Demais planos ficam inativos. Valor, dias de teste (7) e tolerância (3) são configuráveis no painel admin (`configuracao_plataforma`, `planos`).
- **Estado** calculado só no servidor (`core.assinatura_estado`, relógio do banco): em_teste, teste_expirado, aguardando_pagamento, ativa, vencida (com tolerância), cancelada (acesso até o fim do período pago), suspensa, liberada_manual, cortesia.
- **Bloqueio**: gatilho `t_exigir_assinatura` em toda tabela com `empresa_id` (exceto assinaturas, pagamentos da assinatura, auditoria, notificações, suporte, contadores) e em `empresas`; erro `LOS80`. Políticas de storage `midias` exigem assinatura ativa para enviar/alterar/apagar. Rotinas do servidor (service role) não passam pelo gatilho; `equipe-usuario` e `portal_decidir_orcamento` checam o estado por conta própria.
- **Teste único**: `trials_usados` (e-mail e CPF/CNPJ, sem FK: sobrevive à exclusão da conta). Quem repete e-mail ou documento nasce em `teste_expirado`.
- **Painel admin**: RPCs `admin_*` (somente quem está em `admins_plataforma`). Liberações exigem motivo; ficam em `assinatura_liberacoes` com o administrador.
- **Notificações**: no app (`notificacoes`) e fila de e-mail (`fila_notificacoes`, ainda sem envio: falta SMTP). WhatsApp: só a estrutura (canal na fila). Rotina `core.rotina_assinaturas` roda a cada 30 min via pg_cron.
- **Asaas**: funções `assinatura` (criar/alterar forma/cancelar) e `asaas-webhook` (token no cabeçalho `asaas-access-token`, evento único em `webhook_eventos`). Secrets: `ASAAS_API_KEY`, `ASAAS_WEBHOOK_TOKEN`, `ASAAS_AMBIENTE` (sandbox por padrão). **Não testadas contra o Asaas** (sem chave de sandbox).
- Limpeza dos testes E2E: além do recipe antigo, apagar `trials_usados` com e-mail `%@example.com` e `admins_plataforma` do usuário de teste.
