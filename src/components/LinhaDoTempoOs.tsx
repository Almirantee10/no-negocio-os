import React from 'react';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../lib/useTheme';
import { ROTULO_STATUS, type StatusOs } from '../lib/os';
import { corStatus } from '../lib/statusCor';
import { useNomesEquipe } from '../lib/queries/equipe';

type Ev = { chave: string; em: string; icone: string; cor?: string; titulo: string; detalhe?: string | null; quem?: string | null };
const PRIO: Record<string, string> = { baixa: 'Baixa', normal: 'Normal', alta: 'Alta', urgente: 'Urgente' };
const fmt = (iso: string) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

// Histórico em linha do tempo: mudanças de status, prioridade e responsável, com data, usuário, valor anterior e novo.
export function LinhaDoTempoOs({ historico, alteracoes }: { historico: any[]; alteracoes: any[] }) {
  const t = useTheme(); const nome = useNomesEquipe();
  const evs: Ev[] = [
    ...historico.map((h): Ev => ({ chave: `h${h.id}`, em: h.em, icone: 'swap-horizontal-outline', cor: corStatus(h.para_status).cor, quem: nome(h.user_id),
      titulo: h.de_status ? `Status: ${ROTULO_STATUS[h.de_status as StatusOs] ?? h.de_status} → ${ROTULO_STATUS[h.para_status as StatusOs] ?? h.para_status}` : `Status: ${ROTULO_STATUS[h.para_status as StatusOs] ?? h.para_status}`, detalhe: h.nota })),
    ...alteracoes.filter((a) => a.campo === 'prioridade' || a.campo === 'responsavel').map((a): Ev => ({ chave: `a${a.id}`, em: a.em, icone: a.campo === 'prioridade' ? 'flag-outline' : 'people-outline', quem: nome(a.user_id),
      titulo: a.campo === 'prioridade' ? `Prioridade: ${PRIO[a.antes ?? ''] ?? a.antes ?? '—'} → ${PRIO[a.depois ?? ''] ?? a.depois ?? '—'}` : `Responsável: ${nome(a.antes) ?? 'sem responsável'} → ${nome(a.depois) ?? 'sem responsável'}` })),
  ].sort((a, b) => new Date(b.em).getTime() - new Date(a.em).getTime());
  if (!evs.length) return <Text style={{ color: t.muted }}>Nenhuma movimentação registrada.</Text>;
  return (
    <View style={{ gap: 0 }}>
      {evs.map((e, i) => (
        <View key={e.chave} style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ alignItems: 'center', width: 28 }}>
            <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: t.card, borderWidth: 1, borderColor: t.border, alignItems: 'center', justifyContent: 'center' }}><Ionicons name={e.icone as any} size={14} color={e.cor ?? t.muted} /></View>
            {i < evs.length - 1 ? <View style={{ flex: 1, width: 1, backgroundColor: t.border }} /> : null}
          </View>
          <View style={{ flex: 1, paddingBottom: 14, gap: 2 }}>
            <Text style={{ color: t.fg, fontWeight: '700', fontSize: 14 }}>{e.titulo}</Text>
            {e.detalhe ? <Text style={{ color: t.muted, fontSize: 13 }}>{e.detalhe}</Text> : null}
            <Text style={{ color: t.muted, fontSize: 12 }}>{fmt(e.em)}{e.quem ? ` · ${e.quem}` : ''}</Text>
          </View>
        </View>))}
    </View>
  );
}
