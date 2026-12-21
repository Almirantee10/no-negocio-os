import React, { useState } from 'react';
import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { useListaOs } from '../../src/lib/queries/os';
import { ROTULO_STATUS, STATUS } from '../../src/lib/os';
import { Botao, Campo, Cartao, Carregando, Chip, EstadoVazio, Erro, Tela, Texto, Titulo } from '../../src/components/ui';

export default function ListaOs() {
  const [status, setStatus] = useState<string | null>(null); const [busca, setBusca] = useState('');
  const { data, isLoading, error, refetch } = useListaOs(status, busca);
  return (
    <Tela>
      <Titulo>Ordens de serviço</Titulo>
      <Campo rotulo="Buscar por número ou cliente" value={busca} onChangeText={setBusca} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false}><View style={{ flexDirection: 'row', gap: 8 }}>
        <Chip rotulo="Todas" ativo={!status} onPress={() => setStatus(null)} />
        {STATUS.map((s) => <Chip key={s} rotulo={ROTULO_STATUS[s]} ativo={status === s} onPress={() => setStatus(s)} />)}
      </View></ScrollView>
      {isLoading ? <Carregando /> : error ? <Erro mensagem="Não foi possível carregar as O.S." onTentar={() => refetch()} /> :
        !data?.length ? <EstadoVazio titulo="Nenhuma O.S." texto="Toque no botão verde + para abrir uma nova ordem de serviço." acao={<Botao titulo="Nova O.S." onPress={() => router.push('/os/nova')} />} /> :
        data.map((o: any) => (
          <Cartao key={o.id} onPress={() => router.push(`/os/${o.id}`)}>
            <Texto style={{ fontWeight: '700' }}>#{o.numero} · {o.clientes?.nome}</Texto>
            <Texto muted>{ROTULO_STATUS[o.status as keyof typeof ROTULO_STATUS]}{o.previsto_em ? ` · ${new Date(o.previsto_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}` : ''}</Texto>
            {o.descricao ? <Texto muted>{String(o.descricao).slice(0, 80)}</Texto> : null}
          </Cartao>))}
    </Tela>
  );
}
