import React, { useRef, useState } from 'react';
import { PanResponder, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { svgDoTraco } from '../lib/os';
import { useTheme } from '../lib/useTheme';
import { Botao, Erro, Texto } from './ui';

const W = 320, H = 160;
export function AssinaturaCanvas({ titulo, onSalvar, carregando }: { titulo: string; onSalvar: (svg: string) => void; carregando?: boolean }) {
  const t = useTheme();
  const [tracos, setTracos] = useState<[number, number][][]>([]); const [erro, setErro] = useState<string | null>(null);
  const atual = useRef<[number, number][]>([]);
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => { atual.current = [[e.nativeEvent.locationX, e.nativeEvent.locationY]]; setTracos((p) => [...p, atual.current]); },
    onPanResponderMove: (e) => { atual.current = [...atual.current, [e.nativeEvent.locationX, e.nativeEvent.locationY]]; setTracos((p) => [...p.slice(0, -1), atual.current]); },
  })).current;
  const d = tracos.filter((x) => x.length > 1).map((x) => 'M' + x.map(([a, b]) => `${a} ${b}`).join(' L')).join(' ');
  return (
    <View style={{ gap: 8 }}>
      <Texto style={{ fontWeight: '700' }}>{titulo}</Texto>
      <View testID={`canvas-${titulo}`} {...pan.panHandlers} style={{ width: W, height: H, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1.5, borderColor: t.border, overflow: 'hidden' }}>
        <Svg width={W} height={H} pointerEvents="none"><Path d={d} stroke="#000" strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg>
      </View>
      {erro ? <Erro mensagem={erro} /> : null}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Botao titulo="Limpar" variante="secundario" onPress={() => { setTracos([]); setErro(null); }} style={{ flex: 1 }} />
        <Botao titulo={`Salvar ${titulo.toLowerCase()}`} carregando={carregando} onPress={() => { const svg = svgDoTraco(tracos, W, H); if (!svg) return setErro('Desenhe a assinatura antes de salvar.'); setErro(null); onSalvar(svg); }} style={{ flex: 2 }} />
      </View>
    </View>
  );
}
