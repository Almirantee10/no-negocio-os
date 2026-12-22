import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../lib/useTheme';
import { useMovimentoReduzido } from './Carregamento';

// Área expansível: informações complementares ficam recolhidas até o usuário abrir (animação curta, respeita "reduzir movimento").
export function Recolhivel({ titulo, children, aberto = false, testID }: { titulo: string; children: React.ReactNode; aberto?: boolean; testID?: string }) {
  const t = useTheme(); const reduzido = useMovimentoReduzido(); const [on, setOn] = useState(aberto); const op = useRef(new Animated.Value(aberto ? 1 : 0)).current;
  useEffect(() => { if (on) { op.setValue(reduzido ? 1 : 0); if (!reduzido) Animated.timing(op, { toValue: 1, duration: 180, useNativeDriver: true }).start(); } }, [on, reduzido, op]);
  return (
    <View style={{ gap: 8 }} testID={testID}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: on }} accessibilityLabel={titulo} onPress={() => setOn(!on)} style={({ pressed, hovered }: any) => ({ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: t.border, backgroundColor: pressed || hovered ? t.card : 'transparent' })}>
        <Text style={{ color: t.fg, fontWeight: '700', fontSize: 15 }}>{titulo}</Text>
        <Ionicons name={on ? 'chevron-up' : 'chevron-down'} size={20} color={t.muted} />
      </Pressable>
      {on ? <Animated.View style={{ opacity: op, gap: 10 }}>{children}</Animated.View> : null}
    </View>
  );
}
