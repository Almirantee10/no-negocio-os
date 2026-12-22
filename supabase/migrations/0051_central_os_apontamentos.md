# 0051 — Central da O.S., KM inicial pendente e vários apontamentos de horas
Aplicadas via MCP (`km_inicial_pendente`, `multiplos_apontamentos_horas`, `tempo_guard_horas_anteriores`):
- `os_deslocamentos.km_coerente` aceita km_ini sem km_fim (km_total = 0) = deslocamento pendente.
- `ordens_servico.horas_anteriores_seg` + tabela `os_apontamentos` (somente leitura pelo cliente, RLS) + RPC `os_novo_apontamento` (arquiva o apontamento encerrado, soma as horas e reinicia o cronômetro).
- `core.os_tempo_guard` protege também `horas_anteriores_seg`.
- Edge function `pdf` v11: soma apontamentos anteriores, ignora KM pendente, fotos "durante".
