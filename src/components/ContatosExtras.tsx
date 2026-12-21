import React from 'react';
import { View } from 'react-native';
import { Botao, Campo } from './ui';
import type { ContatoExtra } from '../lib/schemas/contatos';

type Props = { valor: ContatoExtra[]; onChange: (v: ContatoExtra[]) => void; erros?: Record<string, string> };

export function ContatosExtras({ valor, onChange, erros }: Props) {
  const set = (i: number, k: keyof ContatoExtra, v: string) => onChange(valor.map((c, j) => (j === i ? { ...c, [k]: v } : c)));
  return (
    <View style={{ gap: 8 }}>
      {valor.map((c, i) => (
        <View key={i} style={{ gap: 8 }}>
          <Campo rotulo={`Outro contato ${i + 1} — nome (ex.: Esposa, Sócio)`} value={c.rotulo} onChangeText={(v) => set(i, 'rotulo', v)} erro={erros?.[`contatos.${i}.rotulo`]} testID={`contato-rotulo-${i}`} />
          <Campo rotulo={`Outro contato ${i + 1} — número`} value={c.numero} onChangeText={(v) => set(i, 'numero', v)} erro={erros?.[`contatos.${i}.numero`]} keyboardType="phone-pad" testID={`contato-numero-${i}`} />
          <Botao titulo="Remover este contato" variante="secundario" onPress={() => onChange(valor.filter((_, j) => j !== i))} />
        </View>
      ))}
      {valor.length < 10 ? <Botao titulo="+ Adicionar outro contato" variante="secundario" onPress={() => onChange([...valor, { rotulo: '', numero: '' }])} /> : null}
    </View>
  );
}
