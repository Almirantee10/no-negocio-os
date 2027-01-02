import React from 'react';
import { View } from 'react-native';
import { Texto, Botao } from '../../src/components/ui';
import { useSessao } from '../../src/lib/queries/sessao';
// Destino do produto Automotivo. Ainda não liberado: nenhum cliente real chega aqui (venda e cadastro fechados).
export default function AutoInicio() {
  const { sair } = useSessao();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 }} testID="auto-indisponivel">
      <Texto style={{ fontSize: 22, fontWeight: '800', textAlign: 'center' }}>NO NEGÓCIO Automotivo</Texto>
      <Texto muted style={{ textAlign: 'center' }}>Este produto ainda está em desenvolvimento e não foi liberado para a sua empresa.</Texto>
      <Botao titulo="Sair" variante="secundario" onPress={() => { void sair(); }} testID="auto-sair" />
    </View>
  );
}
