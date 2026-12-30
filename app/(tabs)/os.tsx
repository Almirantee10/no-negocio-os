import { PendentesEnvio } from '../../src/components/PendentesEnvio';
import React, { useMemo, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { useModoApp } from '../../src/lib/queries/equipe';
import { Platform, ScrollView, Text, TextInput, View } from 'react-native';
import { useKanban, useNaoRecebidas, usePreferencia, useTiposECategorias } from '../../src/lib/queries/os';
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
import { Icone } from '../../src/components/Icone';
import { classificarNaoRecebida, contarSub, noSub, type SubNr } from '../../src/lib/naoRecebidas';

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
  { id: 'prontas', rotulo: 'Prontas para retirada', vazioT: 'Nenhum equipamento aguardando retirada', vazioD: 'Os equipamentos prontos, ainda não retirados pelo cliente, aparecerão aqui.', icone: 'cube-outline', ok: () => false },
  { id: 'concluida', rotulo: 'Finalizadas', vazioT: 'Nenhuma ordem de serviço finalizada', vazioD: 'Os atendimentos concluídos aparecerão aqui.', icone: 'checkmark-circle-outline', ok: (s) => s === 'concluida' },
  { id: 'cancelada', rotulo: 'Canceladas', vazioT: 'Nenhuma ordem de serviço cancelada', vazioD: 'As O.S. canceladas aparecerão aqui.', icone: 'close-circle-outline', ok: (s) => s === 'cancelada' },
];
const FILTROS0: FiltrosKanban = { busca: '', prioridade: null, modalidade: null, tipo: null, atrasadas: false, minhas: false, periodo: 'tudo' };
const PRIO = [{ id: 'baixa', rotulo: 'Baixa' }, { id: 'normal', rotulo: 'Normal' }, { id: 'alta', rotulo: 'Alta' }, { id: 'urgente', rotulo: 'Urgente' }];

