import React from 'react';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useTheme } from '../lib/useTheme';
import { formatDuracao } from '../lib/fluxo';
import { Texto } from './ui';

// Relógio digital circular: contorno fino, indicador dos segundos e HH:MM:SS centralizado (sem efeitos exagerados).
export function RelogioCircular({ seg, estado, tamanho = 180, escuro, semId, topo, rotuloEstado, espessura, colorido }: { colorido?: boolean; topo?: string; rotuloEstado?: string; espessura?: number; seg: number; estado: 'andamento' | 'pausado' | 'encerrado'; tamanho?: number; escuro?: boolean; semId?: boolean }) {
  const t = useTheme(); const r = tamanho / 2 - 6; const circ = 2 * Math.PI * r; const frac = (Math.floor(seg) % 60) / 60;
  const fg = escuro ? '#E7F0EA' : t.fg; const suave = escuro ? '#8FA597' : t.muted; const linha = escuro ? '#24382B' : t.border; const cor = estado === 'pausado' ? '#D97706' : escuro ? '#22C55E' : t.primary;
  const verde = '#16A34A'; const corDig = colorido ? (estado === 'pausado' ? '#D97706' : estado === 'encerrado' ? suave : verde) : fg; const corArco = colorido && estado !== 'pausado' ? verde : cor; const trilho = colorido ? corArco + '33' : linha;
  const rotulo = rotuloEstado ?? (estado === 'pausado' ? 'PAUSADO' : estado === 'encerrado' ? 'ENCERRADO' : 'EM ANDAMENTO');
  return (
    <View style={{ width: tamanho, height: tamanho, alignItems: 'center', justifyContent: 'center' }} accessibilityRole="timer" testID={semId ? undefined : 'relogio-circular'}>
      <Svg width={tamanho} height={tamanho} style={{ position: 'absolute' }}>
        <Circle cx={tamanho / 2} cy={tamanho / 2} r={r} stroke={trilho} strokeWidth={colorido ? 4 : 2} fill="none" />
        <Circle cx={tamanho / 2} cy={tamanho / 2} r={r} stroke={corArco} strokeWidth={espessura ?? (colorido ? 5 : 3)} fill="none" strokeLinecap="round" strokeDasharray={`${circ * (estado === 'andamento' ? frac : 1)} ${circ}`} transform={`rotate(-90 ${tamanho / 2} ${tamanho / 2})`} />
      </Svg>
      {topo ? <Texto style={{ fontSize: Math.max(9, tamanho * 0.085), color: suave, marginBottom: 1 }}>{topo}</Texto> : null}
      <Texto testID={semId ? undefined : 'cronometro'} style={{ fontSize: tamanho * (topo ? 0.19 : 0.17), fontWeight: colorido ? '400' : '300', letterSpacing: 1, color: corDig, fontVariant: ['tabular-nums'] as any }}>{formatDuracao(seg)}</Texto>
      <Texto style={{ fontSize: Math.max(8, Math.min(11, tamanho * 0.07)), letterSpacing: 1.2, color: colorido ? corDig : suave, fontWeight: '700', marginTop: 2, ...(colorido ? { backgroundColor: corDig + '22', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, overflow: 'hidden' } : null) }}>{rotulo}</Texto>
    </View>
  );
}
