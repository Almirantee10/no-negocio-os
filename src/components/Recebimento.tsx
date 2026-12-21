import React, { useState } from 'react';
import { View } from 'react-native';
import { useOsMutations } from '../lib/queries/os';
import { formatBRL, parseBRL } from '../lib/money';
import { AcoesPdf } from './AcoesPdf';
import { Botao, Campo, Cartao, Chip, Erro, Sucesso, Texto } from './ui';

export const FORMAS = [['pix', 'Pix'], ['dinheiro', 'Dinheiro'], ['credito', 'Crédito'], ['debito', 'Débito'], ['boleto', 'Boleto'], ['transferencia', 'Transferência'], ['outros', 'Outros']] as const;

export function Recebimento({ conta, pode }: { conta: any; pode: boolean }) {
  const { pagar } = useOsMutations(); const [sel, setSel] = useState<string | null>(null); const [valor, setValor] = useState(''); const [forma, setForma] = useState('pix'); const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null);
  const recebido = conta.parcelas.reduce((a: number, p: any) => a + Number(p.pago), 0);
  async function registrar(p: any) {
    setErro(null); setOk(null);
    const v = parseBRL(valor || String(Number(p.valor) - Number(p.pago)));
    if (v <= 0) return setErro('Informe um valor maior que zero.');
    try { await pagar.mutateAsync({ parcela: p.id, valor: v, forma }); setOk('Recebimento registrado.'); setSel(null); setValor(''); } catch (e: any) { setErro(e.message); }
  }
  return (
    <View style={{ gap: 8 }}>
      <Texto muted>Faturado {formatBRL(Number(conta.valor_total))} · Recebido {formatBRL(recebido)} · A receber {formatBRL(Number(conta.valor_total) - recebido)}</Texto>
      {conta.parcelas.map((p: any) => (
        <Cartao key={p.id}>
          <Texto style={{ fontWeight: '700' }}>Parcela {p.numero} · {formatBRL(Number(p.valor))} · vence {p.vencimento}</Texto>
          {(p.pagamentos ?? []).map((g: any) => <View key={g.id} style={{ gap: 4 }}><Texto muted>Recebido {formatBRL(Number(g.valor))} ({g.forma}) em {new Date(g.pago_em).toLocaleDateString('pt-BR')}</Texto><AcoesPdf tipo="recibo" id={g.id} rotulo={`Recibo de pagamento ${formatBRL(Number(g.valor))}`} /></View>)}
          <Texto muted>{p.status === 'paga' ? 'Paga' : p.status === 'parcial' ? `Parcial (recebido ${formatBRL(Number(p.pago))})` : 'Em aberto'}</Texto>
          {pode && p.status !== 'paga' && p.status !== 'cancelada' ? (sel === p.id ? <>
            <Campo rotulo={`Valor recebido (saldo ${formatBRL(Number(p.valor) - Number(p.pago))})`} value={valor} onChangeText={setValor} keyboardType="decimal-pad" testID="pag-valor" />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{FORMAS.map(([id, n]) => <Chip key={id} rotulo={n} ativo={forma === id} onPress={() => setForma(id)} />)}</View>
            <Botao titulo="Confirmar recebimento" onPress={() => registrar(p)} carregando={pagar.isPending} />
          </> : <Botao titulo="Registrar recebimento" variante="secundario" onPress={() => { setSel(p.id); setValor(''); }} style={{ minHeight: 44 }} />) : null}
        </Cartao>))}
      {ok ? <Sucesso mensagem={ok} /> : null}{erro ? <Erro mensagem={erro} /> : null}
    </View>
  );
}
