# 0064 — Assinatura remota da retirada
- `portal_tokens.escopo` aceita `retirada_assinar`; `criar_token_portal` gera/revoga esse token (permissão os.criar).
- `os_retirada`: `assinatura_remota_path/nome/em`. RPCs `portal_retirada_ver/alvo/assinar` (só service_role, via função `portal` com ações `ret_ver` e `ret_assinar`); só vale com a O.S. pronta para retirada e sem retirada registrada.
- Função `pdf` (v15): termo de retirada sai em branco para assinatura manual enquanto a retirada não foi registrada.
- App: rota pública `/r/<token>`.
