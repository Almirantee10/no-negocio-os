import { PendentesEnvio } from '../../src/components/PendentesEnvio';
import React, { useMemo, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { useModoApp } from '../../src/lib/queries/equipe';
import { ScrollView, Text, View } from 'react-native';
import { useKanban, usePreferencia, useTiposECategorias } from '../../src/lib/queries/os';
import { useSessao } from '../../src/lib/queries/sessao';
import { empresaUsaHoraCorrida, tiposDaEmpresa } from '../../src/lib/tiposNegocio';
import { useTheme } from '../../src/lib/useTheme';
import { corStatus } from '../../src/lib/statusCor';
import { ROTULO_STATUS, type StatusOs } from '../../src/lib/os';
import { ROTULO_MODALIDADE, ROTULO_STATUS_FIN, atrasada, filtrar, type FiltrosKanban } from '../../src/lib/kanban';
import { Tabela } from '../../src/components/Tabela';
import { useLayout } from '../../src/lib/useLayout';
import { QuadroOs } from '../../src/components/QuadroOs';
import { Seletor } from '../../src/components/Seletor';
import { Botao, Campo, Cartao, Chip, Tela, Texto, Titulo } from '../../src/components/ui';
import { EsqueletoCartoesOs, EstadoLista } from '../../src/components/EstadosOs';
import { Ionicons } from '@expo/vector-icons';
import { Pressable } from 'react-native';

const GRUPOS: Record<string, { rotulo: string; ok: (s: string) => boolean }> = {
  abertas: { rotulo: 'O.S. abertas', ok: (s) => s !== 'concluida' && s !== 'cancelada' },
  atrasadas: { rotulo: 'O.S. atrasadas', ok: (s) => s !== 'concluida' && s !== 'cancelada' },
  concluidas: { rotulo: 'O.S. concluídas', ok: (s) => s === 'concluida' },
  andamento: { rotulo: 'Em andamento', ok: (s) => ['em_atendimento', 'em_execucao', 'em_deslocamento'].includes(s) },
  pecas: { rotulo: 'Aguardando peças', ok: (s) => s === 'aguardando_pecas' },
  aprovacao: { rotulo: 'Aguardando aprovação', ok: (s) => s === 'aguardando_aprovacao' },
};
type Modo = 'cartoes' | 'kanban' | 'lista' | 'calendario';
const ABAS: { id: string; rotulo: string; vazioT: string; vazioD: string; icone: string; ok: (s: string) => boolean }[] = [
  { id: 'todas', rotulo: 'Todas', vazioT: 'Nenhuma ordem de serviço cadastrada', vazioD: 'Crie sua primeira ordem de serviço e comece a organizar seus atendimentos.', icone: 'clipboard-outline', ok: () => true },
  { id: 'aberta', rotulo: 'Em aberto', vazioT: 'Nenhuma O.S. em aberto', vazioD: 'As novas ordens de serviço aparecerão aqui.', icone: 'folder-open-outline', ok: (s) => s === 'aberta' },
  { id: 'agendada', rotulo: 'Agendadas', vazioT: 'Nenhum atendimento agendado', vazioD: 'Seus próximos atendimentos aparecerão aqui.', icone: 'calendar-outline', ok: (s) => s === 'agendada' },
  { id: 'atendimento', rotulo: 'Em atendimento', vazioT: 'Nenhum atendimento em andamento', vazioD: 'As ordens de serviço em execução aparecerão aqui.', icone: 'play-circle-outline', ok: (s) => ['em_atendimento', 'em_execucao', 'em_deslocamento'].includes(s) },
  { id: 'pausada', rotulo: 'Pausadas', vazioT: 'Nenhuma ordem de serviço pausada', vazioD: 'As O.S. pausadas aparecerão aqui.', icone: 'pause-circle-outline', ok: (s) => s === 'pausada' },
  { id: 'pecas', rotulo: 'Aguardando peças', vazioT: 'Nenhuma O.S. aguardando peças', vazioD: 'As O.S. que esperam peças aparecerão aqui.', icone: 'cube-outline', ok: (s) => s === 'aguardando_pecas' },
  { id: 'aprovacao', rotulo: 'Aguardando aprovação', vazioT: 'Nenhuma O.S. aguardando aprovação', vazioD: 'As O.S. com orçamento para aprovar aparecerão aqui.', icone: 'hourglass-outline', ok: (s) => s === 'aguardando_aprovacao' || s === 'aguardando_orcamento' },
  { id: 'final', rotulo: 'Aguardando finalização', vazioT: 'Nenhuma O.S. aguardando finalização', vazioD: 'As O.S. prontas para finalizar aparecerão aqui.', icone: 'create-outline', ok: (s) => s === 'aguardando_finalizacao' || s === 'aguardando_pagamento' },
  { id: 'concluida', rotulo: 'Finalizadas', vazioT: 'Nenhuma ordem de serviço finalizada', vazioD: 'Os atendimentos concluídos aparecerão aqui.', icone: 'checkmark-circle-outline', ok: (s) => s === 'concluida' },
  { id: 'cancelada', rotulo: 'Canceladas', vazioT: 'Nenhuma ordem de serviço cancelada', vazioD: 'As O.S. canceladas aparecerão aqui.', icone: 'close-circle-outline', ok: (s) => s === 'cancelada' },
];
const FILTROS0: FiltrosKanban = { busca: '', prioridade: null, modalidade: null, tipo: null, atrasadas: false, minhas: false, periodo: 'tudo' };
const PRIO = [{ id: 'baixa', rotulo: 'Baixa' }, { id: 'normal', rotulo: 'Normal' }, { id: 'alta', rotulo: 'Alta' }, { id: 'urgente', rotulo: 'Urgente' }];

import { CartaoOs } from '../../src/components/CartaoOs';
import { useNomesEquipe } from '../../src/lib/queries/equipe';
export default function PainelOs() {
  const t = useTheme(); const { session, empresa } = useSessao() as any; const mostraCobranca = empresaUsaHoraCorrida(tiposDaEmpresa(empresa)); const [modo, setModo] = usePreferencia<Modo>('os_visao', 'kanban'); const { modo: modoApp } = useModoApp(); const params = useLocalSearchParams<{ grupo?: string }>(); const grupo = typeof params.grupo === 'string' ? params.grupo : null; const [f, setF] = useState<FiltrosKanban>(() => ({ ...FILTROS0, atrasadas: grupo === 'atrasadas' })); const meu = modoApp === 'meu';
  const q = useKanban(); const tc = useTiposECategorias(); const L = useLayout();
  const nomeEq = useNomesEquipe(); const [ordem, setOrdem] = usePreferencia<string>('os_ordem', 'recentes');
  const itensBase = useMemo(() => filtrar(q.data ?? [], { ...f, minhas: f.minhas || meu }, session?.user?.id, Date.now(), nomeEq), [q.data, f, meu, session?.user?.id, nomeEq]);
  const itens = useMemo(() => { const g = GRUPOS[grupo ?? '']; return g ? itensBase.filter((o) => g.ok(o.status)) : itensBase; }, [itensBase, grupo]);
  const modoVis: Modo = grupo ? 'lista' : modo; const [aba, setAba] = useState('todas'); const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine !== false));
  React.useEffect(() => { if (typeof window === 'undefined' || !window.addEventListener) return; const on = () => setOnline(true), off = () => setOnline(false); window.addEventListener('online', on); window.addEventListener('offline', off); return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); }; }, []);
  const contagem = useMemo(() => { const m: Record<string, number> = {}; for (const a of ABAS) m[a.id] = (q.data ?? []).filter((o) => a.ok(o.status)).length; return m; }, [q.data]);
  const abaAtual = ABAS.find((a) => a.id === aba) ?? ABAS[0]!; const usaAbas = modoVis === 'cartoes' || (modoVis === 'lista' && !grupo);
  const itensVis = useMemo(() => {
    const l = usaAbas ? itens.filter((o) => abaAtual.ok(o.status)) : itens; const PR: Record<string, number> = { urgente: 0, alta: 1, normal: 2, baixa: 3 };
    const ts = (v?: string | null) => (v ? new Date(v).getTime() : Infinity);
    const cmp: Record<string, (a: any, b: any) => number> = {
      recentes: (a, b) => b.numero - a.numero, antigas: (a, b) => a.numero - b.numero,
      atualizacao: (a, b) => ts(b.atualizado_em) - ts(a.atualizado_em) || 0,
      prioridade: (a, b) => (PR[a.prioridade] ?? 2) - (PR[b.prioridade] ?? 2) || b.numero - a.numero,
      agendamento: (a, b) => ts(a.previsto_em) - ts(b.previsto_em),
      cliente: (a, b) => String(a.clientes?.nome ?? '').localeCompare(String(b.clientes?.nome ?? ''), 'pt-BR'),
    };
    return [...l].sort(cmp[ordem] ?? cmp.recentes!);
  }, [itens, usaAbas, abaAtual, ordem]);
  const temFiltro = !!(f.busca || f.prioridade || f.modalidade || f.tipo || f.atrasadas || f.minhas || f.periodo !== 'tudo');
  const set = (p: Partial<FiltrosKanban>) => setF((x) => ({ ...x, ...p }));
  const porDia = useMemo(() => { const m = new Map<string, typeof itens>(); for (const o of itens.filter((x) => x.previsto_em && x.status !== 'cancelada')) { const d = new Date(o.previsto_em!).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }); m.set(d, [...(m.get(d) ?? []), o]); } return [...m.entries()]; }, [itens]);
  const Linha = ({ o }: { o: (typeof itens)[number] }) => <CartaoOs o={o} tecnico={o.tecnico_id === session?.user?.id ? 'Você' : nomeEq(o.tecnico_id)} atrasada={atrasada(o.previsto_em, o.status)} onPress={() => router.push(`/os/${o.id}`)} />;
  const LinhaCompacta = ({ o }: { o: (typeof itens)[number] }) => { const c = corStatus(o.status); return (
    <Pressable testID={`os-linha-${o.numero}`} accessibilityRole="button" accessibilityLabel={`Abrir O.S. ${o.numero}`} onPress={() => router.push(`/os/${o.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border, paddingHorizontal: 12, paddingVertical: 10 }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: t.fg, fontWeight: '800', fontSize: 15 }}>#{String(o.numero).padStart(6, '0')} · {o.clientes?.nome}</Text>
        <Text style={{ color: t.muted, fontSize: 13 }} numberOfLines={1}>{[o.equipamentos?.nome, o.tecnico_id === session?.user?.id ? 'Você' : nomeEq(o.tecnico_id)].filter(Boolean).join(' · ') || '—'}</Text>
      </View>
      <View style={{ backgroundColor: c.fundo, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 }}><Text style={{ color: c.cor, fontWeight: '700', fontSize: 12 }}>{ROTULO_STATUS[o.status as StatusOs] ?? o.status}</Text></View>
      <Ionicons name="chevron-forward" size={16} color={t.muted} />
    </Pressable>); };
  const dataFmt = (v?: string | null) => (v ? new Date(v).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—');
  const TabelaOs = () => (
    <Tabela testID="tabela-os" linhas={itensVis as any[]} onAbrir={(o: any) => router.push(`/os/${o.id}`)} rotuloAbrir="Abrir O.S." ordemInicial={{ coluna: 'numero', desc: true }}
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
        {([['cartoes', 'Cartões'], ['lista', 'Lista'], ['kanban', 'Kanban'], ['calendario', 'Calendário']] as const).map(([id, r]) => <Chip key={id} rotulo={r} ativo={modo === id} onPress={() => void setModo(id)} />)}
      </View>
      <Campo rotulo="Buscar: nº, cliente, equipamento, marca, modelo, série, técnico…" value={f.busca} onChangeText={(v) => set({ busca: v })} testID="os-busca" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        <Chip rotulo="Minhas O.S." ativo={f.minhas || meu} onPress={() => { if (!meu) set({ minhas: !f.minhas }); }} />
        <Chip rotulo="Atrasadas" ativo={f.atrasadas} onPress={() => set({ atrasadas: !f.atrasadas })} />
        {mostraCobranca ? <Chip rotulo="Hora corrida" ativo={f.modalidade === 'hora_corrida'} onPress={() => set({ modalidade: f.modalidade === 'hora_corrida' ? null : 'hora_corrida' })} /> : null}
        {mostraCobranca ? <Chip rotulo="Valor fechado" ativo={f.modalidade === 'valor_fechado'} onPress={() => set({ modalidade: f.modalidade === 'valor_fechado' ? null : 'valor_fechado' })} /> : null}
        {([['hoje', 'Hoje'], ['7d', '7 dias'], ['30d', '30 dias']] as const).map(([id, r]) => <Chip key={id} rotulo={r} ativo={f.periodo === id} onPress={() => set({ periodo: f.periodo === id ? 'tudo' : id })} />)}
      </ScrollView>
      {usaAbas ? <View style={{ flexDirection: 'row' }}><View style={{ flex: 1, maxWidth: 320 }}><Seletor rotulo="Ordenar por" opcoes={[{ id: 'recentes', rotulo: 'Mais recentes' }, { id: 'antigas', rotulo: 'Mais antigas' }, { id: 'atualizacao', rotulo: 'Última atualização' }, { id: 'prioridade', rotulo: 'Prioridade' }, { id: 'agendamento', rotulo: 'Data de agendamento' }, { id: 'cliente', rotulo: 'Nome do cliente' }]} valor={ordem} onChange={(v) => void setOrdem((v as string) || 'recentes')} testID="os-ordem" /></View></View> : null}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}><Seletor rotulo="Prioridade" opcoes={PRIO} valor={f.prioridade} onChange={(v) => set({ prioridade: (v as string) || null })} testID="filtro-prio" /></View>
        <View style={{ flex: 1 }}><Seletor rotulo="Tipo" opcoes={(tc.data?.tipos ?? []).map((x: any) => ({ id: x.id, rotulo: x.nome }))} valor={f.tipo} onChange={(v) => set({ tipo: (v as string) || null })} testID="filtro-tipo" /></View>
      </View>
      {temFiltro ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }} testID="filtros-ativos">
        {([[f.busca ? `Busca: ${f.busca}` : '', { busca: '' }], [f.prioridade ? `Prioridade: ${PRIO.find((x) => x.id === f.prioridade)?.rotulo ?? f.prioridade}` : '', { prioridade: null }], [f.tipo ? `Tipo: ${tc.data?.tipos?.find((x: any) => x.id === f.tipo)?.nome ?? ''}` : '', { tipo: null }], [f.modalidade ? ROTULO_MODALIDADE[f.modalidade] : '', { modalidade: null }], [f.atrasadas ? 'Atrasadas' : '', { atrasadas: false }], [f.minhas ? 'Minhas O.S.' : '', { minhas: false }], [f.periodo !== 'tudo' ? `Período: ${f.periodo}` : '', { periodo: 'tudo' }]] as [string, Partial<FiltrosKanban>][]).filter(([r]) => r).map(([r, p]) => <Chip key={r} rotulo={`${r} ✕`} ativo onPress={() => set(p)} />)}
        <Pressable accessibilityRole="button" onPress={() => { setF({ ...FILTROS0 }); }}><Text style={{ color: t.muted, fontWeight: '700' }}>Limpar filtros</Text></Pressable>
      </View> : null}
      {!online ? <View testID="aviso-offline" style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: t.border, backgroundColor: t.card }}><Ionicons name="cloud-offline-outline" size={16} color={t.muted} /><Texto muted style={{ fontSize: 13, flex: 1 }}>Você está sem conexão. Mostrando os dados salvos neste aparelho{q.dataUpdatedAt ? ` (atualizados em ${new Date(q.dataUpdatedAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })})` : ''}.</Texto></View> : null}
      {usaAbas && q.data?.length ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} testID="os-abas">{ABAS.map((a) => { const ativo = a.id === abaAtual.id; return (
        <Pressable key={a.id} testID={`aba-${a.id}`} accessibilityRole="tab" accessibilityState={{ selected: ativo }} accessibilityLabel={`${a.rotulo}, ${contagem[a.id]}`} onPress={() => setAba(a.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 14, borderRadius: 999, backgroundColor: ativo ? t.primary : t.card, borderWidth: 1, borderColor: ativo ? t.primary : t.border }}>
          <Text style={{ color: ativo ? t.onPrimary : t.fg, fontWeight: '700', fontSize: 14 }}>{a.rotulo}</Text>
          <View style={{ minWidth: 24, paddingHorizontal: 6, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: ativo ? 'rgba(255,255,255,0.25)' : t.border }}><Text style={{ color: ativo ? t.onPrimary : t.fg, fontWeight: '800', fontSize: 12 }}>{contagem[a.id]}</Text></View>
        </Pressable>); })}</ScrollView> : null}
      {q.isLoading ? <EsqueletoCartoesOs /> : q.error && !q.data ? <EstadoLista testID="os-erro" icone="alert-circle-outline" titulo="Não foi possível carregar as informações." texto="Tente novamente em instantes." acao="Tentar novamente" onAcao={() => q.refetch()} /> :
        !(q.data?.length) ? <EstadoLista testID="os-vazio" icone="clipboard-outline" titulo="Nenhuma ordem de serviço cadastrada" texto="Crie sua primeira ordem de serviço e comece a organizar seus atendimentos." acao="Nova ordem de serviço" onAcao={() => router.push('/os/nova')} /> :
        modoVis === 'kanban' ? <QuadroOs itens={itens} /> :
        modoVis === 'cartoes' ? (!itensVis.length ? (temFiltro ? <EstadoLista testID="os-sem-resultado" icone="search-outline" titulo="Nenhum resultado encontrado" texto="Tente alterar sua pesquisa ou remover os filtros selecionados." acao="Limpar filtros" onAcao={() => { setF({ ...FILTROS0 }); setAba('todas'); }} /> : <EstadoLista testID="os-vazio-aba" icone={abaAtual.icone} titulo={abaAtual.vazioT} texto={abaAtual.vazioD} acao={abaAtual.id === 'todas' || abaAtual.id === 'aberta' ? 'Nova ordem de serviço' : 'Ver todas as O.S.'} onAcao={() => (abaAtual.id === 'todas' || abaAtual.id === 'aberta' ? router.push('/os/nova') : setAba('todas'))} />) : <View style={{ gap: 12, ...(L.desktop ? { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))' } as any : null) }}>{itensVis.map((o) => <Linha key={o.id} o={o} />)}</View>) :
        modoVis === 'lista' ? (!itensVis.length ? (temFiltro ? <EstadoLista testID="os-sem-resultado" icone="search-outline" titulo="Nenhum resultado encontrado" texto="Tente alterar sua pesquisa ou remover os filtros selecionados." acao="Limpar filtros" onAcao={() => { setF({ ...FILTROS0 }); setAba('todas'); }} /> : <EstadoLista testID="os-vazio-aba" icone={abaAtual.icone} titulo={abaAtual.vazioT} texto={abaAtual.vazioD} acao={abaAtual.id === 'todas' || abaAtual.id === 'aberta' ? 'Nova ordem de serviço' : 'Ver todas as O.S.'} onAcao={() => (abaAtual.id === 'todas' || abaAtual.id === 'aberta' ? router.push('/os/nova') : setAba('todas'))} />) : (L.desktop ? <TabelaOs /> : <View style={{ gap: 8 }}>{itensVis.map((o) => <LinhaCompacta key={o.id} o={o} />)}</View>)) :
        (porDia.length ? porDia.map(([d, l]) => <View key={d} style={{ gap: 6 }}><Text style={{ color: t.muted, fontWeight: '800', textTransform: 'capitalize' }}>{d}</Text>{l.map((o) => <Linha key={o.id} o={o} />)}</View>) : <Texto muted>Nenhuma O.S. com data prevista.</Texto>)}
    </Tela>
  );
}
