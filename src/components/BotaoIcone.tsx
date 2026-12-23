import React from 'react';
import { Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../lib/useTheme';

// Botão de ação padrão das telas de Cadastros: mesmo tamanho, ícone e cor para a mesma finalidade em todas as páginas.
export type TipoAcao = 'adicionar' | 'editar' | 'excluir' | 'subir' | 'descer' | 'vincular' | 'remover' | 'expandir';
const ICONE: Record<TipoAcao, any> = { adicionar: 'add', editar: 'create-outline', excluir: 'trash-outline', subir: 'arrow-up', descer: 'arrow-down', vincular: 'link-outline', remover: 'unlink-outline', expandir: 'chevron-down' };
export const VERDE = '#16A34A'; export const VERMELHO = '#DC2626';
export function BotaoIcone({ tipo, rotulo, onPress, testID, desabilitado, destaque }: { tipo: TipoAcao; rotulo: string; onPress: () => void; testID?: string; desabilitado?: boolean; destaque?: boolean }) {
  const t = useTheme(); const claro = t.bg === '#FFFFFF';
  const verde = tipo === 'adicionar'; const perigo = tipo === 'excluir' || tipo === 'remover';
  const fundo = verde ? VERDE : perigo ? VERMELHO + (claro ? '14' : '26') : destaque ? VERDE + (claro ? '1A' : '33') : 'transparent';
  const cor = verde ? '#FFFFFF' : perigo ? VERMELHO : destaque ? VERDE : t.fg;
  return (
    <Pressable testID={testID} disabled={desabilitado} accessibilityRole="button" accessibilityLabel={rotulo} accessibilityState={{ disabled: !!desabilitado }} onPress={onPress}
      style={({ pressed }) => ({ width: 44, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: fundo, opacity: desabilitado ? 0.3 : pressed ? 0.7 : 1 })}>
      <Ionicons name={ICONE[tipo]} size={verde ? 22 : 20} color={cor} />
    </Pressable>
  );
}
// Ativo (verde) / inativo (cinza): mesmo controle em todas as listas.
export function ToggleAtivo({ ativo, rotulo, onPress, testID }: { ativo: boolean; rotulo: string; onPress: () => void; testID?: string }) {
  const t = useTheme();
  return (<Pressable testID={testID} accessibilityRole="button" accessibilityLabel={rotulo} accessibilityState={{ selected: ativo }} onPress={onPress} hitSlop={6}><Ionicons name={ativo ? 'checkmark-circle' : 'ellipse-outline'} size={30} color={ativo ? VERDE : t.muted} /></Pressable>);
}
