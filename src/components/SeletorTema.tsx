import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { definirTemaLocal, useTemaLocal } from '../lib/marca';
import { MENU } from '../lib/menuCores';
import { Chip, Texto } from './ui';

// Escolha do tema (vale neste aparelho). O padrão é o claro; "Seguir o aparelho" acompanha o modo claro/escuro do sistema.
// sobreMenu: usado no menu lateral (fundo verde-escuro fixo), com cores próprias para manter a leitura no tema claro.
export function SeletorTema({ sobreMenu = false }: { sobreMenu?: boolean }) {
  const tl = useTemaLocal();
  const opcoes = [['claro', 'Tema claro', tl === 'claro' || tl === null], ['escuro', 'Tema escuro', tl === 'escuro'], ['sistema', 'Seguir o aparelho', tl === 'sistema']] as const;
  return (
    <View style={{ gap: 6 }} testID="seletor-tema">
      {sobreMenu ? <Text style={{ color: MENU.texto, fontWeight: '700' }}>Aparência</Text> : <Texto style={{ fontWeight: '700' }}>Aparência</Texto>}
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {opcoes.map(([id, r, ativo]) => sobreMenu
          ? <Pressable key={id} accessibilityRole="button" accessibilityState={{ selected: ativo }} onPress={() => definirTemaLocal(id)} style={{ minHeight: 40, paddingHorizontal: 14, borderRadius: 999, justifyContent: 'center', borderWidth: 1, borderColor: ativo ? MENU.verde : MENU.linha, backgroundColor: ativo ? MENU.verde : MENU.sel }}><Text style={{ color: ativo ? MENU.sobreVerde : MENU.texto, fontWeight: '700', fontSize: 14 }}>{r}</Text></Pressable>
          : <Chip key={id} rotulo={r} ativo={ativo} onPress={() => definirTemaLocal(id)} />)}
      </View>
    </View>
  );
}
