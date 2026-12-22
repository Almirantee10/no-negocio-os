import React from 'react';
import { View } from 'react-native';
import { definirTemaLocal, useTemaLocal } from '../lib/marca';
import { Chip, Texto } from './ui';

// Escolha do tema (vale neste aparelho). O padrão é o claro; "Seguir o aparelho" acompanha o modo claro/escuro do sistema.
export function SeletorTema() {
  const tl = useTemaLocal();
  return (
    <View style={{ gap: 6 }} testID="seletor-tema">
      <Texto style={{ fontWeight: '700' }}>Aparência</Texto>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Chip rotulo="Tema claro" ativo={tl === 'claro' || tl === null} onPress={() => definirTemaLocal('claro')} />
        <Chip rotulo="Tema escuro" ativo={tl === 'escuro'} onPress={() => definirTemaLocal('escuro')} />
        <Chip rotulo="Seguir o aparelho" ativo={tl === 'sistema'} onPress={() => definirTemaLocal('sistema')} />
      </View>
    </View>
  );
}
