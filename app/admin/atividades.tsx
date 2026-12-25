import React, { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTheme } from '../../src/lib/useTheme';
import { useAdminLinhas, useAdminRpc, useAdminPerm, pode } from '../../src/lib/queries/admin';
import { eventoRotulo } from '../../src/lib/adminCentral';
import { Caixa, Estado, Pagina, Painel, fDataHora } from '../../src/components/admin/ui';

export default function Atividades() {
  const t = useTheme(); const perm = useAdminPerm(); const q = useAdminRpc<any[]>('atividades', 'admin_atividades', { p_limite: 300 }, pode(perm.data, 'historico.ver')); const linhas = useAdminLinhas(); const [busca, setBusca] = useState('');
  const mapa = useMemo(() => new Map((linhas.data ?? []).map((l) => [l.id, l.nome_fantasia || l.nome])), [linhas.data]);
  const itens = useMemo(() => (q.data ?? []).map((a) => ({ ...a, empresa: mapa.get(a.empresa_id) ?? '—', evento: eventoRotulo(a.tabela, a.acao) })).filter((a) => !busca.trim() || `${a.empresa} ${a.nome ?? ''} ${a.evento}`.toLowerCase().includes(busca.trim().toLowerCase())), [q.data, mapa, busca]);
  return (
    <Pagina titulo="Monitoramento de atividades" sub="Linha do tempo dos eventos recentes. Só o tipo do evento é registrado, nunca o conteúdo dos documentos.">
      <Estado carregando={q.isLoading} erro={q.error} onTentar={() => q.refetch()}>
        <Caixa valor={busca} onChange={setBusca} placeholder="Filtrar por empresa, usuário ou evento" testID="atividades-busca" />
        <Painel titulo={`${itens.length} evento(s) recentes`}>
          {itens.length ? itens.map((a, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 10, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: t.border }}>
              <View style={{ width: 130 }}><Text style={{ color: t.muted, fontSize: 12 }}>{fDataHora(a.em)}</Text></View>
              <View style={{ flex: 1 }}><Text style={{ color: t.fg, fontWeight: '700' }}>{a.evento}</Text>
                <Text style={{ color: t.muted, fontSize: 13 }} onPress={() => router.push(`/admin/empresa/${a.empresa_id}` as any)}>{a.empresa}{a.nome ? ` · ${a.nome}` : ''}</Text></View>
            </View>)) : <Text style={{ color: t.muted }}>Nenhum evento encontrado.</Text>}
        </Painel>
      </Estado>
    </Pagina>
  );
}
