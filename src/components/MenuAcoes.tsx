import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../lib/useTheme';

export type ItemMenu = { rotulo: string; onPress: () => void; perigo?: boolean; testID?: string };
// Menu de três pontos para ações menos frequentes (editar, duplicar, exportar, cancelar, excluir). Abre como janela inferior.
export function MenuAcoes({ itens }: { itens: ItemMenu[] }) {
  const t = useTheme(); const [aberto, setAberto] = useState(false);
  if (!itens.length) return null;
  return (
    <>
      <Pressable testID="menu-acoes" accessibilityRole="button" accessibilityLabel="Mais ações" onPress={() => setAberto(true)} style={({ pressed, hovered }: any) => ({ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: pressed || hovered ? t.card : 'transparent' })}>
        <Ionicons name="ellipsis-vertical" size={22} color={t.fg} />
      </Pressable>
      <Modal transparent visible={aberto} animationType="fade" onRequestClose={() => setAberto(false)}>
        <Pressable accessibilityLabel="Fechar menu" onPress={() => setAberto(false)} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end', alignItems: 'center' }}>
          <View testID="menu-acoes-painel" style={{ width: '100%', maxWidth: 520, backgroundColor: t.card, borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: 8, paddingBottom: 20, borderWidth: 1, borderColor: t.border, maxHeight: '92%' }}>
            <ScrollView>{itens.map((i) => (
              <Pressable key={i.rotulo} testID={i.testID} accessibilityRole="button" accessibilityLabel={i.rotulo} onPress={() => { setAberto(false); i.onPress(); }} style={({ pressed, hovered }: any) => ({ minHeight: 52, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 10, backgroundColor: pressed || hovered ? t.card : 'transparent' })}>
                <Text style={{ color: i.perigo ? t.danger : t.fg, fontSize: 16, fontWeight: '600' }}>{i.rotulo}</Text>
              </Pressable>))}</ScrollView>
          </View>
        </Pressable>
      </Modal>
    </>
  );
}
