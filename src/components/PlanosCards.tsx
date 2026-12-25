import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { supabase } from '../lib/supabase';
import { useTheme } from '../lib/useTheme';
import { formatBRL } from '../lib/money';

export type PlanoPub = { codigo: string; nome: string; preco_mensal: number; max_usuarios: number; max_fotos_os: number; recursos: string[]; preco_promo?: number | null };
export function usePlanosPublicos() {
  return useQuery({ queryKey: ['planos-publicos'], staleTime: 300_000, queryFn: async () => {
    const { data, error } = await supabase.rpc('planos_publicos'); if (error) throw error;
    return ((data ?? []) as any[]).filter((p) => ['pro', 'master'].includes(p.codigo)).map((p) => ({ ...p, preco_mensal: Number(p.preco_mensal), recursos: Array.isArray(p.recursos) ? p.recursos : [], preco_promo: p.preco_promo == null ? null : Number(p.preco_promo) })) as PlanoPub[];
  } });
}
const rotulo = (c: string) => (c === 'master' ? 'MASTER' : 'PRO');

// Comparativo PRO x MASTER: mesmas funcionalidades, muda só a capacidade (usuários e fotos por O.S.).
export function PlanosCards({ contratar, selecionado, onSelecionar, atual, rotuloPreco, promo }: { contratar?: boolean; promo?: Record<string, number>; selecionado?: string; onSelecionar?: (codigo: string) => void; atual?: string; rotuloPreco?: (p: PlanoPub) => string }) {
  const t = useTheme(); const q = usePlanosPublicos();
  if (q.isLoading || !q.data?.length) return null;
  return (
    <View testID="planos-cards" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
      {[...q.data].sort((x, y) => (y.codigo === 'master' ? 1 : 0) - (x.codigo === 'master' ? 1 : 0)).map((p) => {
        const sel = selecionado === p.codigo; const master = p.codigo === 'master'; const cor = master ? '#7C3AED' : '#16A34A';
        const Corpo = (
          <View style={{ gap: 10 }}>
            <View style={{ width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: cor + '1F' }}><MaterialCommunityIcons name={master ? 'crown-outline' : 'flash-outline'} size={26} color={cor} /></View>
            <Text style={{ color: t.fg, fontSize: 22, fontWeight: '800' }}>{rotulo(p.codigo)}{atual === p.codigo ? '  · plano atual' : ''}</Text>
            <Text testID={`plano-preco-${p.codigo}`} style={{ color: t.fg, fontSize: 28, fontWeight: '800' }}>{formatBRL(promo?.[p.codigo] ?? p.preco_mensal)}</Text>
            <Text style={{ color: t.muted }}>{promo?.[p.codigo] != null ? `no 1º mês com o cupom · depois ${formatBRL(p.preco_mensal)}/mês` : rotuloPreco ? rotuloPreco(p) : 'Por mês'}</Text>
            <View style={{ height: 1, backgroundColor: t.border }} />
            {p.recursos.map((r) => <View key={r} style={{ flexDirection: 'row', gap: 8 }}><MaterialCommunityIcons name="check" size={18} color="#16A34A" /><Text style={{ color: t.fg, flex: 1 }}>{r}</Text></View>)}
            {contratar ? <Pressable accessibilityRole="button" testID={`contratar-${p.codigo}`} onPress={() => router.push(`/contratar?plano=${p.codigo}` as any)} style={{ marginTop: 6, minHeight: 48, borderRadius: 12, backgroundColor: t.primary, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: t.onPrimary, fontWeight: '800', fontSize: 15 }}>CONTRATAR AGORA</Text></Pressable> : null}
          </View>);
        const estilo = { flexGrow: 1, flexBasis: 240, minWidth: 220, borderRadius: 18, borderWidth: sel ? 2 : 1, borderColor: sel ? cor : t.border, backgroundColor: t.card, padding: 16 } as const;
        return onSelecionar
          ? <Pressable key={p.codigo} accessibilityRole="button" accessibilityLabel={`Escolher plano ${rotulo(p.codigo)}`} testID={`escolher-${p.codigo}`} onPress={() => onSelecionar(p.codigo)} style={estilo}>{Corpo}</Pressable>
          : <View key={p.codigo} testID={`plano-${p.codigo}`} style={estilo}>{Corpo}</View>;
      })}
    </View>
  );
}
