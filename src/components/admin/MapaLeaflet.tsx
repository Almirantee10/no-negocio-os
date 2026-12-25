import React from 'react';
import { Text, View } from 'react-native';
import type { Cor, Ponto } from '../../lib/adminMapa';
// Versão sem mapa interativo (celular nativo): a lista e os indicadores da página continuam disponíveis.
export function MapaLeaflet(_: { pontos: Ponto[]; cores: Record<string, string>; por: Cor; calor: boolean; onAbrir: (id: string) => void }) {
  return <View style={{ padding: 20 }}><Text>O mapa interativo está disponível no navegador (app.nonegocioos.com.br).</Text></View>;
}
