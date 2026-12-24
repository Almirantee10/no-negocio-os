import { PendentesEnvio } from '../../src/components/PendentesEnvio';
import React, { useMemo, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { useModoApp } from '../../src/lib/queries/equipe';
import { ScrollView, Text, View } from 'react-native';
import { useKanban, usePreferencia, useTiposECategorias } from '../../src/lib/queries/os';
import { useSessao } from '../../src/lib/queries/sessao';
import { empresaUsaHoraCorrida, tiposDaEmpresa } from '../../src/lib/tiposNegocio';
import { useTheme } from '../../src/lib/useTheme';
import { ROTULO_STATUS, type StatusOs } from '../../src/lib/os';
import { ROTULO_MODALIDADE, ROTULO_STATUS_FIN, atrasada, filtrar, type FiltrosKanban } from '../../src/lib/kanban';
import { Tabela } from '../../src/components/Tabela';
import { useLayout } from '../../src/lib/useLayout';
import { QuadroOs } from '../../src/components/QuadroOs';
import { Seletor } from '../../src/components/Seletor';
import { Botao, Campo, Cartao, Carregando, Chip, EstadoVazio, Erro, Tela, Texto, Titulo } from '../../src/components/ui';

const GRUPOS: Record<string, { rotulo: string; ok: (s: string) => boolean }> = {
  abertas: { rotulo: 'O.S. abertas', ok: (s) => s !== 'concluida' && s !== 'cancelada' },
  atrasadas: { rotulo: 'O.S. atrasadas', ok: (s) => s !== 'concluida' && s !== 'cancelada' },
  concluidas: { rotulo: 'O.S. concluídas', ok: (s) => s === 'concluida' },
  andamento: { rotulo: 'Em andamento', ok: (s) => ['em_atendimento', 'em_execucao', 'em_deslocamento'].includes(s) },
  pecas: { rotulo: 'Aguardando peças', ok: (s) => s === 'aguardando_pecas' },
  aprovacao: { rotulo: 'Aguardando aprovação', ok: (s) => s === 'aguardando_aprovacao' },
};
type Modo = 'kanban' | 'lista' | 'calendario';
const FILTROS0: FiltrosKanban = { busca: '', prioridade: null, modalidade: null, tipo: null, atrasadas: false, minhas: false, periodo: 'tudo' };
const PRIO = [{ id: 'baixa', rotulo: 'Baixa' }, { id: 'normal', rotulo: 'Normal' }, { id: 'alta', rotulo: 'Alta' }, { id: 'urgente', rotulo: 'Urgente' }];

import { CartaoOs } from '../../src/components/CartaoOs';
import { useNomesEquipe } from '../../src/lib/queries/equipe';
export default function PainelOs() {
  const t = useTheme(); const { session, empresa } = useSessao() as any; const mostraCobranca = empresaUsaHoraCorrida(tiposDaEmpresa(empresa)); const [modo, setModo] = usePreferencia<Modo>('os_visao', 'kanban'); const { modo: modoApp } = useModoApp(); const params = useLocalSearchParams<{ grupo?: string }>(); const grupo = typeof params.grupo === 'string' ? params.grupo : null; const [f, setF] = useState<FiltrosKanban>(() => ({ ...FILTROS0, atrasadas: grupo === 'atrasadas' })); const meu = modoApp === 'meu';
  const q = useKanban(); const tc = useTiposECategorias(); const L = useLayout();
  const itensBase = useMemo(() => filtrar(q.data ?? [], { ...f, minhas: f.minhas || meu }, session?.user?.id), [q.data, f, meu, session?.user?.id]);
  const itens = useMemo(() => { const g = GRUPOS[grupo ?? '']; return g ? itensBase.filter((o) => g.ok(o.status)) : itensBase; }, [itensBase, grupo]);
  const modoVis: Modo = grupo ? 'lista' : modo;
  const set = (p: Partial<FiltrosKanban>) => setF((x) => ({ ...x, ...p }));
  const porDia = useMemo(() => { const m = new Map<string, typeof itens>(); for (const o of itens.filter((x) => x.previsto_em && x.status !== 'cancelada')) { const d = new Date(o.previsto_em!).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }); m.set(d, [...(m.get(d) ?? []), o]); } return [...m.entries()]; }, [itens]);
  const nomeEq = useNomesEquipe();
  const Linha = ({ o }: { o: (typeof itens)[number] }) => <CartaoOs o={o} tecnico={o.tecnico_id === session?.user?.id ? 'Você' : nomeEq(o.tecnico_id)} atrasada={atrasada(o.previsto_em, o.status)} onPress={() => router.push(`/os/${o.id}`)} />;
  const dataFmt = (v?: string | null) => (v ? new Date(v).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—');
  const TabelaOs = () => (
    <Tabela testID="tabela-os" linhas={itens as any[]} onAbrir={(o: any) => router.push(`/os/${o.id}`)} rotuloAbrir="Abrir O.S." ordemInicial={{ coluna: 'numero', desc: true }}
      colunas={[
        { id: 'numero', titulo: 'Nº', largura: 70, render: (o: any) => `#${o.numero}`, valor: (o: any) => o.numero },
        { id: 'cliente', titulo: 'Cliente', flex: 2, render: (o: any) => o.clientes?.nome ?? '—', valor: (o: any) => o.clientes?.nome },
        { id: 'descricao', titulo: 'Descrição', flex: 3, render: (o: any) => String(o.descricao ?? '—').slice(0, 90) },
        { id: 'status', titulo: 'Status', flex: 1.4, render: (o: any) => (ROTULO_STATUS[o.status as StatusOs] ?? o.status) + (atrasada(o.previsto_em, o.status) ? ' · Atrasada' : ''), valor: (o: any) => ROTULO_STATUS[o.status as StatusOs] ?? o.status },
        { id: 'previsto', titulo: 'Previsto', flex: 1.4, render: (o: any) => dataFmt(o.previsto_em), valor: (o: any) => o.previsto_em },
        { id: 'fin', titulo: 'Financeiro', flex: 1.2, render: (o: any) => (o.status_fin ? ROTULO_STATUS_FIN[o.status_fin] ?? o.status_fin : '—'), valor: (o: any) => o.status_fin },
      ]}
      painel={(o: any) => (
        <View style={{ gap: 6 }}>
          <Text style={{ color: t.fg, fontSize: 18, fontWeight: '800' }}>O.S. #{o.numero}</Text>
          <Texto style={{ fontWeight: '700' }}>{o.clientes?.nome}</Texto>
          {o.descricao ? <Texto>{o.descricao}</Texto> : null}
          <Texto muted>Status: {ROTULO_STATUS[o.status as StatusOs] ?? o.status}</Texto>
          <Texto muted>Previsto: {dataFmt(o.previsto_em)}</Texto>
          {o.modalidade ? <Texto muted>Cobrança: {ROTULO_MODALIDADE[o.modalidade]}</Texto> : null}
          {o.status_fin ? <Texto muted>Financeiro: {ROTULO_STATUS_FIN[o.status_fin] ?? o.status_fin}</Texto> : null}
          {atrasada(o.previsto_em, o.status) ? <Text style={{ color: t.danger, fontWeight: '800' }}>Atrasada</Text> : null}
        </View>)} />);
  return (
    <Tela>
      <Titulo>Ordens de serviço</Titulo>
      <PendentesEnvio />
      {grupo && GRUPOS[grupo] ? <View style={{ flexDirection: 'row' }}><Chip testID="filtro-grupo" rotulo={`Filtro: ${GRUPOS[grupo].rotulo} ✕`} ativo onPress={() => router.replace('/os')} /></View> : null}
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
        modoVis === 'kanban' ? <QuadroOs itens={itens} /> :
        modoVis === 'lista' ? (itens.length ? (L.desktop ? <TabelaOs /> : itens.map((o) => <Linha key={o.id} o={o} />)) : <Texto muted>Nenhuma O.S. com esses filtros.</Texto>) :
        (porDia.length ? porDia.map(([d, l]) => <View key={d} style={{ gap: 6 }}><Text style={{ color: t.muted, fontWeight: '800', textTransform: 'capitalize' }}>{d}</Text>{l.map((o) => <Linha key={o.id} o={o} />)}</View>) : <Texto muted>Nenhuma O.S. com data prevista.</Texto>)}
    </Tela>
  );
}
