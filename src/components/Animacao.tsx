import React, { useEffect, useRef } from 'react';
import { Animated, Easing, type ViewStyle } from 'react-native';
import { useMovimentoReduzido } from './Carregamento';
import { DURACAO, atrasoDe } from '../lib/animacao';

// Movimento do app, baseado em princípios de UX e animação: curtas (< 300 ms), com desaceleração na entrada (ease-out),
// escalonadas (stagger) e desligadas quando o sistema pede menos movimento. Nada bloqueia o toque: o conteúdo já está interativo.

// Aparece com leve subida, um item depois do outro (Stagger).
export function Entrada({ indice = 0, children, style }: { indice?: number; children: React.ReactNode; style?: ViewStyle }) {
  const reduzido = useMovimentoReduzido(); const v = useRef(new Animated.Value(reduzido ? 1 : 0)).current;
  useEffect(() => { if (reduzido) { v.setValue(1); return; } const a = Animated.timing(v, { toValue: 1, duration: DURACAO.normal, delay: atrasoDe(indice), easing: Easing.out(Easing.cubic), useNativeDriver: true }); a.start(); return () => a.stop(); }, [reduzido, indice, v]);
  return <Animated.View style={[{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }, style]}>{children}</Animated.View>;
}
// Confirmações: pequeno "pulo" elástico (exagero com retorno), só na primeira aparição.
export function Pulo({ children, style }: { children: React.ReactNode; style?: any }) {
  const reduzido = useMovimentoReduzido(); const v = useRef(new Animated.Value(reduzido ? 1 : 0.92)).current; const op = useRef(new Animated.Value(reduzido ? 1 : 0)).current;
  useEffect(() => { if (reduzido) return; Animated.parallel([Animated.spring(v, { toValue: 1, friction: 5, tension: 140, useNativeDriver: true }), Animated.timing(op, { toValue: 1, duration: DURACAO.rapida, useNativeDriver: true })]).start(); }, [reduzido, v, op]);
  return <Animated.View style={[{ opacity: op, transform: [{ scale: v }] }, style]}>{children}</Animated.View>;
}
