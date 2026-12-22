import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSessao } from '../../src/lib/queries/sessao';
import { useTheme } from '../../src/lib/useTheme';
import { useMenu } from '../../src/lib/useMenu';
import { SeletorTema } from '../../src/components/SeletorTema';
import { Tela, Texto, Titulo } from '../../src/components/ui';

export default function Mais() {
  const t = useTheme(); const { empresa, sair } = useSessao(); const { grupos } = useMenu();
  return (
    <Tela>
      <Titulo>Mais</Titulo><Texto muted>{empresa?.nome}</Texto>
      <SeletorTema />
      {grupos.map((g) => (
        <View key={g.categoria} style={{ gap: 6 }}>
          <Text style={{ color: t.muted, fontSize: 12, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase', marginTop: 8 }}>{g.categoria}</Text>
          <View style={{ borderRadius: 14, borderWidth: 1, borderColor: t.border, overflow: 'hidden' }}>
            {g.itens.map((i, n) => (
              <Pressable key={i.id} accessibilityRole="button" accessibilityLabel={i.nome} onPress={() => (i.acao === 'sair' ? sair() : i.rota && router.push(i.rota as any))}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, minHeight: 52, borderTopWidth: n ? 1 : 0, borderTopColor: t.border }}>
                <Ionicons name={i.icone as any} size={22} color={i.acao === 'sair' ? t.danger : t.primary} />
                <Text style={{ flex: 1, color: i.acao === 'sair' ? t.danger : t.fg, fontSize: 16, fontWeight: '600' }}>{i.nome}</Text>
              </Pressable>))}
          </View>
        </View>))}
    </Tela>
  );
}
