import { useNomesEquipe } from '../lib/queries/equipe';
import React, { useMemo, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { corColuna, corStatus } from '../lib/statusCor';
import { useTheme } from '../lib/useTheme';
import { useSessao } from '../lib/queries/sessao';
import { useMoverOs, type OsKanban } from '../lib/queries/os';
import { IDS_AUTOMATICAS, ROTULO_MODALIDADE, ROTULO_STATUS_FIN, atrasada, colunaDaOs, mensagemMover, ordemColunas, type ColunaId } from '../lib/kanban';
import { formatDuracaoCurta, horasEfetivasSeg } from '../lib/fluxo';
import { formatBRL } from '../lib/money';
import { Erro, Sucesso } from './ui';
import { colunaVisivel, rotuloColuna } from '../lib/recursos';
import { tiposDaEmpresa } from '../lib/tiposNegocio';

const LARG = 276;
const web = Platform.OS === 'web';
const dia = (iso: string) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

function Cartao({ o, onMenu, onDrag }: { o: OsKanban; onMenu: () => void; onDrag?: (id: string | null) => void }) {
  const t = useTheme(); const nomeTec = useNomesEquipe(); const { session } = useSessao() as any; const atraso = atrasada(o.previsto_em, o.status); const horas = o.modalidade === 'hora_corrida' && o.modo_horas !== 'sem' ? horasEfetivasSeg(o as any, Date.now()) : null;
  const Raiz: any = web ? View : Pressable;
  const propsRaiz = web ? { testID: `cartao-${o.numero}`, accessibilityLabel: `O.S. ${o.numero}` } : { testID: `cartao-${o.numero}`, accessibilityRole: 'button', accessibilityLabel: `O.S. ${o.numero}`, onPress: () => router.push(`/os/${o.id}`), onLongPress: onMenu, delayLongPress: 350 };
  const botaoMenu = <Pressable accessibilityRole="button" accessibilityLabel={`Mover O.S. ${o.numero}`} testID={`menu-${o.numero}`} onPress={onMenu} hitSlop={10}><Ionicons name="ellipsis-horizontal" size={20} color={t.muted} /></Pressable>;
  const corpo = (
    <Raiz {...propsRaiz} style={{ padding: 10, paddingLeft: 12, borderRadius: 12, borderWidth: 1, borderLeftWidth: 5, borderColor: t.border, borderLeftColor: corStatus(o.status).cor, backgroundColor: t.bg === '#FFFFFF' ? '#FFFFFF' : t.card, gap: 3, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Text style={{ color: t.fg, fontWeight: '800', flex: 1 }} numberOfLines={1}>#{o.numero} · {o.clientes?.nome ?? '—'}</Text>
        {web ? React.createElement('div', { onClick: (e: any) => e.stopPropagation() }, botaoMenu) : botaoMenu}
      </View>
      {o.descricao ? <Text style={{ color: t.fg, fontSize: 12 }} numberOfLines={1}>{o.descricao}</Text> : null}
      {o.tipos_atendimento?.nome ? <Text style={{ color: t.muted, fontSize: 12 }} numberOfLines={1}>{o.tipos_atendimento.nome}{o.equipamentos?.nome ? ` · ${o.equipamentos.nome}` : ''}</Text> : o.equipamentos?.nome ? <Text style={{ color: t.muted, fontSize: 12 }} numberOfLines={1}>{o.equipamentos.nome}</Text> : null}
      <Text style={{ color: t.muted, fontSize: 12 }}>{o.tecnico_id === session?.user?.id ? 'Técnico: você' : nomeTec(o.tecnico_id) ? `Técnico: ${nomeTec(o.tecnico_id)}` : 'Sem técnico'} · {ROTULO_MODALIDADE[o.modalidade]}{o.prioridade && o.prioridade !== 'normal' ? ` · ${o.prioridade}` : ''}</Text>
      {o.status_fin ? <Text testID={`fin-${o.numero}`} style={{ color: o.status_fin === 'vencido' ? t.danger : o.status_fin === 'recebido' ? t.primary : t.muted, fontSize: 12, fontWeight: '700' }}>Financeiro: {ROTULO_STATUS_FIN[o.status_fin] ?? o.status_fin}</Text> : null}
      {o.previsto_em ? <Text style={{ color: atraso ? t.danger : t.muted, fontSize: 12, fontWeight: atraso ? '800' : '400' }}>{atraso ? 'ATRASADA · ' : 'Previsto '}{dia(o.previsto_em)}</Text> : null}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {horas ? <Text style={{ color: t.fg, fontSize: 12 }}>⏱ {formatDuracaoCurta(horas)}</Text> : <View />}
        {o.total !== null ? <Text style={{ color: t.fg, fontWeight: '700', fontSize: 13 }}>{formatBRL(o.total)}</Text> : null}
      </View>
    </Raiz>);
  if (!web) return corpo;
  return React.createElement('div', { draggable: true, onClick: () => router.push(`/os/${o.id}`), onDragStart: (e: any) => { e.dataTransfer.setData('text/plain', o.id); e.dataTransfer.effectAllowed = 'move'; onDrag?.(o.id); }, onDragEnd: () => onDrag?.(null), style: { cursor: 'grab' } }, corpo);
}

export function QuadroOs({ itens }: { itens: OsKanban[] }) {
  const { empresa } = useSessao() as any; const tiposEmp = tiposDaEmpresa(empresa); const COLS = ordemColunas(tiposEmp.length === 1 && tiposEmp[0] === 'interna', tiposEmp.includes('interna')).filter((c) => colunaVisivel(c.id, tiposEmp) || itens.some((o) => colunaDaOs(o) === c.id)).map((c) => ({ ...c, rotulo: rotuloColuna(c.id, c.rotulo, tiposEmp) }));
  const t = useTheme(); const mover = useMoverOs(); const [menu, setMenu] = useState<OsKanban | null>(null); const [msg, setMsg] = useState<{ tipo: string; texto: string } | null>(null); const [sobre, setSobre] = useState<string | null>(null);
  const porColuna = useMemo(() => { const m = Object.fromEntries(COLS.map((c) => [c.id, [] as OsKanban[]])) as Record<ColunaId, OsKanban[]>; for (const o of itens) (m[colunaDaOs(o)] ??= []).push(o); return m; }, [itens, COLS.length]);
  async function mandar(id: string, coluna: ColunaId) {
    const o = itens.find((x) => x.id === id); if (!o || colunaDaOs(o) === coluna) return; setMenu(null);
    if (IDS_AUTOMATICAS.includes(coluna)) { setMsg({ tipo: 'erro', texto: 'Esta coluna avança sozinha conforme o diagnóstico, o orçamento, os testes e a retirada. Abra a O.S. para registrar a próxima etapa.' }); return; }
    try { const r = mensagemMover(await mover.mutateAsync({ id, coluna })); setMsg(r); if (r.tipo === 'finalizar') setTimeout(() => router.push(`/os/${id}`), 900); } catch (e: any) { setMsg({ tipo: 'erro', texto: e.message }); }
  }
  return (
    <View style={{ gap: 8 }}>
      {msg ? (msg.tipo === 'ok' ? <Sucesso mensagem={msg.texto} /> : <Erro mensagem={msg.texto} />) : null}
      <ScrollView horizontal testID="quadro" showsHorizontalScrollIndicator contentContainerStyle={{ gap: 10, paddingBottom: 12 }} snapToInterval={Platform.OS === 'web' ? undefined : LARG + 10} decelerationRate="fast">
        {COLS.map((c) => { const l = porColuna[c.id]; const soma = l.some((o) => o.total !== null) ? l.reduce((a, o) => a + (o.total ?? 0), 0) : null;
          const coluna = (
            <View key={c.id} testID={`coluna-${c.id}`} style={{ width: LARG, borderWidth: 1.5, padding: 8, gap: 8, alignSelf: 'stretch', minHeight: 140, backgroundColor: sobre === c.id ? corColuna(c.id).cor + '33' : corColuna(c.id).cor + (t.bg === '#FFFFFF' ? '12' : '22'), borderColor: sobre === c.id ? corColuna(c.id).cor : corColuna(c.id).cor + '40', borderRadius: 18 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 6, paddingVertical: 4 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: corColuna(c.id).cor }} /><Text style={{ color: corColuna(c.id).cor, fontWeight: '800', fontSize: 15 }} numberOfLines={1}>{c.rotulo}</Text></View>
                <Text testID={`contagem-${c.id}`} style={{ color: corColuna(c.id).cor, fontWeight: '800' }}>{l.length}{soma !== null ? ` · ${formatBRL(soma)}` : ''}</Text>
              </View>
              {l.length ? l.map((o) => <Cartao key={o.id} o={o} onMenu={() => setMenu(o)} />) : <Text style={{ color: t.muted, fontSize: 12, textAlign: 'center', paddingVertical: 14 }}>Nenhuma O.S.</Text>}
            </View>);
          return web ? React.createElement('div', { key: c.id, onDragOver: (e: any) => { e.preventDefault(); setSobre(c.id); }, onDragLeave: () => setSobre((s) => (s === c.id ? null : s)), onDrop: (e: any) => { e.preventDefault(); setSobre(null); const id = e.dataTransfer.getData('text/plain'); if (id) void mandar(id, c.id); } }, coluna) : coluna; })}
      </ScrollView>
      <Modal visible={!!menu} transparent animationType="fade" onRequestClose={() => setMenu(null)}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }} onPress={() => setMenu(null)}>
          <Pressable testID="menu-mover" style={{ backgroundColor: t.bg, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16, gap: 4, maxHeight: '80%' }} onPress={() => {}}>
            <Text style={{ color: t.fg, fontWeight: '800', fontSize: 16, marginBottom: 6 }}>Mover O.S. #{menu?.numero} para…</Text>
            <ScrollView>{COLS.filter((c) => !IDS_AUTOMATICAS.includes(c.id)).map((c) => { const atual = menu ? colunaDaOs(menu) === c.id : false; return (
              <Pressable key={c.id} testID={`mover-${c.id}`} accessibilityRole="button" accessibilityLabel={c.rotulo} disabled={atual} onPress={() => menu && mandar(menu.id, c.id)} style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 8, opacity: atual ? 0.4 : 1, borderTopWidth: 1, borderTopColor: t.border }}>
                <Text style={{ color: t.fg, fontSize: 16, fontWeight: '600' }}>{c.rotulo}{atual ? ' (atual)' : ''}</Text></Pressable>); })}
              <Pressable accessibilityRole="button" onPress={() => menu && (setMenu(null), router.push(`/os/${menu.id}`))} style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 8, borderTopWidth: 1, borderTopColor: t.border }}><Text style={{ color: t.primary, fontSize: 16, fontWeight: '700' }}>Abrir O.S.</Text></Pressable>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}
