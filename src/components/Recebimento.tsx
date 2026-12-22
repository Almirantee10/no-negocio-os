import React, { useState } from 'react';
import { View } from 'react-native';
import { formatBRL } from '../lib/money';
import { FORMAS_PAGAMENTO } from '../lib/queries/financeiro';
import { AcoesParcela, HistoricoRecebimentos, dataBR } from './AcoesParcela';
import { Cartao, Sucesso, Texto } from './ui';

export const FORMAS = FORMAS_PAGAMENTO.map(([id, n]) => [id, n]) as [string, string][];

export function Recebimento({ conta, pode }: { conta: any; pode: boolean }) {
  const [ok, setOk] = useState<string | null>(null);
  const parcelas = conta.parcelas.filter((p: any) => p.status !== 'cancelada');
  const pags = conta.parcelas.flatMap((p: any) => p.pagamentos ?? []);
  const recebido = pags.reduce((a: number, g: any) => a + Number(g.valor), 0); // dinheiro que entrou (estornos já descontados)
  const descontos = pags.reduce((a: number, g: any) => a + Number(g.desconto ?? 0), 0);
  const aReceber = parcelas.reduce((a: number, p: any) => a + Math.max(Number(p.valor) - Number(p.pago), 0), 0);
  return (
    <View style={{ gap: 8 }}>
      <Texto muted>Faturado {formatBRL(Number(conta.valor_total))} · Recebido {formatBRL(recebido)}{descontos > 0 ? ` · Descontos no recebimento ${formatBRL(descontos)}` : ''} · A receber {formatBRL(aReceber)}</Texto>
      {conta.parcelas.map((p: any) => (
        <Cartao key={p.id}>
          <Texto style={{ fontWeight: '700' }}>Parcela {p.numero} · {formatBRL(Number(p.valor))} · vence {dataBR(p.vencimento)}</Texto>
          <HistoricoRecebimentos pagamentos={p.pagamentos ?? []} pode={pode} onFeito={() => setOk('Estorno registrado.')} />
          <Texto muted>{p.status === 'paga' ? 'Paga' : p.status === 'cancelada' ? 'Substituída por parcelamento' : p.status === 'parcial' ? `Parcial (abatido ${formatBRL(Number(p.pago))})` : 'Em aberto'}</Texto>
          {pode ? <AcoesParcela parcela={{ id: p.id, numero: p.numero, valor: Number(p.valor), pago: Number(p.pago), vencimento: p.vencimento, status: p.status }} onFeito={setOk} /> : null}
        </Cartao>))}
      {ok ? <Sucesso mensagem={ok} /> : null}
    </View>
  );
}
