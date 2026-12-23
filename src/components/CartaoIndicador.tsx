import React from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../lib/useTheme';

// Indicador com fundo suave da cor (≈8% no claro, 15% no escuro), ícone e número na mesma cor. Clicável quando recebe onPress.
export function CartaoIndicador({ rotulo, valor, cor, icone, onPress, testID }: { rotulo: string; valor: string; cor: string; icone: string; onPress?: () => void; testID?: string }) {
  const t = useTheme(); const claro = t.bg === '#FFFFFF';
  return (
    <Pressable testID={testID} disabled={!onPress} onPress={onPress} accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={`${rotulo}: ${valor}`}
      style={({ pressed }: any) => [{ flexBasis: '47%', flexGrow: 1, minWidth: 140, backgroundColor: cor + (claro ? '14' : '26'), borderRadius: 16, borderWidth: 1, borderColor: cor + '33', padding: 14, gap: 4, opacity: pressed ? 0.9 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] }, Platform.OS === 'web' ? ({ transitionProperty: 'transform, opacity', transitionDuration: '120ms', cursor: onPress ? 'pointer' : 'default' } as any) : null]}>
      <Ionicons name={icone as any} size={22} color={cor} />
      <Text style={{ fontSize: 26, fontWeight: '800', color: cor }} numberOfLines={1} adjustsFontSizeToFit>{valor}</Text>
      <Text style={{ color: cor, fontSize: 14 }} numberOfLines={2}>{rotulo}</Text>
    </Pressable>
  );
}
export const GradeIndicadores = ({ children }: { children: React.ReactNode }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{children}</View>;
