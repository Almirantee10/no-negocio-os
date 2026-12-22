import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { ETAPAS, type SituacaoEtapa } from '../lib/fluxo';
import { Texto } from './ui';

import { corSobre } from '../lib/cores';
export const COR_ETAPA: Record<SituacaoEtapa, string> = { pendente: '#9aa0a6', andamento: '#1a73e8', concluida: '#16a34a', erro: '#dc2626' };
const ROT: Record<SituacaoEtapa, string> = { pendente: 'pendente', andamento: 'em andamento', concluida: 'concluída', erro: 'obrigatória pendente' };

export function Stepper({ etapa, situacoes, onIr }: { etapa: number; situacoes: SituacaoEtapa[]; onIr: (n: number) => void }) {
  const feitas = situacoes.filter((s) => s === 'concluida').length;
  return (
    <View style={{ gap: 6 }} testID="stepper">
      <Texto style={{ fontWeight: '800' }}>Etapa {etapa} de {ETAPAS.length}: {ETAPAS[etapa - 1]}</Texto>
      <View style={{ height: 6, borderRadius: 3, backgroundColor: '#9aa0a655', overflow: 'hidden' }}><View style={{ width: `${(feitas / ETAPAS.length) * 100}%`, height: 6, backgroundColor: COR_ETAPA.concluida }} /></View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
        {ETAPAS.map((nome, i) => {
          const s = situacoes[i]; const cor = COR_ETAPA[s];
          return (
            <Pressable key={nome} onPress={() => onIr(i + 1)} accessibilityRole="button" accessibilityLabel={`Etapa ${i + 1}, ${nome}, ${ROT[s]}`} testID={`etapa-${i + 1}`}
              style={{ alignItems: 'center', width: 78, gap: 4 }}>
              <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: cor, alignItems: 'center', justifyContent: 'center', borderWidth: i + 1 === etapa ? 3 : 0, borderColor: '#0003' }}>
                <Texto style={{ color: corSobre(cor), fontWeight: '800' }}>{s === 'concluida' ? '✓' : s === 'erro' ? '!' : i + 1}</Texto>
              </View>
              <Texto style={{ fontSize: 11, textAlign: 'center', fontWeight: i + 1 === etapa ? '800' : '500' }}>{nome}</Texto>
            </Pressable>);
        })}
      </ScrollView>
      <Texto muted style={{ fontSize: 12 }}>Cinza: pendente · Azul: em andamento · Verde: concluída · Vermelho: obrigatória pendente</Texto>
    </View>
  );
}
