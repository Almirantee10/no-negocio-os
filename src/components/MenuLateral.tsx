import { MENU } from '../lib/menuCores';
import React, { useEffect, useRef } from 'react';
import { SeletorTema } from './SeletorTema';
import { Animated, Dimensions, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { router, useGlobalSearchParams, usePathname } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSessao } from '../lib/queries/sessao';
import { useTheme } from '../lib/useTheme';
import { useMenu } from '../lib/useMenu';
import { itemAtivo } from '../lib/navegacao';

// Menu lateral (gaveta) aberto pelo botão "Mais": agrupa só destinos que existem de verdade e respeita permissões.
export function MenuLateral({ aberto, onFechar }: { aberto: boolean; onFechar: () => void }) {
  const t = useTheme(); const ins = useSafeAreaInsets(); const { empresa, sair } = useSessao(); const { grupos } = useMenu(); const pathname = usePathname(); const params = useGlobalSearchParams();
  const largura = Math.min(340, Dimensions.get('window').width * 0.84); const x = useRef(new Animated.Value(-largura)).current;
  useEffect(() => { if (aberto) Animated.timing(x, { toValue: 0, duration: 220, useNativeDriver: true }).start(); else x.setValue(-largura); }, [aberto, largura, x]);
  const ir = (r: string) => { onFechar(); setTimeout(() => router.push(r as any), 60); };
  return (
    <Modal visible={aberto} transparent animationType="fade" onRequestClose={onFechar} statusBarTranslucent>
      <View style={{ flex: 1, flexDirection: 'row' }} testID="menu-lateral">
        <Animated.View style={{ width: largura, backgroundColor: MENU.fundo, borderRightWidth: 1, borderRightColor: MENU.linha, paddingTop: ins.top + 10, paddingBottom: ins.bottom + 10, transform: [{ translateX: x }] }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 12, gap: 10 }}>
            <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: MENU.verde, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="construct" size={22} color={MENU.sobreVerde} /></View>
            <View style={{ flex: 1 }}><Text style={{ color: MENU.texto, fontWeight: '800', fontSize: 16 }}>NO NEGÓCIO O.S.</Text><Text numberOfLines={1} style={{ color: MENU.suave, fontSize: 13 }}>{empresa?.nome}</Text></View>
            <Pressable testID="fechar-menu" accessibilityRole="button" accessibilityLabel="Fechar menu" onPress={onFechar} hitSlop={10}><Ionicons name="close" size={26} color={MENU.texto} /></Pressable>
          </View>
          <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator contentContainerStyle={{ paddingHorizontal: 10, paddingBottom: 24 }}>
            {grupos.map((g) => (
              <View key={g.categoria} style={{ marginTop: 10 }} testID={`grupo-${g.categoria}`}>
                <Text style={{ color: MENU.suave, fontSize: 12, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase', paddingHorizontal: 10, marginBottom: 2 }}>{g.categoria}</Text>
                {g.itens.map((i) => { const ativo = itemAtivo(i, pathname, params as any); const sai = i.acao === 'sair'; return (
                  <Pressable key={i.id} accessibilityRole="button" accessibilityLabel={i.nome} testID={`menu-${i.id}`} onPress={() => { if (sai) { onFechar(); void sair(); } else if (i.rota) ir(i.rota); }}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 10, minHeight: 48, borderRadius: 12, backgroundColor: ativo ? MENU.sel : 'transparent' }}>
                    <Ionicons name={i.icone as any} size={22} color={ativo ? MENU.verde : sai ? MENU.perigo : MENU.texto} />
                    <Text style={{ flex: 1, color: ativo ? MENU.verde : sai ? MENU.perigo : MENU.texto, fontSize: 16, fontWeight: ativo ? '800' : '600' }}>{i.nome}</Text>
                  </Pressable>); })}
              </View>))}
          <View style={{ paddingHorizontal: 14, paddingBottom: 14 }}><SeletorTema /></View></ScrollView>
        </Animated.View>
        <Pressable testID="fundo-menu" accessibilityLabel="Fechar menu" onPress={onFechar} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' }} />
      </View>
    </Modal>
  );
}
