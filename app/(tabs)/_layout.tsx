import React, { useState } from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../src/lib/useTheme';
import { CriacaoRapida, BASE_BOTAO } from '../../src/components/CriacaoRapida';

export default function TabsLayout() {
  const t = useTheme(); const ins = useSafeAreaInsets(); const [menu, setMenu] = useState(false);
  const icone = (nome: keyof typeof Ionicons.glyphMap, ativo: keyof typeof Ionicons.glyphMap) => ({ color, focused, size }: any) => <Ionicons name={focused ? ativo : nome} size={size} color={color} />;
  return (
    <>
      <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: t.primary, tabBarInactiveTintColor: t.muted,
        tabBarStyle: { backgroundColor: t.bg, borderTopColor: t.border, height: 60 + ins.bottom, paddingBottom: ins.bottom + 4, paddingTop: 6 }, tabBarLabelStyle: { fontSize: 11, fontWeight: '600' } }}>
        <Tabs.Screen name="mais" options={{ title: 'Mais', tabBarIcon: icone('menu-outline', 'menu') }} />
        <Tabs.Screen name="index" options={{ title: 'Início', tabBarIcon: icone('home-outline', 'home') }} />
        <Tabs.Screen name="nova-os" options={{ title: '',
          tabBarButton: () => (
            <Pressable testID="botao-criar" accessibilityRole="button" accessibilityLabel="Criar novo" onPress={() => setMenu(true)} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: BASE_BOTAO, height: BASE_BOTAO, borderRadius: BASE_BOTAO / 2, backgroundColor: t.primary, alignItems: 'center', justifyContent: 'center', marginTop: -22, borderWidth: 4, borderColor: t.bg }}>
                <Ionicons name="add" size={36} color={t.onPrimary} />
              </View>
            </Pressable>) }} />
        <Tabs.Screen name="os" options={{ title: 'O.S.', tabBarIcon: icone('construct-outline', 'construct') }} />
        <Tabs.Screen name="agenda" options={{ title: 'Agenda', tabBarIcon: icone('calendar-outline', 'calendar') }} />
      </Tabs>
      <CriacaoRapida aberto={menu} onFechar={() => setMenu(false)} />
    </>
  );
}
