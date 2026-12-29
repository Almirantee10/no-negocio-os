import React, { useState } from 'react';
import { Logo } from '../../src/components/Logo';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../src/lib/useTheme';
import { MenuLateral } from '../../src/components/MenuLateral';
import { CriacaoRapida, BASE_BOTAO } from '../../src/components/CriacaoRapida';
import { MENU } from '../../src/lib/menuCores';
import { useLayout } from '../../src/lib/useLayout';

export default function TabsLayout() {
  const t = useTheme(); const { desktop } = useLayout(); const ins = useSafeAreaInsets(); const folga = Math.max(ins.bottom, 16); /* mínimo de folga: cantos arredondados do celular cortavam os rótulos */ const [menu, setMenu] = useState(false); const [lateral, setLateral] = useState(false);
  const icone = (nome: keyof typeof Ionicons.glyphMap, ativo: keyof typeof Ionicons.glyphMap) => ({ color, focused, size }: any) => <Ionicons name={focused ? ativo : nome} size={size} color={color} />;
  return (
    <View style={{ flex: 1 }}>
      {desktop ? null : (
        <View testID="barra-topo" style={{ paddingTop: ins.top, backgroundColor: MENU.fundo }}>
          <View style={{ height: 54, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, gap: 6 }}>
            <Pressable testID="abrir-menu-topo" accessibilityRole="button" accessibilityLabel="Abrir menu" onPress={() => setLateral(true)} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="menu" size={26} color={MENU.texto} /></Pressable>
            <Logo variante="icone" largura={30} /><Text style={{ color: MENU.texto, fontWeight: '800', flex: 1 }}>NO NEGÓCIO O.S.</Text>
          </View>
        </View>)}
      <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: t.claro ? t.premium : t.primary, tabBarInactiveTintColor: t.muted,
        tabBarStyle: desktop ? { display: 'none' } : { backgroundColor: t.card, borderTopColor: t.border, height: 60 + folga, paddingBottom: folga + 4, paddingTop: 6 }, tabBarLabelStyle: { fontSize: 11, fontWeight: '500' } }}>
        <Tabs.Screen name="mais" options={{ title: 'Mais', tabBarIcon: icone('menu-outline', 'menu'),
          tabBarButton: (props: any) => (
            <Pressable testID="tab-mais" accessibilityRole="button" accessibilityLabel="Mais" onPress={() => setLateral(true)} style={props.style}>
              <View style={{ alignItems: 'center', justifyContent: 'center', gap: 2 }}><Ionicons name="menu" size={26} color={lateral ? t.primary : t.muted} /><Text style={{ fontSize: 11, fontWeight: '600', color: lateral ? t.primary : t.muted }}>Mais</Text></View>
            </Pressable>) }} />
        <Tabs.Screen name="index" options={{ title: 'Início', tabBarIcon: icone('home-outline', 'home') }} />
        <Tabs.Screen name="nova-os" options={{ title: '',
          tabBarButton: () => (
            <Pressable testID="botao-criar" accessibilityRole="button" accessibilityLabel="Criar novo" onPress={() => setMenu(true)} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: BASE_BOTAO, height: BASE_BOTAO, borderRadius: BASE_BOTAO / 2, backgroundColor: t.claro ? t.premium : t.primary, alignItems: 'center', justifyContent: 'center', marginTop: -22, borderWidth: 4, borderColor: t.card }}>
                <Ionicons name="add" size={34} color={t.claro ? '#FFFFFF' : t.onPrimary} />
              </View>
            </Pressable>) }} />
        <Tabs.Screen name="os" options={{ title: 'O.S.', tabBarIcon: icone('construct-outline', 'construct') }} />
        <Tabs.Screen name="agenda" options={{ title: 'Agenda', tabBarIcon: icone('calendar-outline', 'calendar') }} />
      </Tabs>
      {desktop ? null : <MenuLateral aberto={lateral} onFechar={() => setLateral(false)} />}
      {desktop ? null : <CriacaoRapida aberto={menu} onFechar={() => setMenu(false)} />}
    </View>
  );
}
