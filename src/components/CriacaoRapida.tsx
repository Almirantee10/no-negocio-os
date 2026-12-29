import React, { useEffect, useRef } from 'react';
import { Animated, Modal, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../lib/useTheme';
import { useSessao } from '../lib/queries/sessao';

export const BASE_BOTAO = 64;
export type Acao = { id: string; rotulo: string; icone: keyof typeof Ionicons.glyphMap; rota: string; perm?: string };
export const ACOES: Acao[] = [
  { id: 'tipo', rotulo: 'Novo tipo de atendimento', icone: 'pricetags-outline', rota: '/cadastros/tipos', perm: 'catalogo.gerenciar' },
  { id: 'orc', rotulo: 'Novo orçamento', icone: 'document-text-outline', rota: '/orcamentos/novo', perm: 'orcamento.criar' },
  { id: 'os', rotulo: 'Nova ordem de serviço', icone: 'construct-outline', rota: '/os/nova', perm: 'os.criar' },
  { id: 'cli', rotulo: 'Novo cliente', icone: 'person-add-outline', rota: '/clientes/novo', perm: 'cliente.gerenciar' },
];

// Menu de criação rápida: fundo escurecido, "+" vira "X" e 4 ações em semicírculo acima do botão central.
export function CriacaoRapida({ aberto, onFechar }: { aberto: boolean; onFechar: () => void }) {
  const t = useTheme(); const ins = useSafeAreaInsets(); const { width } = useWindowDimensions(); const { pode } = useSessao();
  const prog = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(prog, { toValue: aberto ? 1 : 0, duration: 220, useNativeDriver: true }).start(); }, [aberto, prog]);
  const acoes = ACOES.filter((a) => !a.perm || pode(a.perm));
  const Rx = Math.min(140, width / 2 - 52); const Ry = 165; const R = Ry; const barra = 64 + ins.bottom; const n = acoes.length;
  return (
    <Modal visible={aberto} transparent animationType="none" onRequestClose={onFechar} statusBarTranslucent>
      <Animated.View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.62)', opacity: prog }}>
        <Pressable testID="criacao-fundo" style={{ flex: 1 }} onPress={onFechar} accessibilityLabel="Fechar menu" />
      </Animated.View>
      <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: barra + R + 130, alignItems: 'center', justifyContent: 'flex-end' }}>
        {acoes.map((a, i) => {
          const ang = n === 1 ? Math.PI / 2 : Math.PI * (0.1 + (0.8 * i) / (n - 1)); // 0 = direita, PI = esquerda
          const dx = -Math.cos(ang) * Rx; const dy = Math.sin(ang) * Ry;
          const ty = prog.interpolate({ inputRange: [0, 1], outputRange: [0, -(dy + 20)] }); const tx = prog.interpolate({ inputRange: [0, 1], outputRange: [0, dx] });
          return (
            <Animated.View key={a.id} style={{ position: 'absolute', bottom: barra + 14, alignItems: 'center', width: 90, opacity: prog, transform: [{ translateX: tx }, { translateY: ty }] }}>
              <Pressable testID={`criar-${a.id}`} accessibilityRole="button" accessibilityLabel={a.rotulo} onPress={() => { onFechar(); router.push(a.rota as any); }}
                style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: t.card, borderWidth: 1, borderColor: t.border, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={a.icone} size={26} color={t.primary} />
              </Pressable>
              <Text style={{ color: '#fff', fontSize: 12, fontWeight: '600', textAlign: 'center', marginTop: 6, width: 90 }}>{a.rotulo}</Text>
            </Animated.View>);
        })}
      </View>
      <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: ins.bottom + 6, alignItems: 'center' }}>
        <Pressable testID="fechar-criacao" accessibilityRole="button" accessibilityLabel="Fechar menu de criação" onPress={onFechar} style={{ width: BASE_BOTAO, height: BASE_BOTAO, borderRadius: BASE_BOTAO / 2, backgroundColor: t.primary, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="close" size={34} color={t.onPrimary} />
        </Pressable>
      </View>
    </Modal>
  );
}
