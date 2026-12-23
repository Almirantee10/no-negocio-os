# 0056 — Planos PRO e MASTER (aplicada via MCP)
Migrações: `planos_pro_master_limites`, `equipe_admins_sem_restricao_de_perfil`.
- `planos.max_fotos_os`; PRO R$ 99,90 (4 usuários, 10 fotos/O.S.), MASTER R$ 189,90 (11 usuários, 20 fotos/O.S.).
- Assinaturas já contratadas ganharam `valor_contratado = 99.99` (preço preservado; não migram sozinhas).
- Limite = total de usuários ativos (qualquer perfil, proprietário incluso): trigger `core.membros_regras`, RPC `equipe_vagas`.
- Fotos por O.S.: triggers em `os_midias` e `os_deslocamentos` (erro `LOS81`), RPC `os_fotos_uso`.
- `equipe_salvar` e função `equipe-usuario`: qualquer usuário com `equipe.gerenciar` define perfis (administrador, técnico, ambos).
- `planos_publicos()` alimenta site, cadastro, contratação e comparativo.
