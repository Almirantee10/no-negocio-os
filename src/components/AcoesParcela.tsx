import { CampoData } from './CampoData';
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { FORMAS_PAGAMENTO, useContasBancarias, useRecebimentoMut } from '../lib/queries/financeiro';
import { formatBRL, parseBRL } from '../lib/money';
import { useTheme } from '../lib/useTheme';
import { AcoesPdf } from './AcoesPdf';
import { Seletor } from './Seletor';
import { useSessao } from '../lib/queries/sessao';
import { formasAtivas } from '../lib/formasPagamento';
import { Botao, Campo, Cartao, Chip, Erro, Sucesso, Texto } from './ui';

export type ParcelaFin = { id: string; numero: number; valor: number; pago: number; vencimento: string; status: string; pagamentos?: any[] };
const hojeISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dataOk = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(new Date(v + 'T12:00:00').getTime());
export const dataBR = (d: string) => d.split('-').reverse().join('/');
const num = (v: string) => (v.trim() ? parseBRL(v) : 0);

// Histórico dos recebimentos de uma parcela (inclui estornos, que preservam o histórico).
export function HistoricoRecebimentos({ pagamentos, pode, onFeito }: { pagamentos: any[]; pode: boolean; onFeito?: () => void }) {
  const t = useTheme(); const m = useRecebimentoMut(); const [est, setEst] = useState<string | null>(null); const [motivo, setMotivo] = useState(''); const [erro, setErro] = useState<string | null>(null);
  const estornados = new Set(pagamentos.filter((g) => g.estorno_de).map((g) => g.estorno_de));
  const ordenados = [...pagamentos].sort((a, b) => new Date(a.pago_em).getTime() - new Date(b.pago_em).getTime());
  return (
    <View style={{ gap: 6 }}>
      {ordenados.map((g) => { const eEstorno = !!g.estorno_de; const foiEstornado = estornados.has(g.id); return (
        <View key={g.id} style={{ gap: 4 }}>
          <Text style={{ color: eEstorno || foiEstornado ? t.danger : t.muted, textDecorationLine: foiEstornado ? 'line-through' : 'none' }}>
            {eEstorno ? `Estorno de ${formatBRL(Math.abs(Number(g.valor)))}${g.estorno_motivo ? ` — ${g.estorno_motivo}` : ''}` : `Recebido ${formatBRL(Number(g.valor))} (${FORMAS_PAGAMENTO.find(([i]) => i === g.forma)?.[1] ?? g.forma})`} em {new Date(g.pago_em).toLocaleDateString('pt-BR')}
            {!eEstorno && Number(g.desconto) > 0 ? ` · desconto ${formatBRL(Number(g.desconto))}` : ''}{!eEstorno && Number(g.juros) > 0 ? ` · juros/multa ${formatBRL(Number(g.juros))}` : ''}{g.obs ? ` · ${g.obs}` : ''}
          </Text>
          {!eEstorno && !foiEstornado ? <>
            {Number(g.valor) > 0 ? <AcoesPdf tipo="recibo" id={g.id} rotulo={`Recibo de pagamento ${formatBRL(Number(g.valor))}`} /> : null}
            {pode ? (est === g.id ? <View style={{ gap: 6 }}>
              <Campo rotulo="Motivo do estorno (obrigatório)" value={motivo} onChangeText={setMotivo} testID="estorno-motivo" />
              {erro ? <Erro mensagem={erro} /> : null}
              <View style={{ flexDirection: 'row', gap: 8 }}><Botao titulo="Cancelar" variante="secundario" onPress={() => setEst(null)} style={{ flex: 1, minHeight: 44 }} /><Botao titulo="Confirmar estorno" carregando={m.estornar.isPending} testID="estorno-confirmar" style={{ flex: 2, minHeight: 44 }} onPress={async () => { setErro(null); try { await m.estornar.mutateAsync({ id: g.id, motivo: motivo.trim() }); setEst(null); setMotivo(''); onFeito?.(); } catch (e: any) { setErro(e.message); } }} /></View>
            </View> : <Botao titulo="Estornar recebimento" variante="secundario" onPress={() => { setEst(g.id); setErro(null); }} style={{ minHeight: 40 }} testID={`estornar-${g.id.slice(0, 4)}`} />) : null}
          </> : null}
        </View>); })}
    </View>
  );
}

