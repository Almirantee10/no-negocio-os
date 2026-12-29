import React, { useEffect, useRef } from 'react';
import { Animated, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../lib/useTheme';
import { useMovimentoReduzido } from './Carregamento';
import { Botao } from './ui';

// Esqueleto com a mesma estrutura do cartão da O.S. (sem números ou nomes fictícios).
export function EsqueletoCartoesOs({ quantidade = 3 }: { quantidade?: number }) {
  const t = useTheme(); const reduzido = useMovimentoReduzido(); const op = useRef(new Animated.Value(0.55)).current;
  useEffect(() => {
    if (reduzido) { op.setValue(0.7); return; }
    const a = Animated.loop(Animated.sequence([Animated.timing(op, { toValue: 1, duration: 600, useNativeDriver: true }), Animated.timing(op, { toValue: 0.55, duration: 600, useNativeDriver: true })])); a.start(); return () => a.stop();
  }, [reduzido, op]);
  const B = ({ w, h = 12, r = 6 }: { w: number | string; h?: number; r?: number }) => <View style={{ width: w as any, height: h, borderRadius: r, backgroundColor: t.claro ? '#E9ECEA' : '#20372A' }} />;
  return (
    <View accessibilityRole="progressbar" accessibilityLabel="Carregando" testID="esqueleto-os" style={{ gap: 12 }}>
      {Array.from({ length: quantidade }, (_, i) => (
        <Animated.View key={i} style={{ opacity: op, backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border, padding: 14, gap: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><B w={110} h={22} r={11} /><B w={70} /></View>
          <View style={{ height: 1, backgroundColor: t.border }} />
          <B w={170} h={20} />
          <View style={{ flexDirection: 'row', gap: 16 }}>
            <View style={{ flex: 1, gap: 8 }}><B w={50} h={9} /><B w="80%" h={14} /><B w={70} h={9} /><B w="60%" h={14} /></View>
            <View style={{ flex: 1, gap: 8 }}><B w={90} h={9} /><B w="75%" h={14} /><B w={60} h={9} /><B w={30} h={30} r={15} /></View>
          </View>
          <View style={{ height: 1, backgroundColor: t.border }} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><B w={100} h={36} r={10} /><B w={110} h={14} /></View>
        </Animated.View>))}
    </View>
  );
}

// Estado vazio / sem resultado / erro: ícone, título, descrição e (opcional) uma ação.
export function EstadoLista({ icone, titulo, texto, acao, onAcao, testID }: { icone: string; titulo: string; texto?: string; acao?: string; onAcao?: () => void; testID?: string }) {
  const t = useTheme();
  // Círculo suave pela natureza do estado: erro (vermelho), busca (azul) e vazio (verde).
  const tipo = /alert|warning|close|cloud-offline/.test(icone) ? 'erro' : /search/.test(icone) ? 'busca' : 'vazio';
  const suave = { erro: t.claro ? '#F4E9E7' : '#3A2422', busca: t.claro ? '#E8EEF4' : '#1F3040', vazio: t.claro ? '#E5EFE8' : '#1F3A2A' }[tipo];
  const corIcone = { erro: t.danger, busca: t.claro ? '#1D4ED8' : '#93C5FD', vazio: t.claro ? '#166534' : '#4ADE80' }[tipo];
  return (
    <View testID={testID} style={{ alignItems: 'center', gap: 8, paddingVertical: 28, paddingHorizontal: 16 }}>
      <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: suave, alignItems: 'center', justifyContent: 'center' }}><Ionicons name={icone as any} size={28} color={corIcone} /></View>
      <Text style={{ color: t.fg, fontSize: 17, fontWeight: '700', textAlign: 'center' }}>{titulo}</Text>
      {texto ? <Text style={{ color: t.muted, fontSize: 14, textAlign: 'center', maxWidth: 360 }}>{texto}</Text> : null}
      {acao && onAcao ? <Botao titulo={acao} onPress={onAcao} style={{ marginTop: 6 }} /> : null}
    </View>
  );
}
