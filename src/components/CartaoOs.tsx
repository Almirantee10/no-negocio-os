import React from 'react';
import { Platform, Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../lib/useTheme';
import { corStatus } from '../lib/statusCor';
import { ROTULO_STATUS, type StatusOs } from '../lib/os';
import { formatBRL } from '../lib/money';
import { Texto } from './ui';

// Cartão individual da O.S.: faixa lateral e etiqueta na cor do status (sempre com texto), cliente em destaque, valor ao fim; o cartão inteiro abre a O.S.
export function CartaoOs({ o, tecnico, atrasada, onPress }: { o: any; tecnico?: string | null; atrasada?: boolean; onPress: () => void }) {
  const t = useTheme(); const c = corStatus(o.status);
  const equip = o.equipamentos?.nome; const tipo = o.tipos_atendimento?.nome;
  const sub = [equip, tipo].filter(Boolean).join(' · ') || (o.descricao ? String(o.descricao).slice(0, 70) : '');
  const data = o.criado_em ? new Date(o.criado_em).toLocaleDateString('pt-BR') : null;
  const rodando = !!o.iniciado_em && !o.encerrado_em && !o.pausado_em && o.modo_horas === 'automatico' && o.status !== 'concluida' && o.status !== 'cancelada';
  return (
    <Pressable testID={`os-card-${o.numero}`} accessibilityRole="button" accessibilityLabel={`O.S. ${o.numero}, ${o.clientes?.nome ?? ''}, ${ROTULO_STATUS[o.status as StatusOs] ?? o.status}`} onPress={onPress}
      style={({ pressed }: any) => [{ flexDirection: 'row', backgroundColor: t.card, borderRadius: 14, borderWidth: 1, borderColor: t.border, overflow: 'hidden', opacity: pressed ? 0.92 : 1, transform: [{ scale: pressed ? 0.99 : 1 }] }, Platform.OS === 'web' ? ({ cursor: 'pointer', transitionProperty: 'transform, opacity', transitionDuration: '120ms' } as any) : null]}>
      <View style={{ width: 5, backgroundColor: c.cor }} />
      <View style={{ flex: 1, padding: 14, gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <Texto muted style={{ fontSize: 13 }}>O.S. #{String(o.numero).padStart(5, '0')}</Texto>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: c.fundo, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }} testID={`os-status-${o.numero}`}>
            <Ionicons name={c.icone as any} size={14} color={c.cor} /><Texto style={{ color: c.cor, fontWeight: '700', fontSize: 13 }}>{ROTULO_STATUS[o.status as StatusOs] ?? o.status}</Texto>
          </View>
        </View>
        <Texto style={{ fontWeight: '800', fontSize: 18 }}>{o.clientes?.nome}</Texto>
        {sub ? <Texto muted>{sub}</Texto> : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
          {tecnico ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Ionicons name="person-outline" size={14} color={t.muted} /><Texto muted style={{ fontSize: 13 }}>{tecnico}</Texto></View> : null}
          {data ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Ionicons name="calendar-outline" size={14} color={t.muted} /><Texto muted style={{ fontSize: 13 }}>{data}</Texto></View> : null}
        </View>
        <View style={{ height: 1, backgroundColor: t.border, marginVertical: 2 }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flex: 1, gap: 2 }}>
            {rodando ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#16A34A' }} /><Texto muted style={{ fontSize: 13 }}>Cronômetro ativo</Texto></View> : null}
            {atrasada ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#DC2626' }} /><Texto style={{ fontSize: 13, color: '#DC2626', fontWeight: '700' }}>Atrasada</Texto></View> : null}
            {o.total != null ? <Texto style={{ fontWeight: '800', fontSize: 18 }}>{formatBRL(Number(o.total))}</Texto> : null}
          </View>
          <Ionicons name="chevron-forward" size={20} color={t.muted} />
        </View>
      </View>
    </Pressable>
  );
}