// Registrar recebimento (total ou parcial), alterar vencimento e parcelar.
export function AcoesParcela({ parcela, onFeito }: { parcela: ParcelaFin; onFeito?: (msg: string) => void }) {
  const formasEmp = (useSessao() as any).empresa?.formas_pagamento as string[] | null | undefined;
  const t = useTheme(); const m = useRecebimentoMut(); const contas = useContasBancarias(); const saldo = Math.round((parcela.valor - parcela.pago) * 100) / 100;
  const [aba, setAba] = useState<'receber' | 'venc' | 'parcelar' | null>(null); const [erro, setErro] = useState<string | null>(null);
  const [valor, setValor] = useState(''); const [data, setData] = useState(hojeISO()); const [forma, setForma] = useState('pix'); const [conta, setConta] = useState<string | null>(null);
  const [desc, setDesc] = useState(''); const [juros, setJuros] = useState(''); const [obs, setObs] = useState(''); const [comp, setComp] = useState<string | null>(null);
  const [novoVenc, setNovoVenc] = useState(parcela.vencimento); const [motivo, setMotivo] = useState(''); const [nParc, setNParc] = useState('2'); const [primeiro, setPrimeiro] = useState(hojeISO());
  const v = valor.trim() ? num(valor) : saldo; const d = num(desc), j = num(juros); const abate = Math.round((v - j + d) * 100) / 100; const resta = Math.round((saldo - abate) * 100) / 100;
  async function anexar() { const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 }); if (!r.canceled && r.assets[0]) setComp(r.assets[0].uri); }
  async function receber() {
    setErro(null);
    if (!dataOk(data)) return setErro('Informe a data no formato AAAA-MM-DD.');
    if (!(v > 0 || (v === 0 && d > 0))) return setErro('Informe um valor maior que zero.');
    if (v < 0 || d < 0 || j < 0) return setErro('Valores não podem ser negativos.');
    if (j > v) return setErro('Os juros não podem ser maiores que o valor recebido.');
    if (abate > saldo + 0.004) return setErro(`O valor menos os juros, somado ao desconto, passa do saldo (${formatBRL(saldo)}).`);
    try { await m.receber.mutateAsync({ parcela: parcela.id, valor: v, forma, data, desconto: d, juros: j, conta, obs, comprovanteUri: comp }); setAba(null); setValor(''); setDesc(''); setJuros(''); setObs(''); setComp(null); onFeito?.('Recebimento registrado.'); } catch (e: any) { setErro(e.message); }
  }
  if (parcela.status === 'paga' || parcela.status === 'cancelada') return null;
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Chip rotulo="Registrar recebimento" ativo={aba === 'receber'} onPress={() => { setAba(aba === 'receber' ? null : 'receber'); setErro(null); }} />
        <Chip rotulo="Alterar vencimento" ativo={aba === 'venc'} onPress={() => { setAba(aba === 'venc' ? null : 'venc'); setErro(null); }} />
        <Chip rotulo="Parcelar saldo" ativo={aba === 'parcelar'} onPress={() => { setAba(aba === 'parcelar' ? null : 'parcelar'); setErro(null); }} />
      </View>
      {aba === 'receber' ? <Cartao testID="form-recebimento">
        <Campo rotulo={`Valor recebido (saldo ${formatBRL(saldo)})`} value={valor} onChangeText={setValor} keyboardType="decimal-pad" testID="pag-valor" />
        <CampoData rotulo="Data do recebimento (AAAA-MM-DD)" value={data} onChangeText={setData} testID="pag-data" />
        <Seletor rotulo="Forma de pagamento" opcoes={formasAtivas(FORMAS_PAGAMENTO, formasEmp, forma).map(([id, rotulo]) => ({ id, rotulo }))} valor={forma} onChange={(x) => setForma(x ?? 'pix')} testID="pag-forma" />
        <Seletor rotulo="Conta bancária de destino (opcional)" opcoes={(contas.data ?? []).filter((c) => c.ativa).map((c) => ({ id: c.id, rotulo: c.nome }))} valor={conta} onChange={(x) => setConta(x || null)} testID="pag-conta" />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}><Campo rotulo="Desconto adicional (R$)" value={desc} onChangeText={setDesc} keyboardType="decimal-pad" testID="pag-desconto" /></View>
          <View style={{ flex: 1 }}><Campo rotulo="Juros ou multa (R$)" value={juros} onChangeText={setJuros} keyboardType="decimal-pad" testID="pag-juros" /></View>
        </View>
        <Campo rotulo="Observações" value={obs} onChangeText={setObs} testID="pag-obs" />
        <Botao titulo={comp ? 'Comprovante anexado ✓ (trocar)' : 'Anexar comprovante'} variante="secundario" onPress={anexar} style={{ minHeight: 44 }} />
        <Texto muted>{abate >= saldo - 0.004 ? 'Quita a parcela.' : `Saldo após este lançamento: ${formatBRL(Math.max(resta, 0))}.`}{d > 0 ? ` Desconto: ${formatBRL(d)}.` : ''}{j > 0 ? ` Juros/multa: ${formatBRL(j)} (recebidos além da dívida).` : ''}</Texto>
        {erro ? <Erro mensagem={erro} /> : null}
        <Botao titulo="Confirmar recebimento" onPress={receber} carregando={m.receber.isPending} testID="pag-confirmar" />
      </Cartao> : null}
      {aba === 'venc' ? <Cartao testID="form-vencimento">
        <CampoData rotulo="Novo vencimento (AAAA-MM-DD)" value={novoVenc} onChangeText={setNovoVenc} testID="venc-novo" />
        <Campo rotulo="Motivo (obrigatório)" value={motivo} onChangeText={setMotivo} testID="venc-motivo" />
        {erro ? <Erro mensagem={erro} /> : null}
        <Botao titulo="Salvar vencimento" carregando={m.vencimento.isPending} testID="venc-salvar" onPress={async () => { setErro(null); if (!dataOk(novoVenc)) return setErro('Informe a data no formato AAAA-MM-DD.'); try { await m.vencimento.mutateAsync({ id: parcela.id, novo: novoVenc, motivo: motivo.trim() }); setAba(null); setMotivo(''); onFeito?.('Vencimento alterado.'); } catch (e: any) { setErro(e.message); } }} />
      </Cartao> : null}
      {aba === 'parcelar' ? <Cartao testID="form-parcelar">
        <Texto muted>O saldo de {formatBRL(saldo)} será dividido em parcelas mensais; a parcela atual fica preservada no histórico.</Texto>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}><Campo rotulo="Nº de parcelas (2 a 24)" value={nParc} onChangeText={setNParc} keyboardType="number-pad" testID="parc-n" /></View>
          <View style={{ flex: 2 }}><Campo rotulo="1º vencimento (AAAA-MM-DD)" value={primeiro} onChangeText={setPrimeiro} testID="parc-primeiro" /></View>
        </View>
        {Number(nParc) >= 2 ? <Texto muted>≈ {formatBRL(saldo / Number(nParc))} por parcela.</Texto> : null}
        {erro ? <Erro mensagem={erro} /> : null}
        <Botao titulo="Parcelar" carregando={m.parcelar.isPending} testID="parc-confirmar" onPress={async () => { setErro(null); const n = Number(nParc); if (!Number.isInteger(n) || n < 2 || n > 24) return setErro('Informe de 2 a 24 parcelas.'); if (!dataOk(primeiro)) return setErro('Informe a data no formato AAAA-MM-DD.'); try { await m.parcelar.mutateAsync({ id: parcela.id, n, primeiro }); setAba(null); onFeito?.('Saldo parcelado.'); } catch (e: any) { setErro(e.message); } }} />
      </Cartao> : null}
    </View>
  );
}
