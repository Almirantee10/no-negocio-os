import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useTheme } from '../lib/useTheme';

// Movimento reduzido nas configurações do aparelho: sem rotação/pulsação (o estado continua indicado por texto e arco fixo).
// Um único ouvinte para todo o app (muitos botões usam isto): evita custo por componente.
let reduzidoGlobal = false; const ouvintes = new Set<(v: boolean) => void>(); let iniciado = false;
function iniciar() {
  if (iniciado) return; iniciado = true;
  AccessibilityInfo.isReduceMotionEnabled?.().then((v) => { reduzidoGlobal = !!v; ouvintes.forEach((f) => f(reduzidoGlobal)); }).catch(() => {});
  AccessibilityInfo.addEventListener?.('reduceMotionChanged', (v: boolean) => { reduzidoGlobal = !!v; ouvintes.forEach((f) => f(reduzidoGlobal)); });
}
export function useMovimentoReduzido() {
  const [r, setR] = useState(reduzidoGlobal);
  useEffect(() => { iniciar(); ouvintes.add(setR); setR(reduzidoGlobal); return () => { ouvintes.delete(setR); }; }, []);
  return r;
}

const TAM = 148, RAIO = 68, TRACO = 3; const CIRC = 2 * Math.PI * RAIO;
// Carregamento de página inteira: marca fixa no centro e um arco fino girando ao redor (loop contínuo de 1,2 s, sem atraso artificial).
export function TelaCarregando({ texto = 'Carregando seu ambiente…' }: { texto?: string }) {
  const t = useTheme(); const reduzido = useMovimentoReduzido(); const giro = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduzido) { giro.setValue(0); return; }
    const a = Animated.loop(Animated.timing(giro, { toValue: 1, duration: 1200, easing: Easing.linear, useNativeDriver: true })); a.start(); return () => a.stop();
  }, [reduzido, giro]);
  const rot = giro.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  return (
    <View accessibilityRole="progressbar" accessibilityLabel="Carregando" testID="tela-carregando" style={{ flex: 1, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center', gap: 22 }}>
      <View style={{ width: TAM, height: TAM, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={TAM} height={TAM} style={{ position: 'absolute' }}><Circle cx={TAM / 2} cy={TAM / 2} r={RAIO} stroke={t.border} strokeWidth={TRACO} fill="none" /></Svg>
        <Animated.View style={{ position: 'absolute', width: TAM, height: TAM, transform: [{ rotate: rot }] }}>
          <Svg width={TAM} height={TAM}><Circle cx={TAM / 2} cy={TAM / 2} r={RAIO} stroke={t.primary} strokeWidth={TRACO} fill="none" strokeLinecap="round" strokeDasharray={`${CIRC * 0.28} ${CIRC}`} /></Svg>
        </Animated.View>
        <View style={{ alignItems: 'center' }}>
          <Text style={{ color: t.fg, fontWeight: '900', fontSize: 17, letterSpacing: -0.5 }}>NO NEGÓCIO</Text>
          <Text style={{ color: t.primary, fontWeight: '800', fontSize: 14, letterSpacing: 4, marginTop: 2 }}>O.S.</Text>
        </View>
      </View>
      <Text style={{ color: t.muted, fontSize: 14 }}>{texto}</Text>
    </View>
  );
}

// Esqueleto: mostra a estrutura do que está carregando (listas, cartões, gráficos), com pulsação suave de 1,1 s.
export function Esqueleto({ linhas = 3, altura = 64 }: { linhas?: number; altura?: number }) {
  const t = useTheme(); const reduzido = useMovimentoReduzido(); const op = useRef(new Animated.Value(0.55)).current;
  useEffect(() => {
    if (reduzido) { op.setValue(0.7); return; }
    const a = Animated.loop(Animated.sequence([Animated.timing(op, { toValue: 1, duration: 550, useNativeDriver: true }), Animated.timing(op, { toValue: 0.55, duration: 550, useNativeDriver: true })])); a.start(); return () => a.stop();
  }, [reduzido, op]);
  return (
    <View accessibilityRole="progressbar" accessibilityLabel="Carregando" testID="esqueleto" style={{ gap: 10, paddingVertical: 8 }}>
      {Array.from({ length: linhas }, (_, i) => (
        <Animated.View key={i} style={{ opacity: op, height: altura, borderRadius: 12, backgroundColor: t.card, borderWidth: 1, borderColor: t.border, padding: 12, gap: 8, justifyContent: 'center' }}>
          <View style={{ height: 12, width: i % 2 ? '55%' : '70%', borderRadius: 6, backgroundColor: t.border }} />
          <View style={{ height: 10, width: i % 2 ? '35%' : '45%', borderRadius: 5, backgroundColor: t.border, opacity: 0.7 }} />
        </Animated.View>))}
    </View>
  );
}
