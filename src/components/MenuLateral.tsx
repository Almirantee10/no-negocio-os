import React, { useEffect, useRef } from 'react';
import { Animated, Dimensions, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSessao } from '../lib/queries/sessao';
import { useTheme } from '../lib/useTheme';
import { GRUPOS } from './menuItens';
import { useModoApp } from '../lib/queries/equipe';

// Menu lateral (gaveta) aberto pelo botão "Mais": agrupa só destinos que existem de verdade e respeita permissões.
export function MenuLateral({ aberto, onFechar }: { aberto: boolean; onFechar: () => void }) {
  const t = useTheme(); const ins = useSafeAreaInsets(); const { empresa, sair, pode } = useSessao(); const { modo } = useModoApp();
  const largura = Math.min(340, Dimensions.get('window').width * 0.84); const x = useRef(new Animated.Value(-largura)).current;
  useEffect(() => { if (aberto) Animated.timing(x, { toValue: 0, duration: 220, useNativeDriver: true }).start(); else x.setValue(-largura); }, [aberto, largura, x]);
  const ir = (r: string) => { onFechar(); setTimeout(() => router.push(r as any), 60); };
  return (
    <Modal visible={aberto} transparent animationType="fade" onRequestClose={onFechar} statusBarTranslucent>
      <View style={{ flex: 1, flexDirection: 'row' }} testID="menu-lateral">
        <Animated.View style={{ width: largura, backgroundColor: t.bg, borderRightWidth: 1, borderRightColor: t.border, paddingTop: ins.top + 10, paddingBottom: ins.bottom + 10, transform: [{ translateX: x }] }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 12, gap: 10 }}>
            <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: t.primary, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="construct" size={22} color={t.onPrimary} /></View>
            <View style={{ flex: 1 }}><Text style={{ color: t.fg, fontWeight: '800', fontSize: 16 }}>NO NEGÓCIO O.S.</Text><Text numberOfLines={1} style={{ color: t.muted, fontSize: 13 }}>{empresa?.nome}</Text></View>
            <Pressable testID="fechar-menu" accessibilityRole="button" accessibilityLabel="Fechar menu" onPress={onFechar} hitSlop={10}><Ionicons name="close" size={26} color={t.fg} /></Pressable>
          </View>
          <ScrollView contentContainerStyle={{ paddingHorizontal: 10, paddingBottom: 16 }}>
            <Pressable accessibilityRole="button" accessibilityLabel="Início" onPress={() => ir('/')} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 10, minHeight: 48, borderRadius: 12 }}>
              <Ionicons name="home-outline" size={22} color={t.primary} /><Text style={{ color: t.fg, fontSize: 16, fontWeight: '600' }}>Início</Text>
            </Pressable>
            {GRUPOS.filter((g) => !(modo === 'meu' && g.g === 'Gestão')).map((g) => { const itens = g.itens.filter((i) => (!i.perm || pode(i.perm)) && !(modo === 'meu' && i.gestao)); if (!itens.length) return null; return (
              <View key={g.g} style={{ marginTop: 10 }}>
                <Text style={{ color: t.muted, fontSize: 12, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase', paddingHorizontal: 10, marginBottom: 2 }}>{g.g}</Text>
                {itens.map((i) => (
                  <Pressable key={i.t} accessibilityRole="button" accessibilityLabel={i.t} onPress={() => { if (i.acao === 'sair') { onFechar(); void sair(); } else if (i.r) ir(i.r); }}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 10, minHeight: 48, borderRadius: 12 }}>
                    <Ionicons name={i.i} size={22} color={i.acao === 'sair' ? t.danger : t.primary} />
                    <Text style={{ flex: 1, color: i.acao === 'sair' ? t.danger : t.fg, fontSize: 16, fontWeight: '600' }}>{i.t}</Text>
                  </Pressable>))}
              </View>); })}
          </ScrollView>
        </Animated.View>
        <Pressable testID="fundo-menu" accessibilityLabel="Fechar menu" onPress={onFechar} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' }} />
      </View>
    </Modal>
  );
}
