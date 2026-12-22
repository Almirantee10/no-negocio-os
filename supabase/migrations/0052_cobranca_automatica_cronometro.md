# 0052 — Cobrança automática de horas/KM e cronômetro global
- Causa do problema relatado: `empresas.cobranca_hora_auto` e `cobranca_km_auto` tinham padrão `false`, então horas e KM da Hora corrida só entravam no resumo se o usuário ligasse a cobrança em cada O.S.
- Migration `cobranca_horas_km_automatica_padrao`: padrão passa a `true`, empresas existentes atualizadas e O.S. de hora corrida abertas com `cobrar_hora=false` (sem orçamento) voltam a seguir o padrão da empresa.
- App: cobrança automática por padrão; estimativa em tempo real no resumo enquanto o cronômetro corre; relógio circular; cronômetro flutuante global (`CronometroFlutuante`); um cronômetro ativo por técnico.
