import React, { useMemo, useState } from 'react';
import { router } from 'expo-router';
import { useModoApp } from '../../src/lib/queries/equipe';
import { ScrollView, Text, View } from 'react-native';
import { useKanban, usePreferencia, useTiposECategorias } from '../../src/lib/queries/os';
import { useSessao } from '../../src/lib/queries/sessao';
import { empresaUsaHoraCorrida, tiposDaEmpresa } from '../../src/lib/tiposNegocio';
import { useTheme } from '../../src/lib/useTheme';
import { ROTULO_STATUS, type StatusOs } from '../../src/lib/os';
import { ROTULO_MODALIDADE, ROTULO_STATUS_FIN, atrasada, filtrar, type FiltrosKanban } from '../../src/lib/kanban';
import { QuadroOs } from '../../src/components/QuadroOs';
import { Seletor } from '../../src/components/Seletor';
import { Botao, Campo, Cartao, Carregando, Chip, EstadoVazio, Erro, Tela, Texto, Titulo } from '../../src/components/ui';

type Modo = 'kanban' | 'lista' | 'calendario';
const FILTROS0: FiltrosKanban = { busca: '', prioridade: null, modalidade: null, tipo: null, atrasadas: false, minhas: false, periodo: 'tudo' };
const PRIO = [{ id: 'baixa', rotulo: 'Baixa' }, { id: 'normal', rotulo: 'Normal' }, { id: 'alta', rotulo: 'Alta' }, { id: 'urgente', rotulo: 'Urgente' }];

export default function PainelOs() {
  const t = useTheme(); const { session, empresa } = useSessao() as any; const mostraCobranca = empresaUsaHoraCorrida(tiposDaEmpresa(empresa)); const [modo, setModo] = usePreferencia<Modo>('os_visao', 'kanban'); const { modo: modoApp } = useModoApp(); const [f, setF] = useState<FiltrosKanban>(FILTROS0); const meu = modoApp === 'meu';
  const q = useKanban(); const tc = useTiposECategorias();
  const itens = useMemo(() => filtrar(q.data ?? [], { ...f, minhas: f.minhas || meu }, session?.user?.id), [q.data, f, meu, session?.user?.id]);
  const set = (p: Partial<FiltrosKanban>) => setF((x) => ({ ...x, ...p }));
  const porDia = useMemo(() => { const m = new Map<string, typeof itens>(); for (const o of itens.filter((x) => x.previsto_em && x.status !== 'cancelada')) { const d = new Date(o.previsto_em!).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }); m.set(d, [...(m.get(d) ?? []), o]); } return [...m.entries()]; }, [itens]);
  const Linha = ({ o }: { o: (typeof itens)[number] }) => (
    <Cartao onPress={() => router.push(`/os/${o.id}`)}>
      <Texto style={{ fontWeight: '700' }}>#{o.numero} · {o.clientes?.nome}</Texto>
      {o.descricao ? <Texto muted>{String(o.descricao).slice(0, 80)}</Texto> : null}
      <Texto muted>{ROTULO_STATUS[o.status as StatusOs] ?? o.status} · {ROTULO_MODALIDADE[o.modalidade]}{o.previsto_em ? ` · ${new Date(o.previsto_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}` : ''}</Texto>
      {o.status_fin ? <Texto muted>Financeiro: {ROTULO_STATUS_FIN[o.status_fin] ?? o.status_fin}</Texto> : null}
      {atrasada(o.previsto_em, o.status) ? <Text style={{ color: t.danger, fontWeight: '800' }}>Atrasada</Text> : null}
    </Cartao>);
  return (
    <Tela>
      <Titulo>Ordens de serviço</Titulo>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {([['kanban', 'Kanban'], ['lista', 'Lista'], ['calendario', 'Calendário']] as const).map(([id, r]) => <Chip key={id} rotulo={r} ativo={modo === id} onPress={() => void setModo(id)} />)}
      </View>
      <Campo rotulo="Buscar por cliente ou número" value={f.busca} onChangeText={(v) => set({ busca: v })} testID="os-busca" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        <Chip rotulo="Minhas O.S." ativo={f.minhas || meu} onPress={() => { if (!meu) set({ minhas: !f.minhas }); }} />
        <Chip rotulo="Atrasadas" ativo={f.atrasadas} onPress={() => set({ atrasadas: !f.atrasadas })} />
        {mostraCobranca ? <Chip rotulo="Hora corrida" ativo={f.modalidade === 'hora_corrida'} onPress={() => set({ modalidade: f.modalidade === 'hora_corrida' ? null : 'hora_corrida' })} /> : null}
        {mostraCobranca ? <Chip rotulo="Valor fechado" ativo={f.modalidade === 'valor_fechado'} onPress={() => set({ modalidade: f.modalidade === 'valor_fechado' ? null : 'valor_fechado' })} /> : null}
        {([['hoje', 'Hoje'], ['7d', '7 dias'], ['30d', '30 dias']] as const).map(([id, r]) => <Chip key={id} rotulo={r} ativo={f.periodo === id} onPress={() => set({ periodo: f.periodo === id ? 'tudo' : id })} />)}
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}><Seletor rotulo="Prioridade" opcoes={PRIO} valor={f.prioridade} onChange={(v) => set({ prioridade: (v as string) || null })} testID="filtro-prio" /></View>
        <View style={{ flex: 1 }}><Seletor rotulo="Tipo" opcoes={(tc.data?.tipos ?? []).map((x: any) => ({ id: x.id, rotulo: x.nome }))} valor={f.tipo} onChange={(v) => set({ tipo: (v as string) || null })} testID="filtro-tipo" /></View>
      </View>
      {q.isLoading ? <Carregando /> : q.error ? <Erro mensagem="Não foi possível carregar as O.S." onTentar={() => q.refetch()} /> :
        !(q.data?.length) ? <EstadoVazio titulo="Nenhuma O.S." texto="Toque no botão verde + para abrir uma nova ordem de serviço." acao={<Botao titulo="Nova O.S." onPress={() => router.push('/os/nova')} />} /> :
        modo === 'kanban' ? <QuadroOs itens={itens} /> :
        modo === 'lista' ? (itens.length ? itens.map((o) => <Linha key={o.id} o={o} />) : <Texto muted>Nenhuma O.S. com esses filtros.</Texto>) :
        (porDia.length ? porDia.map(([d, l]) => <View key={d} style={{ gap: 6 }}><Text style={{ color: t.muted, fontWeight: '800', textTransform: 'capitalize' }}>{d}</Text>{l.map((o) => <Linha key={o.id} o={o} />)}</View>) : <Texto muted>Nenhuma O.S. com data prevista.</Texto>)}
    </Tela>
  );
}
