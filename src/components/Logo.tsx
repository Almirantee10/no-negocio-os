import React from 'react';
import { Image, View } from 'react-native';
import { useTheme } from '../lib/useTheme';

const VERTICAL = require('../../assets/marca/logo-vertical.png');
const HORIZONTAL = require('../../assets/marca/logo-horizontal.png');
const ICONE = require('../../assets/marca/icone.png');

// Marca oficial. "vertical" (telas de entrada), "horizontal" (cabeçalhos largos), "icone" (menus, carregamento).
// No tema escuro as versões com texto ganham um fundo branco arredondado para manter a leitura do nome.
export function Logo({ variante = 'vertical', largura = 220, testID, alinhar = 'flex-start' }: { variante?: 'vertical' | 'horizontal' | 'icone'; largura?: number; testID?: string; alinhar?: 'flex-start' | 'center' }) {
  const t = useTheme(); const escuro = !t.claro;
  if (variante === 'icone') return <Image testID={testID} accessibilityLabel="No Negócio" source={ICONE} style={{ width: largura, height: largura, borderRadius: largura * 0.22 }} />;
  const src = variante === 'vertical' ? VERTICAL : HORIZONTAL; const prop = variante === 'vertical' ? 498 / 900 : 251 / 1200;
  const img = <Image testID={testID} accessibilityLabel="No Negócio — Gestão mais eficiente" source={src} resizeMode="contain" style={{ width: largura, height: largura * prop }} />;
  return escuro ? <View style={{ backgroundColor: '#FFFFFF', borderRadius: 16, padding: 12, alignSelf: alinhar }}>{img}</View> : img;
}
