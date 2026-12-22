import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../lib/useTheme';
import { TIPOS_NEGOCIO, alternar, type TipoNegocio } from '../lib/tiposNegocio';

// Cartões de escolha do tipo de negócio (múltipla escolha).
export function SeletorTipoNegocio({ valor, onChange }: { valor: TipoNegocio[]; onChange: (v: TipoNegocio[]) => void }) {
  const t = useTheme();
  return (
    <View style={{ gap: 10 }} testID="seletor-tipo-negocio">
      {TIPOS_NEGOCIO.map((x) => { const sel = valor.includes(x.id); return (
        <Pressable key={x.id} accessibilityRole="checkbox" accessibilityState={{ checked: sel }} aria-checked={sel} accessibilityLabel={x.nome} testID={`tipo-${x.id}`} onPress={() => onChange(alternar(valor, x.id))}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, borderWidth: 2, borderColor: sel ? t.primary : t.border, backgroundColor: t.card }}>
          <Ionicons name={x.icone as any} size={28} color={sel ? t.primary : t.muted} />
          <View style={{ flex: 1 }}><Text style={{ color: t.fg, fontWeight: '800', fontSize: 16 }}>{x.nome}</Text><Text style={{ color: t.muted, fontSize: 13 }}>{x.descricao}</Text></View>
          <Ionicons name={sel ? 'checkmark-circle' : 'ellipse-outline'} size={26} color={sel ? t.primary : t.muted} />
        </Pressable>); })}
    </View>
  );
}
