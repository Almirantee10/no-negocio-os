import React from 'react';
import { Pressable } from 'react-native';
import { router } from 'expo-router';
import { useNotificacoes } from '../src/lib/queries/equipe';
import { Botao, Cabecalho, Cartao, Carregando, Erro, Tela, Texto } from '../src/components/ui';

// Todas as notificações do usuário (as mesmas do painel), com atalho para a O.S. relacionada.
export default function Notificacoes() {
  const n = useNotificacoes(); const lista = n.data ?? []; const novas = lista.filter((x) => !x.lida);
  return (
    <Tela>
      <Cabecalho titulo="Notificações" />
      {n.isLoading ? <Carregando /> : n.error ? <Erro mensagem="Não foi possível carregar as notificações." onTentar={() => n.refetch()} /> : !lista.length ? <Texto muted>Nenhuma notificação por enquanto.</Texto> : <>
        {novas.length ? <Botao titulo={`Marcar ${novas.length} como lida${novas.length > 1 ? 's' : ''}`} variante="secundario" onPress={() => n.lerTodas.mutate()} style={{ minHeight: 44 }} /> : null}
        {lista.map((x) => (
          <Pressable key={x.id} accessibilityRole="button" onPress={x.os_id ? () => router.push(`/os/${x.os_id}`) : undefined}>
            <Cartao><Texto style={{ fontWeight: x.lida ? '400' : '800' }}>{x.titulo}</Texto>{x.corpo ? <Texto muted>{x.corpo}</Texto> : null}<Texto muted>{new Date(x.criado_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</Texto></Cartao>
          </Pressable>))}
      </>}
    </Tela>
  );
}
