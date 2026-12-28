import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CATEGORIAS_URBANAS } from '../lib/catalogoUrbano';
import { useTheme } from '../lib/useTheme';

// "Quais serviços sua empresa oferece?": uma ou várias categorias principais do segmento urbano (cartões compactos, indicador claro de seleção).
export function SeletorCategoriasUrbanas({ valor, onChange }: { valor: string[]; onChange: (v: string[]) => void }) {
  const t = useTheme();
  return (
    <View style={{ gap: 8 }} testID="categorias-urbanas">
      {CATEGORIAS_URBANAS.map((c) => {
        const on = valor.includes(c.nome);
        return (
          <Pressable key={c.nome} testID={`cat-urb-${c.nome}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={c.nome}
            onPress={() => onChange(on ? valor.filter((x) => x !== c.nome) : [...valor, c.nome])}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 14, borderWidth: on ? 2 : 1, borderColor: on ? c.cor : t.border, backgroundColor: on ? c.cor + '1F' : t.card, minHeight: 56 }}>
            <View style={{ width: 40, height: 40, borderRadius: 10, backgroundColor: c.cor + '26', alignItems: 'center', justifyContent: 'center' }}><Ionicons name={c.icone as any} size={22} color={c.cor} /></View>
            <View style={{ flex: 1 }}><Text style={{ color: t.fg, fontWeight: '800', fontSize: 16 }}>{c.nome}</Text><Text style={{ color: t.muted, fontSize: 13 }}>{c.descricao}</Text></View>
            <Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={26} color={on ? c.cor : t.muted} />
          </Pressable>);
      })}
    </View>
  );
}
