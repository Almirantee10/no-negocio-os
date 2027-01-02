import React from 'react';
import { ScrollView, View } from 'react-native';
import { Slot, router, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../src/lib/useTheme';
import { Chip, Texto } from '../../src/components/ui';

export const ABAS_AUTO = [
  { id: 'inicio', rotulo: 'Início', rota: '/auto' }, { id: 'clientes', rotulo: 'Clientes', rota: '/auto/clientes' }, { id: 'veiculos', rotulo: 'Veículos', rota: '/auto/veiculos' },
  { id: 'servicos', rotulo: 'Serviços', rota: '/auto/servicos' }, { id: 'pecas', rotulo: 'Peças', rota: '/auto/pecas' }, { id: 'configuracoes', rotulo: 'Configurações', rota: '/auto/configuracoes' },
];
// Ambiente do NO NEGÓCIO Automotivo: menu próprio (o acesso é decidido pelo servidor; aqui só a navegação).
export default function AutoLayout() {
  const t = useTheme(); const ins = useSafeAreaInsets(); const path = usePathname();
  const ativa = ABAS_AUTO.find((a) => a.rota !== '/auto' && path.startsWith(a.rota))?.id ?? 'inicio';
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <View style={{ paddingTop: ins.top + 8, paddingHorizontal: 16, paddingBottom: 8, backgroundColor: '#14251C', gap: 8 }}>
        <Texto style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 18 }}>NO NEGÓCIO Automotivo</Texto>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }} testID="auto-menu">
          {ABAS_AUTO.map((a) => <Chip key={a.id} rotulo={a.rotulo} ativo={ativa === a.id} onPress={() => router.push(a.rota as any)} testID={`auto-aba-${a.id}`} />)}
        </ScrollView>
      </View>
      <View style={{ flex: 1 }}><Slot /></View>
    </View>
  );
}
