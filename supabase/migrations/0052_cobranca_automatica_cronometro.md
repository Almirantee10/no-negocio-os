# 0052 — Cobrança automática de horas/KM e cronômetro global
- Causa do problema relatado: `empresas.cobranca_hora_auto` e `cobranca_km_auto` tinham padrão `false`, então horas e KM da Hora corrida só entravam no resumo se o usuário ligasse a cobrança em cada O.S.
- Migration `cobranca_horas_km_automatica_padrao`: padrão passa a `true`, empresas existentes atualizadas e O.S. de hora corrida abertas com `cobrar_hora=false` (sem orçamento) voltam a seguir o padrão da empresa.
- App: cobrança automática por padrão; estimativa em tempo real no resumo enquanto o cronômetro corre; relógio circular; cronômetro flutuante global (`CronometroFlutuante`); um cronômetro ativo por técnico.

## 0053 — Vários técnicos por O.S. (migration `os_tempos_tecnico`)
- Tabela `os_tempos_tecnico`: cronômetro próprio de cada técnico adicional (o responsável continua no cronômetro da O.S.). RLS só leitura; escrita pelas funções `os_tec_iniciar/pausar/retomar/encerrar` (exigem acesso de edição à O.S.).
- Regra: um técnico não mantém dois cronômetros ativos (não pausados) em O.S. diferentes (`core.tecnico_tem_cronometro_ativo` + gatilho `t_os_um_cronometro` no cronômetro principal).
- Cobrança: uma linha "Mão de obra (horas trabalhadas) · Nome" por técnico, com o valor da hora gravado ao encerrar.
- Valores unitários (hora/km): campo salva sozinho ao digitar e ao sair; atualização otimista do cache.

## 0054 — Apontar KM / mão de obra (janelas), valor por registro, histórico
- `os_itens.qtd` agora numeric(12,4) (1h20 = 1,3333 h); view `os_totais` recriada somando `round(qtd*valor_unit,2)` por linha.
- `os_deslocamentos.valor_km/obs`, `os_apontamentos.tipo('automatico'|'manual')/valor_hora/obs`.
- `os_valores_historico` + triggers (deslocamento, apontamento, O.S.): registram alteração de valor unitário.
- RPCs: `os_apontar_horas` (horas totais, sem cronômetro), `os_apontamento_editar`, `os_apontamento_excluir`; `os_novo_apontamento` guarda o valor da hora vigente.
- PDF (edge function v12): soma linhas de mão de obra/deslocamento com valores diferentes.

## 0055 — Início rápido (Play) e foto do painel
- `os_deslocamentos.foto_ini_path/foto_ini_em/foto_fim_path/foto_fim_em` (foto do painel ligada ao deslocamento); `empresas.km_foto_obrigatoria` (Atendimento > "Exigir foto do painel").
- Play de mão de obra inicia direto e abre a janela do relógio (Pausar/Retomar/Encerrar/Minimizar).
- Nova tela Equipamentos (`/equipamentos`).

## 0056 — Cronômetro único só vale para O.S. de hora corrida (uma O.S. antiga de valor fechado com timer aberto bloqueava o início).

## 0057 — Valor final negociado e modalidades separadas
- `ordens_servico.acrescimo`, `ordens_servico.valor_negociado`; `os_totais.total` = subtotal − desconto + acréscimo (finalizar_os, financeiro, dashboard e PDF passam a usar o valor final). Diferença para o valor negociado vira desconto/acréscimo automático; itens/horas/km não são alterados.
- `os_ajustes_financeiros` (histórico: usuário, data, valor anterior/novo) via trigger `t_hist_negociado`. `os_imutavel` protege os novos campos em O.S. concluída.
- PDF (edge function v13): linha de acréscimo e total com acréscimo.
- App: Hora e KM sem aba Serviços; Valor fechado sem KM/Mão de obra; troca de modalidade com aviso; relógio flutuante global (bolha circular, arrastável, expansão com Pausar/Encerrar/Abrir O.S.).
