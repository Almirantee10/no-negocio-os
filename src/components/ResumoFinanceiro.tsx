import React from 'react';
import { View } from 'react-native';
import { useTheme } from '../lib/useTheme';
import { formatBRL } from '../lib/money';
import type { Resumo } from '../lib/resumoFinanceiro';
import { Cartao, Texto } from './ui';

// Quadro de conferência dos valores (somente leitura); o cálculo vem de resumoFinanceiro().
export function ResumoFinanceiro({ resumo, estimativa }: { resumo: Resumo; estimativa?: boolean }) {
  const t = useTheme();
  const Linha = ({ r, d, v, id, forte }: { r: string; d?: string; v: number; id: string; forte?: boolean }) => (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }} testID={`resumo-${id}`}>
      <View style={{ flex: 1 }}><Texto style={forte ? { fontWeight: '800' } : undefined}>{r}</Texto>{d ? <Texto muted style={{ fontSize: 13 }}>{d}</Texto> : null}</View>
      <Texto style={{ fontWeight: forte ? '800' : '700' }}>{formatBRL(v)}</Texto>
    </View>);
  return (
    <Cartao testID="resumo-financeiro">
      <Texto style={{ fontWeight: '800', fontSize: 18 }}>Resumo financeiro</Texto>
      {estimativa ? <Texto muted testID="resumo-estimativa" style={{ fontSize: 13 }}>Atendimento em andamento: o valor das horas é uma estimativa e será consolidado ao encerrar.</Texto> : null}
      {resumo.linhas.map((l) => <Linha key={l.id} id={l.id} r={l.rotulo} d={l.detalhe} v={l.valor} />)}
      <View style={{ height: 1, backgroundColor: t.border }} />
      <Linha id="subtotal" r="Subtotal" v={resumo.subtotal} forte />
      {resumo.desconto > 0 ? <Linha id="desconto" r="Descontos" v={-resumo.desconto} /> : null}
      <View style={{ height: 1, backgroundColor: t.border }} />
      <Texto muted>Total geral da ordem de serviço</Texto>
      <Texto testID="resumo-total" style={{ fontSize: 28, fontWeight: '800', color: t.primary }}>{formatBRL(resumo.total)}</Texto>
    </Cartao>
  );
}
