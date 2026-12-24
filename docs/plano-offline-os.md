# Plano: modo off-line das O.S. (NO NEGÓCIO O.S.)

Status: PLANO. Nada disto foi implementado. O sistema hoje exige internet (todas as leituras e gravações vão ao Supabase; só existe um rascunho local de campos/itens em `src/lib/rascunho.ts`).

## Objetivo (escopo da 1ª entrega)
Técnico/dono consegue, sem internet: abrir o app já instalado, ver as O.S. recentes/da agenda, criar O.S., editar campos e itens, marcar iniciar/pausar/encerrar, tirar fotos e anexar. Ao voltar a conexão, tudo sincroniza sozinho, sem duplicar nem perder registros.
Fora do 1º escopo: finalizar O.S./gerar cobrança, registrar pagamento, PDF, portal do cliente, financeiro, cadastros administrativos, assinatura/plano (continuam exigindo internet e mostram aviso claro).

## Como o código é hoje (pontos que pesam)
- Camada de dados: React Query + chamadas diretas ao Supabase em `src/lib/queries/os.ts`.
- Regras de negócio no servidor via RPC (`mudar_status`, `salvar_itens_os`, `finalizar_os`, `os_iniciar`, `os_tec_*`, apontamentos, limite de fotos `os_fotos_uso`, bloqueio por assinatura). Offline elas não rodam.
- Número da O.S. (`numero`) é atribuído pelo servidor; fotos vão para o Storage e depois viram `os_midias`.
- Web (Expo web) e celular compartilham o código; a web não tem service worker nem manifest.

## Arquitetura proposta
1. **App instalável (PWA)**: manifest + service worker (cache do app e das telas) para abrir sem rede. Fase 0.
2. **Cache de leitura**: persistir o cache do React Query (IndexedDB na web; arquivo/SQLite no celular) para: lista de O.S., ficha de cada O.S. aberta recentemente, clientes, equipamentos, catálogo/tipos. Marcar dados com "atualizado há X". Fase 1.
3. **Fila de gravações (outbox)**: cada ação offline vira um item `{id_local, tipo, os_id, payload, criado_em, tentativas}` salvo no aparelho. Mutations passam por um wrapper: online → envia direto; offline/falha de rede → enfileira e atualiza a tela de forma otimista. Fase 2.
4. **Sincronização**: ao reconectar (evento online + app em primeiro plano), a fila é enviada em ordem, 1 item por vez, com retry/backoff. Idempotência: o ID da O.S. e de cada mídia/apontamento é gerado no cliente (UUID) e o servidor usa `insert ... on conflict do nothing`, para reenvio não duplicar. Fase 2.
5. **Fotos off-line**: salvar o arquivo no aparelho com ID local, mostrar miniatura local, subir ao Storage quando houver rede e só então criar `os_midias`. Respeitar o limite de fotos por plano ao sincronizar (se estourar, avisar e manter a foto pendente). Fase 3.
6. **Número da O.S.**: offline exibir "Pendente (#local)"; o número oficial vem do servidor ao sincronizar (nunca inventar número definitivo no aparelho).
7. **Conflitos**: regra simples e visível. Campo editado só offline → vale o do aparelho. Se a O.S. mudou no servidor (outro usuário) desde a última leitura → não sobrescrever em silêncio: mostrar tela "Conflito" com as duas versões e deixar escolher. Status que o servidor recusar (ex.: O.S. já finalizada) volta para o usuário com a mensagem.
8. **Transparência na tela**: faixa "Sem conexão — N alterações aguardando envio", item a item com estado (pendente, enviando, erro com "tentar de novo"/"descartar"). Nada de dizer que salvou quando só está na fila.
9. **Segurança/LGPD**: dados off-line ficam só no aparelho do usuário logado; limpar cache e fila no logout; sessão expirada off-line não apaga a fila (reenvia após novo login do mesmo usuário); nunca guardar chaves secretas.
10. **Assinatura**: continua valendo o bloqueio por plano/pagamento; off-line vale o último estado conhecido, e o servidor revalida ao sincronizar.

## Fases e estimativa
| Fase | Entrega | Esforço |
|---|---|---|
| 0 | PWA instalável (manifest, ícones, service worker, tela "sem conexão") | 1–2 dias |
| 1 | Cache de leitura persistido + indicadores "sem conexão" | 2–3 dias |
| 2 | Outbox + sincronização + idempotência (criar/editar O.S., itens, status simples, timers) | 5–8 dias |
| 3 | Fotos off-line + limite por plano | 3–4 dias |
| 4 | Conflitos, testes (simular queda de rede com Playwright), ajustes | 3–4 dias |

Banco: migrações para aceitar IDs gerados no cliente com upsert idempotente nas RPCs/tabelas usadas, e uma RPC de sincronização que valida versão (`atualizado_em`) para detectar conflito.

## Riscos e decisões que precisam do dono do produto
- iPhone/Safari pode apagar dados do site após dias sem uso; para uso off-line confiável, melhor o app instalado (tela inicial) e idealmente o app nativo.
- Dois usuários editando a mesma O.S. off-line geram conflito; a regra acima é a mais segura, mas exige um passo manual.
- Funções financeiras (finalizar, cobrar, pagar) ficam fora do off-line por segurança (evitar cobrança duplicada).
- Só prometer "funciona off-line" na página de vendas depois que as Fases 0–3 estiverem prontas e testadas.

## Critérios de aceite
Criar O.S. + itens + 3 fotos em modo avião, reabrir o app, reconectar: 1 O.S., itens corretos, 3 fotos, sem duplicidade, número oficial atribuído; queda de rede no meio do envio não perde nem duplica; logout limpa tudo; conflito é mostrado, nunca sobrescrito em silêncio.