import { AcoesEmLoteOs } from '../../src/components/AcoesEmLoteOs';
import { useEquipe } from '../../src/lib/queries/equipe';
import { Modal } from 'react-native';
import { CartaoOs, type Selecao } from '../../src/components/CartaoOs';
import { useNomesEquipe } from '../../src/lib/queries/equipe';
import { useProntasRetirada, useDadosProntas } from '../../src/lib/queries/prontasRetirada';
import { formatBRL } from '../../src/lib/money';
import { whatsappLink } from '../../src/lib/schemas/cliente';
import { Linking } from 'react-native';
export default function PainelOs() {
  const t = useTheme(); const { session, empresa, pode } = useSessao() as any; const mostraCobranca = empresaUsaHoraCorrida(tiposDaEmpresa(empresa)); const [modo, setModo] = usePreferencia<Modo>('os_visao', 'kanban'); const { modo: modoApp } = useModoApp(); const params = useLocalSearchParams<{ grupo?: string; tec?: string; st?: string }>(); const grupo = typeof params.grupo === 'string' ? params.grupo : null; const [f, setF] = useState<FiltrosKanban>(() => ({ ...FILTROS0, atrasadas: grupo === 'atrasadas' })); const meu = modoApp === 'meu';
  const q = useKanban(); const tc = useTiposECategorias();
  // Filtro "Não recebidas" (persistido: volta no mesmo filtro/subfiltro ao retornar dos detalhes)
  const podeFin = !!pode('financeiro.ver'); const nrq = useNaoRecebidas(); const [nrSel, setNrSel] = usePreferencia<string>('os_nr', 'off');
  const nrOn = podeFin && ['todas', 'abertas', 'finalizadas'].includes(nrSel); const sub = (nrOn ? nrSel : 'todas') as SubNr;
  const fonte = useMemo(() => { const base = q.data ?? []; const ex = nrq.data?.extras ?? []; if (!ex.length) return base; const ids = new Set(base.map((o) => o.id)); return [...base, ...ex.filter((o: any) => !ids.has(o.id))] as typeof base; }, [q.data, nrq.data]);
  const hojeIso = new Date().toISOString().slice(0, 10);
  const classeNr = useMemo(() => { const m = new Map<string, ReturnType<typeof classificarNaoRecebida>>(); if (!podeFin) return m; for (const o of fonte) m.set(o.id, classificarNaoRecebida(o as any, nrq.data?.info ?? {}, hojeIso)); return m; }, [fonte, nrq.data, podeFin, hojeIso]); const L = useLayout();
  const nomeEq = useNomesEquipe(); const [ordem, setOrdem] = usePreferencia<string>('os_ordem', 'recentes');
  type FA = { resp: string | null; fin: string | null; cliente: string; equip: string; pend: string | null };
  const FA0: FA = { resp: null, fin: null, cliente: '', equip: '', pend: null };
  const [fa, setFa] = useState<FA>(FA0); const [painelFa, setPainelFa] = useState(false); const [rascFa, setRascFa] = useState<FA>(FA0); const eqp = useEquipe();
  const nFa = [fa.resp, fa.fin, fa.cliente.trim(), fa.equip.trim(), fa.pend].filter(Boolean).length;
  const itensBase = useMemo(() => filtrar(nrOn ? fonte : (q.data ?? []), { ...f, minhas: f.minhas || meu }, session?.user?.id, Date.now(), nomeEq), [nrOn, fonte, q.data, f, meu, session?.user?.id, nomeEq]);
  const stFiltro = typeof params.st === 'string' ? params.st : null;
  const itens = useMemo(() => { const g = GRUPOS[grupo ?? '']; const b0 = g ? itensBase.filter((o) => g.ok(o.status)) : itensBase; const b = stFiltro ? b0.filter((o) => o.status === stFiltro) : b0; return fa.resp ? b.filter((o: any) => o.tecnico_id === fa.resp) : b; }, [itensBase, grupo, fa.resp, stFiltro]);
  const modoVis: Modo = grupo || stFiltro ? 'lista' : nrOn && (modo === 'kanban' || modo === 'calendario') ? 'cartoes' : modo; const [aba, setAba] = useState('todas'); const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine !== false));
  React.useEffect(() => { if (typeof window === 'undefined' || !window.addEventListener) return; const on = () => setOnline(true), off = () => setOnline(false); window.addEventListener('online', on); window.addEventListener('offline', off); return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); }; }, []);
  const prq = useProntasRetirada(); const prontasMap = prq.data ?? new Map<string, string>(); const temInterna = tiposDaEmpresa(empresa).includes('interna' as any);
  const okAba = (a: (typeof ABAS)[number], o: { id: string; status: string }) => (a.id === 'prontas' ? prontasMap.has(o.id) && o.status !== 'cancelada' : a.ok(o.status));
  const contagem = useMemo(() => { const m: Record<string, number> = {}; for (const a of ABAS) m[a.id] = (q.data ?? []).filter((o: any) => (!fa.resp || o.tecnico_id === fa.resp) && okAba(a, o)).length; return m; }, [q.data, prontasMap, fa.resp]);
  const abaAtual = ABAS.find((a) => a.id === aba) ?? ABAS[0]!; const usaAbas = modoVis === 'cartoes' || (modoVis === 'lista' && !grupo && !stFiltro);
  React.useEffect(() => { if (typeof params.tec === 'string' && params.tec) { setFa((x) => ({ ...x, resp: params.tec as string })); setRascFa((x) => ({ ...x, resp: params.tec as string })); } }, [params.tec]);
  const tecnicosRapido = useMemo(() => { const l = (eqp.data ?? []).filter((m) => m.ativo && m.atende); const pri = (n: string) => (n || '').trim().split(/\s+/)[0] || n; const cont = new Map<string, number>(); for (const m of l) cont.set(pri(m.nome).toLowerCase(), (cont.get(pri(m.nome).toLowerCase()) ?? 0) + 1); return l.map((m) => ({ user_id: m.user_id, rotulo: (cont.get(pri(m.nome).toLowerCase()) ?? 0) > 1 ? m.nome : pri(m.nome) })); }, [eqp.data]);
  const [limite, setLimite] = useState(30); const [selecionando, setSelecionando] = useState(false); const [sel, setSel] = useState<Set<string>>(new Set());
  React.useEffect(() => { setLimite(30); }, [aba, f, fa, ordem, modo, nrSel]);
  const cntNr = useMemo(() => contarSub(itensBase.map((o) => classeNr.get(o.id) ?? null)), [itensBase, classeNr]);
  const alternar = (id: string) => setSel((x) => { const n = new Set(x); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const sair = () => { setSelecionando(false); setSel(new Set()); };
  const itensVis = useMemo(() => {
    const n2 = (v: unknown) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const l = (nrOn ? itens.filter((o) => { const c = classeNr.get(o.id); return !!c && noSub(c, sub); }).map((o) => ({ ...o, nr: classeNr.get(o.id) })) : usaAbas ? itens.filter((o) => okAba(abaAtual, o)) : itens).filter((o: any) => (!fa.resp || o.tecnico_id === fa.resp) && (!fa.fin || o.status_fin === fa.fin) && (!fa.cliente.trim() || n2(o.clientes?.nome).includes(n2(fa.cliente.trim()))) && (!fa.equip.trim() || n2(o.equipamentos?.nome).includes(n2(fa.equip.trim()))) && (!fa.pend || (fa.pend === 'atrasada' ? atrasada(o.previsto_em, o.status) : fa.pend === 'hora' ? !!o.iniciado_em && !o.encerrado_em && !o.pausado_em && o.status !== 'concluida' && o.status !== 'cancelada' : fa.pend === 'sem_resp' ? !o.tecnico_id : true))); const PR: Record<string, number> = { urgente: 0, alta: 1, normal: 2, baixa: 3 };
    const ts = (v?: string | null) => (v ? new Date(v).getTime() : Infinity);
    const cmp: Record<string, (a: any, b: any) => number> = {
      recentes: (a, b) => b.numero - a.numero, antigas: (a, b) => a.numero - b.numero,
      atualizacao: (a, b) => ts(b.atualizado_em) - ts(a.atualizado_em) || 0,
      prioridade: (a, b) => (PR[a.prioridade] ?? 2) - (PR[b.prioridade] ?? 2) || b.numero - a.numero,
      agendamento: (a, b) => ts(a.previsto_em) - ts(b.previsto_em),
      cliente: (a, b) => String(a.clientes?.nome ?? '').localeCompare(String(b.clientes?.nome ?? ''), 'pt-BR'),
    };
    return [...l].sort(cmp[ordem] ?? cmp.recentes!);
  }, [itens, usaAbas, abaAtual, ordem, fa, nrOn, sub, classeNr]);
  const visiveis = useMemo(() => itensVis.slice(0, limite), [itensVis, limite]);
  const temFiltro = !!(f.busca || f.prioridade || f.modalidade || f.tipo || f.atrasadas || f.minhas || f.periodo !== 'tudo' || nFa);
  const set = (p: Partial<FiltrosKanban>) => setF((x) => ({ ...x, ...p }));
  const porDia = useMemo(() => { const m = new Map<string, typeof itens>(); for (const o of itens.filter((x) => x.previsto_em && x.status !== 'cancelada')) { const d = new Date(o.previsto_em!).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }); m.set(d, [...(m.get(d) ?? []), o]); } return [...m.entries()]; }, [itens]);
  const dpQ = useDadosProntas(abaAtual.id === 'prontas' ? itensVis.map((x: any) => x.id) : []);
  const Linha = ({ o }: { o: (typeof itens)[number] }) => {
    const card = <CartaoOs selecao={{ ativo: selecionando, marcado: sel.has(o.id), alternar: () => alternar(o.id), iniciar: () => { setSelecionando(true); setSel(new Set([o.id])); } } as Selecao} o={o} tecnico={o.tecnico_id === session?.user?.id ? 'Você' : nomeEq(o.tecnico_id)} atrasada={atrasada(o.previsto_em, o.status)} onPress={() => router.push(`/os/${o.id}`)} />;
    if (abaAtual.id !== 'prontas') return card;
    const desde = prontasMap.get(o.id); const d = dpQ.data?.get(o.id); const dias = desde ? Math.max(0, Math.floor((Date.now() - new Date(desde).getTime()) / 86400000)) : 0; const pend = podeFin ? !!classeNr.get(o.id) : null;
    return (<View style={{ gap: 6 }} testID={`pronta-${o.numero}`}>{card}
      <View style={{ paddingHorizontal: 12, gap: 4, borderLeftWidth: 3, borderLeftColor: '#16A34A', marginLeft: 4 }}>
        <Text style={{ color: t.fg, fontWeight: '700' }}>{[d?.equip, d?.marcaModelo].filter(Boolean).join(' · ') || 'Equipamento'}</Text>
        <Text style={{ color: t.muted, fontSize: 13 }}>Técnico: {o.tecnico_id === session?.user?.id ? 'Você' : nomeEq(o.tecnico_id) || '-'}{d?.concluido ? ` · Concluído em ${new Date(d.concluido).toLocaleDateString('pt-BR')}` : ''}</Text>
        <Text style={{ color: t.muted, fontSize: 13 }}>{dias === 0 ? 'Pronta hoje' : `Aguardando retirada há ${dias} dia${dias > 1 ? 's' : ''}`}{podeFin && d ? ` · Total ${formatBRL(d.total)}` : ''}{pend == null ? '' : pend ? ' · Pagamento pendente' : ' · Pagamento em dia'}</Text>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          <Pressable accessibilityRole="button" onPress={() => router.push(`/os/${o.id}`)} style={{ paddingVertical: 8 }}><Text style={{ color: t.primary, fontWeight: '800' }}>Detalhes</Text></Pressable>
          {d?.whatsapp ? <Pressable accessibilityRole="button" onPress={() => Linking.openURL(whatsappLink(d.whatsapp ?? '', `Olá! Seu equipamento da O.S. #${o.numero} está pronto para retirada.`))} style={{ paddingVertical: 8 }}><Text style={{ color: t.primary, fontWeight: '800' }}>Contatar cliente</Text></Pressable> : null}
          <Pressable accessibilityRole="button" testID={`registrar-retirada-${o.numero}`} onPress={() => router.push(`/os/${o.id}`)} style={{ paddingVertical: 8 }}><Text style={{ color: t.fg, fontWeight: '800' }}>Registrar retirada ›</Text></Pressable>
        </View></View></View>);
  };

  const LinhaCompacta = ({ o }: { o: (typeof itens)[number] }) => { const c = corStatus(o.status); return (
    <Pressable testID={`os-linha-${o.numero}`} accessibilityRole="button" accessibilityLabel={`Abrir O.S. ${o.numero}`} onPress={() => router.push(`/os/${o.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border, paddingHorizontal: 12, paddingVertical: 10 }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: t.fg, fontWeight: '700', fontSize: 15 }}>#{String(o.numero).padStart(6, '0')} · {o.clientes?.nome}</Text>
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
          <Text style={{ color: t.fg, fontSize: 18, fontWeight: '700' }}>O.S. #{o.numero}</Text>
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
      {stFiltro ? <View style={{ flexDirection: 'row' }}><Chip testID="filtro-situacao" rotulo={`Situação: ${(ROTULO_STATUS as any)[stFiltro] ?? stFiltro} ✕`} ativo onPress={() => router.replace('/os')} /></View> : null}
      {grupo && GRUPOS[grupo] ? <View style={{ flexDirection: 'row' }}><Chip testID="filtro-grupo" rotulo={`Filtro: ${GRUPOS[grupo].rotulo} ✕`} ativo onPress={() => router.replace('/os')} /></View> : null}
      <View accessibilityRole="tablist" testID="os-modos" style={{ flexDirection: 'row', backgroundColor: t.claro ? '#E9ECEA' : '#20372A', borderRadius: 10, padding: 3 }}>
        {([['cartoes', 'Cartões'], ['lista', 'Lista'], ['kanban', 'Kanban'], ['calendario', 'Calendário']] as const).map(([id, r]) => { const on = modo === id; return (
          <Pressable key={id} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={r} onPress={() => void setModo(id)} style={{ flex: 1, minHeight: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: on ? t.card : 'transparent' }}>
            <Text style={{ color: on ? (t.claro ? t.premium : t.primary) : t.muted, fontSize: 13, fontWeight: on ? '600' : '500' }}>{r}</Text>
          </Pressable>); })}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: t.border, backgroundColor: t.campo }}>
        <Ionicons name="search" size={18} color={t.muted} />
        <TextInput testID="os-busca" accessibilityLabel="Buscar: nº, cliente, equipamento, marca, modelo, série, técnico…" placeholder="Buscar cliente, nº ou equipamento" placeholderTextColor={t.muted} value={f.busca} onChangeText={(v) => set({ busca: v })} maxLength={300}
          style={[{ flex: 1, color: t.fg, fontSize: 15, height: 44 }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null]} />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        <Chip rotulo="Minhas O.S." ativo={f.minhas || meu} onPress={() => { if (!meu) set({ minhas: !f.minhas }); }} />
        {podeFin ? <Pressable testID="filtro-nao-recebidas" accessibilityRole="button" accessibilityState={{ selected: nrOn }} accessibilityLabel={`Não recebidas, ${cntNr.todas}`} onPress={() => void setNrSel(nrOn ? 'off' : 'todas')} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 40, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: nrOn ? '#EF4444' : '#DC262655', backgroundColor: nrOn ? '#EF4444' : '#DC26261A' }}>
          <Ionicons name="cash-outline" size={16} color={nrOn ? '#FFFFFF' : '#DC2626'} />
          <Text style={{ color: nrOn ? '#FFFFFF' : t.fg, fontWeight: '700', fontSize: 14 }}>Não recebidas</Text>
          <View style={{ minWidth: 24, paddingHorizontal: 6, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: nrOn ? 'rgba(255,255,255,0.28)' : '#DC262626' }}><Text style={{ color: nrOn ? '#FFFFFF' : t.fg, fontWeight: '800', fontSize: 12 }}>{cntNr.todas}</Text></View>
        </Pressable> : null}
        <Chip rotulo="Atrasadas" ativo={f.atrasadas} onPress={() => set({ atrasadas: !f.atrasadas })} />
        {mostraCobranca ? <Chip rotulo="Hora corrida" ativo={f.modalidade === 'hora_corrida'} onPress={() => set({ modalidade: f.modalidade === 'hora_corrida' ? null : 'hora_corrida' })} /> : null}
        {mostraCobranca ? <Chip rotulo="Valor fechado" ativo={f.modalidade === 'valor_fechado'} onPress={() => set({ modalidade: f.modalidade === 'valor_fechado' ? null : 'valor_fechado' })} /> : null}
        {([['hoje', 'Hoje'], ['7d', '7 dias'], ['30d', '30 dias']] as const).map(([id, r]) => <Chip key={id} rotulo={r} ativo={f.periodo === id} onPress={() => set({ periodo: f.periodo === id ? 'tudo' : id })} />)}
      </ScrollView>
      {usaAbas ? <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}><View style={{ flex: 1, maxWidth: 320 }}><Seletor rotulo="Ordenar por" opcoes={[{ id: 'recentes', rotulo: 'Mais recentes' }, { id: 'antigas', rotulo: 'Mais antigas' }, { id: 'atualizacao', rotulo: 'Última atualização' }, { id: 'prioridade', rotulo: 'Prioridade' }, { id: 'agendamento', rotulo: 'Data de agendamento' }, { id: 'cliente', rotulo: 'Nome do cliente' }]} valor={ordem} onChange={(v) => void setOrdem((v as string) || 'recentes')} testID="os-ordem" /></View>
        <Pressable testID="abrir-filtros" accessibilityRole="button" accessibilityLabel="Filtros avançados" onPress={() => { setRascFa(fa); setPainelFa(true); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 48, paddingHorizontal: 14, borderRadius: 10, borderWidth: 1, borderColor: nFa ? t.primary : t.border, backgroundColor: t.card }}>
          <Ionicons name="options-outline" size={18} color={t.fg} /><Text style={{ color: t.fg, fontWeight: '700' }}>Filtros</Text>{nFa ? <View style={{ minWidth: 20, height: 20, borderRadius: 10, backgroundColor: t.primary, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: t.onPrimary, fontSize: 12, fontWeight: '800' }}>{nFa}</Text></View> : null}
        </Pressable>
        {modoVis === 'cartoes' ? <Pressable testID="modo-selecao" accessibilityRole="button" onPress={() => (selecionando ? sair() : setSelecionando(true))} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 48, paddingHorizontal: 14, borderRadius: 10, borderWidth: 1, borderColor: selecionando ? t.primary : t.border, backgroundColor: t.card }}><Ionicons name="checkbox-outline" size={18} color={t.fg} /><Text style={{ color: t.fg, fontWeight: '700' }}>Selecionar</Text></Pressable> : null}
      </View> : null}
      {selecionando && modoVis === 'cartoes' ? <AcoesEmLoteOs itens={itensVis.filter((o) => sel.has(o.id))} nomeTec={nomeEq} onSair={sair} /> : null}
      <Modal transparent visible={painelFa} animationType="fade" onRequestClose={() => setPainelFa(false)}>
        <Pressable accessibilityLabel="Fechar filtros" onPress={() => setPainelFa(false)} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end', alignItems: 'center' }}>
          <Pressable style={{ width: '100%', maxWidth: 520, backgroundColor: t.card, borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: 16, paddingBottom: 24, borderWidth: 1, borderColor: t.border, gap: 10 }}>
            <Text style={{ color: t.fg, fontSize: 18, fontWeight: '700' }}>Filtros</Text>
            <Seletor rotulo="Responsável" opcoes={(eqp.data ?? []).filter((m) => m.ativo).map((m) => ({ id: m.user_id, rotulo: m.nome }))} valor={rascFa.resp} onChange={(v) => setRascFa((x) => ({ ...x, resp: (v as string) || null }))} testID="fa-resp" />
            {pode('financeiro.ver') ? <Seletor rotulo="Situação financeira" opcoes={Object.entries(ROTULO_STATUS_FIN).map(([id, rotulo]) => ({ id, rotulo }))} valor={rascFa.fin} onChange={(v) => setRascFa((x) => ({ ...x, fin: (v as string) || null }))} testID="fa-fin" /> : null}
            <Seletor rotulo="Pendências" opcoes={[{ id: 'atrasada', rotulo: 'Atendimento atrasado' }, { id: 'hora', rotulo: 'Hora técnica em andamento' }, { id: 'sem_resp', rotulo: 'Sem responsável' }]} valor={rascFa.pend} onChange={(v) => setRascFa((x) => ({ ...x, pend: (v as string) || null }))} testID="fa-pend" />
            <Campo rotulo="Cliente" value={rascFa.cliente} onChangeText={(v) => setRascFa((x) => ({ ...x, cliente: v }))} testID="fa-cliente" />
            <Campo rotulo="Equipamento" value={rascFa.equip} onChangeText={(v) => setRascFa((x) => ({ ...x, equip: v }))} testID="fa-equip" />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Botao titulo="Limpar filtros" variante="secundario" onPress={() => { setFa(FA0); setPainelFa(false); }} style={{ flex: 1 }} />
              <Botao titulo="Aplicar filtros" onPress={() => { setFa(rascFa); setPainelFa(false); }} style={{ flex: 1 }} testID="fa-aplicar" />
            </View>
          </Pressable>
        </Pressable>
      </Modal>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}><Seletor rotulo="Prioridade" opcoes={PRIO} valor={f.prioridade} onChange={(v) => set({ prioridade: (v as string) || null })} testID="filtro-prio" /></View>
        <View style={{ flex: 1 }}><Seletor rotulo="Tipo" opcoes={(tc.data?.tipos ?? []).map((x: any) => ({ id: x.id, rotulo: x.nome }))} valor={f.tipo} onChange={(v) => set({ tipo: (v as string) || null })} testID="filtro-tipo" /></View>
      </View>
      {temFiltro ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }} testID="filtros-ativos">
        {([[f.busca ? `Busca: ${f.busca}` : '', { busca: '' }], [f.prioridade ? `Prioridade: ${PRIO.find((x) => x.id === f.prioridade)?.rotulo ?? f.prioridade}` : '', { prioridade: null }], [f.tipo ? `Tipo: ${tc.data?.tipos?.find((x: any) => x.id === f.tipo)?.nome ?? ''}` : '', { tipo: null }], [f.modalidade ? ROTULO_MODALIDADE[f.modalidade] : '', { modalidade: null }], [f.atrasadas ? 'Atrasadas' : '', { atrasadas: false }], [f.minhas ? 'Minhas O.S.' : '', { minhas: false }], [f.periodo !== 'tudo' ? `Período: ${f.periodo}` : '', { periodo: 'tudo' }]] as [string, Partial<FiltrosKanban>][]).filter(([r]) => r).map(([r, p]) => <Chip key={r} rotulo={`${r} ✕`} ativo onPress={() => set(p)} />)}
        <Pressable accessibilityRole="button" onPress={() => { setF({ ...FILTROS0 }); setFa(FA0); }}><Text style={{ color: t.muted, fontWeight: '700' }}>Limpar filtros</Text></Pressable>
      </View> : null}
      {!online ? <View testID="aviso-offline" style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: t.border, backgroundColor: t.card }}><Ionicons name="cloud-offline-outline" size={16} color={t.muted} /><Texto muted style={{ fontSize: 13, flex: 1 }}>Você está sem conexão. Mostrando os dados salvos neste aparelho{q.dataUpdatedAt ? ` (atualizados em ${new Date(q.dataUpdatedAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })})` : ''}.</Texto></View> : null}
      {nrOn ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} testID="nr-subfiltros">{([['todas', 'Todas'], ['abertas', 'Abertas'], ['finalizadas', 'Finalizadas']] as const).map(([id, r]) => { const ativo = sub === id; return (
        <Pressable key={id} testID={`nr-sub-${id}`} accessibilityRole="tab" accessibilityState={{ selected: ativo }} accessibilityLabel={`${r}, ${cntNr[id]}`} onPress={() => void setNrSel(id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 14, borderRadius: 999, backgroundColor: ativo ? t.primary : t.card, borderWidth: 1, borderColor: ativo ? t.primary : t.border }}>
          <Text style={{ color: ativo ? t.onPrimary : t.fg, fontWeight: '700', fontSize: 14 }}>{r}</Text>
          <View style={{ minWidth: 24, paddingHorizontal: 6, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: ativo ? 'rgba(255,255,255,0.25)' : t.border }}><Text style={{ color: ativo ? t.onPrimary : t.fg, fontWeight: '800', fontSize: 12 }}>{cntNr[id]}</Text></View>
        </Pressable>); })}</ScrollView> : null}
      {tecnicosRapido.length >= 2 && pode('os.ver_todas') ? <View testID="os-tecnicos" style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Icone nome="UsersThree" tamanho={18} cor={t.muted} /><Text style={{ color: t.fg, fontWeight: '500', fontSize: 14 }}>Técnico responsável</Text></View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8, paddingRight: 8 }}>
          <Chip testID="tec-todos" rotulo="Todos" ativo={!fa.resp} onPress={() => { setFa((x) => ({ ...x, resp: null })); setRascFa((x) => ({ ...x, resp: null })); }} />
          {tecnicosRapido.map((m) => <Chip key={m.user_id} testID={`tec-${m.user_id}`} rotulo={m.rotulo} ativo={fa.resp === m.user_id} onPress={() => { setFa((x) => ({ ...x, resp: m.user_id })); setRascFa((x) => ({ ...x, resp: m.user_id })); }} />)}
        </ScrollView>
      </View> : null}
      {usaAbas && !nrOn && q.data?.length ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 20, paddingHorizontal: 2 }} style={{ borderBottomWidth: 1, borderBottomColor: t.border, flexGrow: 0 }} testID="os-abas">{ABAS.filter((a) => a.id !== 'prontas' || temInterna).map((a) => { const ativo = a.id === abaAtual.id; return (
        <Pressable key={a.id} testID={`aba-${a.id}`} accessibilityRole="tab" accessibilityState={{ selected: ativo }} accessibilityLabel={`${a.rotulo}, ${contagem[a.id]}`} onPress={() => setAba(a.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 42, borderBottomWidth: 2, borderBottomColor: ativo ? (t.claro ? t.premium : t.primary) : 'transparent', marginBottom: -1 }}>
          <Text style={{ color: ativo ? (t.claro ? t.premium : t.primary) : t.muted, fontWeight: ativo ? '600' : '500', fontSize: 14 }}>{a.rotulo}</Text>
          <View style={{ minWidth: 24, paddingHorizontal: 6, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: ativo ? (t.claro ? t.premium : t.primary) : (t.claro ? '#E9ECEA' : '#20372A') }}><Text style={{ color: ativo ? (t.claro ? '#FFFFFF' : t.onPrimary) : t.muted, fontWeight: '600', fontSize: 11 }}>{contagem[a.id]}</Text></View>
        </Pressable>); })}</ScrollView> : null}
      {q.isLoading ? <EsqueletoCartoesOs /> : q.error && !q.data ? <EstadoLista testID="os-erro" icone="alert-circle-outline" titulo="Não foi possível carregar as informações." texto="Tente novamente em instantes." acao="Tentar novamente" onAcao={() => q.refetch()} /> :
        !(q.data?.length) ? <EstadoLista testID="os-vazio" icone="clipboard-outline" titulo="Nenhuma ordem de serviço cadastrada" texto="Crie sua primeira ordem de serviço e comece a organizar seus atendimentos." acao="Nova ordem de serviço" onAcao={() => router.push('/os/nova')} /> :
        modoVis === 'kanban' ? <QuadroOs itens={itens} /> :
        modoVis === 'cartoes' ? (!itensVis.length ? (temFiltro ? <EstadoLista testID="os-sem-resultado" icone="search-outline" titulo="Nenhum resultado encontrado" texto="Tente alterar sua pesquisa ou remover os filtros selecionados." acao="Limpar filtros" onAcao={() => { setF({ ...FILTROS0 }); setFa(FA0); setAba('todas'); }} /> : nrOn ? <EstadoLista testID="os-vazio-nr" icone="checkmark-done-outline" titulo="Nenhuma O.S. não recebida" texto={sub === 'abertas' ? 'Não há O.S. abertas com valor a receber.' : sub === 'finalizadas' ? 'Todas as O.S. finalizadas já foram recebidas.' : 'Todas as ordens de serviço estão recebidas.'} /> : <EstadoLista testID="os-vazio-aba" icone={abaAtual.icone} titulo={abaAtual.vazioT} texto={abaAtual.vazioD} acao={abaAtual.id === 'todas' || abaAtual.id === 'aberta' ? 'Nova ordem de serviço' : 'Ver todas as O.S.'} onAcao={() => (abaAtual.id === 'todas' || abaAtual.id === 'aberta' ? router.push('/os/nova') : setAba('todas'))} />) : <View style={{ gap: 12, ...(L.desktop ? { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))' } as any : null) }}>{visiveis.map((o) => <Linha key={o.id} o={o} />)}</View>) :
        modoVis === 'lista' ? (!itensVis.length ? (temFiltro ? <EstadoLista testID="os-sem-resultado" icone="search-outline" titulo="Nenhum resultado encontrado" texto="Tente alterar sua pesquisa ou remover os filtros selecionados." acao="Limpar filtros" onAcao={() => { setF({ ...FILTROS0 }); setFa(FA0); setAba('todas'); }} /> : nrOn ? <EstadoLista testID="os-vazio-nr" icone="checkmark-done-outline" titulo="Nenhuma O.S. não recebida" texto={sub === 'abertas' ? 'Não há O.S. abertas com valor a receber.' : sub === 'finalizadas' ? 'Todas as O.S. finalizadas já foram recebidas.' : 'Todas as ordens de serviço estão recebidas.'} /> : <EstadoLista testID="os-vazio-aba" icone={abaAtual.icone} titulo={abaAtual.vazioT} texto={abaAtual.vazioD} acao={abaAtual.id === 'todas' || abaAtual.id === 'aberta' ? 'Nova ordem de serviço' : 'Ver todas as O.S.'} onAcao={() => (abaAtual.id === 'todas' || abaAtual.id === 'aberta' ? router.push('/os/nova') : setAba('todas'))} />) : (L.desktop ? <TabelaOs /> : <View style={{ gap: 8 }}>{visiveis.map((o) => <LinhaCompacta key={o.id} o={o} />)}</View>)) :
        (porDia.length ? porDia.map(([d, l]) => <View key={d} style={{ gap: 6 }}><Text style={{ color: t.muted, fontWeight: '800', textTransform: 'capitalize' }}>{d}</Text>{l.map((o) => <Linha key={o.id} o={o} />)}</View>) : <Texto muted>Nenhuma O.S. com data prevista.</Texto>)}
      {(modoVis === 'cartoes' || (modoVis === 'lista' && !L.desktop)) && itensVis.length > limite ? <Botao testID="carregar-mais" titulo={`Carregar mais (${itensVis.length - limite} restantes)`} variante="secundario" onPress={() => setLimite((n) => n + 30)} /> : null}
    </Tela>
  );
}
