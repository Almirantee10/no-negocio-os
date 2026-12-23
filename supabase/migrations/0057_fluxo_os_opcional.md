# 0057 — Fluxo da O.S. simplificado (migration `fluxo_os_orcamento_opcional_assinatura_remota`)

- Orçamento opcional: `os_gerar_orcamento` aceita O.S. interna e valor fechado (não hora corrida) e não muda mais o status da O.S.
- `orc_reflete_os` só age na aprovação (copia itens e coloca em execução se ainda não iniciada); `orc_exige_forma` não exige nada.
- `orcamento_aprovar`: nome, assinatura e observação opcionais (aprovação meramente informativa).
- `os_vincular_orcamento(p_os, p_orc)`: vincula orçamento existente do mesmo cliente a uma O.S.
- Assinatura remota da O.S. final: escopo `os_assinar` em `portal_tokens`; RPCs `portal_os_final`, `portal_os_assinar_alvo`, `portal_os_assinar` (somente service_role) usadas pela edge function `portal` (ações `os_ver` / `os_assinar`) e pela página pública `/s/[token]`.
