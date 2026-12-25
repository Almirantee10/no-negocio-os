import React from 'react';
import { Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useTheme } from '../lib/useTheme';
import { useSessao } from '../lib/queries/sessao';
import { Botao } from './ui';

// Aviso para o proprietário: a equipe do NO NEGÓCIO O.S. pediu acesso de consulta (somente leitura). Nada acontece sem a autorização dele.
export function AcessoSuporte() {
  const t = useTheme(); const { papel } = useSessao(); const qc = useQueryClient();
  const q = useQuery({ queryKey: ['acessos-suporte'], enabled: papel === 'proprietario', refetchInterval: 60_000, queryFn: async () => { const { data, error } = await supabase.rpc('empresa_acessos_suporte'); if (error) throw error; return (data ?? []) as any[]; } });
  const resp = useMutation({ mutationFn: async (v: { id: string; aceita: boolean }) => { const { error } = await supabase.rpc('empresa_acesso_responder', { p_id: v.id, p_aceita: v.aceita, p_minutos: 30 }); if (error) throw error; }, onSuccess: () => { void qc.invalidateQueries({ queryKey: ['acessos-suporte'] }); } });
  if (!q.data?.length) return null;
  return (
    <View testID="acesso-suporte" style={{ gap: 8 }}>
      {q.data.map((a) => (
        <View key={a.id} style={{ borderWidth: 2, borderColor: '#D97706', borderRadius: 14, padding: 14, gap: 6, backgroundColor: t.card }}>
          <Text style={{ color: t.fg, fontWeight: '800' }}>{a.status === 'solicitado' ? 'Pedido de acesso do suporte' : 'Sessão de suporte em andamento'}</Text>
          <Text style={{ color: t.fg }}>{a.admin} pediu para consultar a sua conta em modo somente leitura (sem alterar nada, sem ver valores, fotos ou dados dos seus clientes).</Text>
          <Text style={{ color: t.muted }}>Motivo: {a.motivo}</Text>
          {a.status === 'solicitado' ? <Text style={{ color: t.muted }}>Se autorizar, o acesso dura 30 minutos e fica registrado. Nunca informe sua senha.</Text> : <Text style={{ color: t.muted }}>Expira às {new Date(a.expira_em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.</Text>}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {a.status === 'solicitado' ? <Botao titulo="Autorizar por 30 min" onPress={() => resp.mutate({ id: a.id, aceita: true })} carregando={resp.isPending} style={{ flex: 1, minHeight: 44 }} testID="suporte-autorizar" /> : null}
            <Botao titulo={a.status === 'solicitado' ? 'Recusar' : 'Encerrar agora'} variante="secundario" onPress={() => resp.mutate({ id: a.id, aceita: false })} style={{ flex: 1, minHeight: 44 }} testID="suporte-recusar" />
          </View>
        </View>))}
    </View>
  );
}
