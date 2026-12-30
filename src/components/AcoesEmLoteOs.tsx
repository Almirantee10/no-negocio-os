import React, { useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../lib/useTheme';
import { useSessao } from '../lib/queries/sessao';
import { useOsMutations, useMoverOs } from '../lib/queries/os';
import { useEquipe } from '../lib/queries/equipe';
import { COLUNAS } from '../lib/kanban';
import { ROTULO_STATUS, type StatusOs } from '../lib/os';

type Acao = { tipo: 'prioridade' | 'responsavel' | 'status'; valor: string; rotulo: string };
const PRIO = [['baixa', 'Baixa'], ['normal', 'Normal'], ['alta', 'Alta'], ['urgente', 'Urgente']];
const csv = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;

// Barra de ações em lote: valida e executa O.S. por O.S. (mesmas regras do menu individual), pede confirmação e informa o resultado de cada uma. Não finaliza em lote.
export function AcoesEmLoteOs({ itens, nomeTec, onSair }: { itens: any[]; nomeTec: (id?: string | null) => string | null; onSair: () => void }) {
  const t = useTheme(); const { pode } = useSessao() as any; const mut = useOsMutations(); const mover = useMoverOs(); const equipe = useEquipe();
  const [painel, setPainel] = useState<null | 'prioridade' | 'responsavel' | 'status'>(null); const [conf, setConf] = useState<Acao | null>(null); const [busy, setBusy] = useState(false); const [res, setRes] = useState<string[] | null>(null);
  const editaveis = itens.filter((o) => o.status !== 'concluida' && o.status !== 'cancelada');
  const podeEditar = pode('os.editar');
  async function executar(a: Acao) {
    setBusy(true); const falhas: string[] = []; let ok = 0;
    for (const o of editaveis) {
      const n = String(o.numero).padStart(6, '0');
      try {
        if (a.tipo === 'status') {
          if (o.tipo_negocio === 'interna') { falhas.push(`#${n}: status da assistência é calculado pelo andamento.`); continue; }
          const r = await mover.mutateAsync({ id: o.id, coluna: a.valor }); if (r.ok) ok++; else falhas.push(`#${n}: ${r.erro ?? 'não permitido'}`);
        } else { await mut.atualizar.mutateAsync({ id: o.id, campos: a.tipo === 'prioridade' ? { prioridade: a.valor } : { tecnico_id: a.valor } }); ok++; }
      } catch (e: any) { falhas.push(`#${n}: ${e?.message ?? 'falhou'}`); }
    }
    setBusy(false); setConf(null); setPainel(null);
    setRes([`${ok} de ${editaveis.length} O.S. atualizadas${itens.length > editaveis.length ? ` (${itens.length - editaveis.length} finalizadas/canceladas ignoradas)` : ''}.`, ...falhas]);
  }
  function exportar() {
    const linhas = [['Número', 'Cliente', 'Equipamento', 'Tipo', 'Status', 'Prioridade', 'Responsável', 'Criada em', 'Previsto']].concat(itens.map((o) => [String(o.numero), o.clientes?.nome ?? '', o.equipamentos?.nome ?? '', o.tipos_atendimento?.nome ?? '', ROTULO_STATUS[o.status as StatusOs] ?? o.status, o.prioridade ?? '', nomeTec(o.tecnico_id) ?? '', o.criado_em ?? '', o.previsto_em ?? '']));
    const texto = '\ufeff' + linhas.map((l) => l.map(csv).join(';')).join('\n');
    if (Platform.OS === 'web' && typeof document !== 'undefined') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([texto], { type: 'text/csv;charset=utf-8' })); a.download = 'ordens-de-servico.csv'; a.click(); setRes([`${itens.length} O.S. exportadas.`]); }
    else setRes(['A exportação está disponível na versão para computador.']);
  }
  const B = ({ icone, rotulo, onPress, id }: { icone: string; rotulo: string; onPress: () => void; id: string }) => (
    <Pressable testID={id} accessibilityRole="button" accessibilityLabel={rotulo} onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: t.border, backgroundColor: t.card }}><Ionicons name={icone as any} size={16} color={t.fg} /><Text style={{ color: t.fg, fontWeight: '700', fontSize: 13 }}>{rotulo}</Text></Pressable>);
  const opcoes: [string, string][] = painel === 'prioridade' ? (PRIO as [string, string][]) : painel === 'status' ? COLUNAS.filter((c) => c.id !== 'finalizadas' && c.id !== 'canceladas').map((c) => [c.id, c.rotulo] as [string, string]) : (equipe.data ?? []).filter((m) => m.ativo).map((m) => [m.user_id, m.nome] as [string, string]);
  return (
    <View testID="barra-lote" style={{ gap: 8, padding: 10, borderRadius: 12, borderWidth: 1, borderColor: t.primary, backgroundColor: t.card }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ color: t.fg, fontWeight: '800', flex: 1 }}>{itens.length} selecionada{itens.length === 1 ? '' : 's'}</Text>
        <Pressable accessibilityRole="button" onPress={onSair} style={{ minHeight: 40, justifyContent: 'center' }}><Text style={{ color: t.muted, fontWeight: '700' }}>Sair da seleção</Text></Pressable>
      </View>
      {itens.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {podeEditar ? <B id="lote-prioridade" icone="flag-outline" rotulo="Prioridade" onPress={() => setPainel('prioridade')} /> : null}
        {podeEditar ? <B id="lote-responsavel" icone="people-outline" rotulo="Responsável" onPress={() => setPainel('responsavel')} /> : null}
        {podeEditar ? <B id="lote-status" icone="sync-outline" rotulo="Status" onPress={() => setPainel('status')} /> : null}
        <B id="lote-exportar" icone="download-outline" rotulo="Exportar" onPress={exportar} />
      </View> : <Text style={{ color: t.muted, fontSize: 13 }}>Toque nos cartões para selecionar.</Text>}
      {res ? <View accessibilityLiveRegion="polite" style={{ gap: 2 }}>{res.map((r, i) => <Text key={i} style={{ color: i === 0 ? t.primary : t.danger, fontSize: 13, fontWeight: i === 0 ? '700' : '500' }}>{r}</Text>)}</View> : null}
      <Modal transparent visible={!!painel || !!conf} animationType="fade" onRequestClose={() => { setPainel(null); setConf(null); }}>
        <Pressable onPress={() => { if (!busy) { setPainel(null); setConf(null); } }} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end', alignItems: 'center' }}>
          <Pressable style={{ width: '100%', maxWidth: 520, backgroundColor: t.card, borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: 16, paddingBottom: 24, borderWidth: 1, borderColor: t.border, maxHeight: '92%' }}>
            <ScrollView contentContainerStyle={{ gap: 4 }}>
            {conf ? (
              <View style={{ gap: 10 }}>
                <Text style={{ color: t.fg, fontSize: 17, fontWeight: '800' }}>Confirmar alteração em lote?</Text>
                <Text style={{ color: t.muted, fontSize: 14 }}>{conf.rotulo} em {editaveis.length} O.S. As regras de cada O.S. serão validadas individualmente; finalizadas e canceladas são ignoradas.</Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Pressable accessibilityRole="button" disabled={busy} onPress={() => setConf(null)} style={{ flex: 1, minHeight: 44, borderRadius: 10, borderWidth: 1, borderColor: t.border, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: t.fg, fontWeight: '700' }}>Voltar</Text></Pressable>
                  <Pressable testID="lote-confirmar" accessibilityRole="button" disabled={busy} onPress={() => void executar(conf)} style={{ flex: 1, minHeight: 44, borderRadius: 10, backgroundColor: t.primary, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: t.onPrimary, fontWeight: '800' }}>{busy ? 'Aplicando…' : 'Confirmar'}</Text></Pressable>
                </View>
              </View>
            ) : (
              <>
                <Text style={{ color: t.fg, fontSize: 17, fontWeight: '800', marginBottom: 6 }}>{painel === 'prioridade' ? 'Alterar prioridade' : painel === 'status' ? 'Alterar status' : 'Alterar responsável'}</Text>
                {opcoes.map(([id, r]) => <Pressable key={id} accessibilityRole="button" onPress={() => setConf({ tipo: painel!, valor: id, rotulo: `${painel === 'prioridade' ? 'Prioridade' : painel === 'status' ? 'Status' : 'Responsável'}: ${r}` })} style={{ minHeight: 46, justifyContent: 'center' }}><Text style={{ color: t.fg, fontSize: 16 }}>{r}</Text></Pressable>)}
              </>)}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}
