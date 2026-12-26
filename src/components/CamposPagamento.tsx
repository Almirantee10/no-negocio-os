import React from 'react';
import { View } from 'react-native';
import { formatBRL } from '../lib/money';
import { CONDICOES_OS, FORMAS_OS, nParcelas, precisaParcelas, precisaVenc, valorParcelas, type CondPag } from '../lib/pagamento';
import { Campo, Texto } from './ui';
import { CampoData } from './CampoData';
import { Seletor } from './Seletor';

// Campos das condições de pagamento (usados na etapa Pagamento e na edição após a finalização). Adicionais só quando a condição pede.
export function CamposPagamento({ total, valor, onChange, prefixo = 'pag' }: { total: number; valor: CondPag; onChange: (p: Partial<CondPag>) => void; prefixo?: string }) {
  const n = nParcelas(valor); const v = valorParcelas(total, n);
  return (
    <View style={{ gap: 10 }} testID={`${prefixo}-campos`}>
      <Seletor rotulo="Forma de pagamento" opcoes={FORMAS_OS.map(([id, rotulo]) => ({ id, rotulo }))} valor={valor.forma} onChange={(x) => onChange({ forma: x ?? valor.forma })} />
      <Seletor rotulo="Condição de pagamento" opcoes={CONDICOES_OS.map(([id, rotulo]) => ({ id, rotulo }))} valor={valor.condicao} onChange={(x) => onChange({ condicao: x ?? valor.condicao })} />
      {precisaVenc(valor.condicao) ? <CampoData rotulo={precisaParcelas(valor.condicao) ? 'Vencimento da 1ª parcela (AAAA-MM-DD)' : 'Data de vencimento (AAAA-MM-DD)'} value={valor.venc} onChangeText={(x) => onChange({ venc: x })} testID={`${prefixo}-venc`} /> : null}
      {precisaParcelas(valor.condicao) ? <>
        <Campo rotulo="Quantidade de parcelas (2 a 24)" value={valor.parcelas} onChangeText={(x) => onChange({ parcelas: x.replace(/\D/g, '') })} keyboardType="number-pad" testID={`${prefixo}-parcelas`} />
        <Texto testID={`${prefixo}-valor-parcelas`} style={{ fontWeight: '700' }}>{n}x de {formatBRL(v.valor)}{v.primeira !== v.valor ? ` (1ª parcela ${formatBRL(v.primeira)})` : ''}</Texto>
      </> : null}
      <Campo rotulo="Observações sobre o pagamento" value={valor.obs} onChangeText={(x) => onChange({ obs: x })} multiline testID={`${prefixo}-obs`} />
    </View>
  );
}
