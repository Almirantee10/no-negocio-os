import { FinAnalise } from '../../src/components/FinAnalise';
import React, { useState } from 'react';
import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { useSessao } from '../../src/lib/queries/sessao';
import { useFinMutations, usePagar, useReceber, useResumo, vencida } from '../../src/lib/queries/financeiro';
import { formatBRL, parseBRL } from '../../src/lib/money';
import { FORMAS } from '../../src/components/Recebimento';
import { FinGeral } from '../../src/components/FinGeral';
import { FinContas } from '../../src/components/FinContas';
import { FinMetas } from '../../src/components/FinMetas';
import { AcoesParcela } from '../../src/components/AcoesParcela';
import { PixQr } from '../../src/components/PixQr';
import { Botao, Cabecalho, Campo, Cartao, Carregando, Chip, Erro, EstadoVazio, Sucesso, Tela, Texto, Titulo } from '../../src/components/ui';

const hoje = new Date(); const ym = hoje.toISOString().slice(0, 7);
const dataBR = (d: string) => d.split('-').reverse().join('/');

export default function Financeiro() {
  const { pode, empresa } = useSessao(); const [aba, setAba] = useState<'geral' | 'receber' | 'pagar' | 'contas' | 'metas' | 'analise'>('geral');
  const ini = `${ym}-01`; const fim = hoje.toISOString().slice(0, 10);
  const resumo = useResumo(ini, fim); const rec = useReceber(); const pag = usePagar(); const m = useFinMutations();
  const [sel, setSel] = useState<string | null>(null); const [valor, setValor] = useState(''); const [forma, setForma] = useState('pix'); const [pixId, setPixId] = useState<string | null>(null);
  const [nova, setNova] = useState(false); const [d, setD] = useState({ descricao: '', valor: '', vencimento: fim, fornecedor: '' });
  const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null);
  if (!pode('financeiro.ver')) return <Tela><Cabecalho titulo="Financeiro" /><Erro mensagem="Você não tem permissão para ver o financeiro." /></Tela>;
  const editar = pode('financeiro.editar'); const r = resumo.data;

  async function receber(p: { id: string; valor: number; pago: number }) {
    setErro(null); setOk(null); const v = parseBRL(valor || String(p.valor - p.pago));
    if (!(v > 0)) return setErro('Informe um valor maior que zero.');
    try { await m.receber.mutateAsync({ parcela: p.id, valor: v, forma }); setOk('Recebimento registrado.'); setSel(null); setValor(''); } catch (e: any) { setErro(e.message); }
  }
  async function salvarDespesa() {
    setErro(null); setOk(null); const v = parseBRL(d.valor);
    if (!d.descricao.trim()) return setErro('Informe a descrição da despesa.'); if (!(v > 0)) return setErro('Informe um valor maior que zero.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.vencimento)) return setErro('Vencimento deve estar no formato AAAA-MM-DD.');
    try { await m.criarDespesa.mutateAsync({ descricao: d.descricao.trim(), valor: v, vencimento: d.vencimento, fornecedor: d.fornecedor.trim() }); setOk('Despesa salva.'); setNova(false); setD({ descricao: '', valor: '', vencimento: fim, fornecedor: '' }); } catch (e: any) { setErro(e.message); }
  }

  return (
    <Tela>
      <Cabecalho titulo="Financeiro" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}><Chip rotulo="Visão geral" ativo={aba === 'geral'} onPress={() => setAba('geral')} /><Chip rotulo="Contas a receber" ativo={aba === 'receber'} onPress={() => setAba('receber')} />{empresa?.usar_despesas ? <Chip rotulo="Contas a pagar" ativo={aba === 'pagar'} onPress={() => setAba('pagar')} /> : null}<Chip rotulo="Análises" ativo={aba === 'analise'} onPress={() => setAba('analise')} /><Chip rotulo="Contas bancárias" ativo={aba === 'contas'} onPress={() => setAba('contas')} /><Chip rotulo="Metas" ativo={aba === 'metas'} onPress={() => setAba('metas')} /></ScrollView>
      {ok ? <Sucesso mensagem={ok} /> : null}{erro ? <Erro mensagem={erro} /> : null}

      {aba === 'analise' ? <FinAnalise /> : aba === 'geral' ? <FinGeral /> : aba === 'metas' ? <FinMetas /> : aba === 'contas' ? <FinContas /> : aba === 'receber' ? (rec.isLoading ? <Carregando /> : rec.error ? <Erro mensagem="Não foi possível carregar." onTentar={() => rec.refetch()} /> : !rec.data?.length ? <EstadoVazio titulo="Nada a receber" texto="Quando você finalizar uma O.S., o valor aparece aqui." /> :
        rec.data.map((p) => { const v = vencida(p.vencimento, p.status); const saldo = p.valor - p.pago; const c = p.contas_receber; return (
          <Cartao key={p.id}>
            <Texto style={{ fontWeight: '700' }}>{c?.clientes?.nome} {c?.ordens_servico ? `· O.S. #${c.ordens_servico.numero}` : ''}</Texto>
            <Texto>Parcela {p.numero} · {formatBRL(p.valor)} · saldo {formatBRL(saldo)}</Texto>
            <Texto style={{ color: v ? '#d33' : undefined, fontWeight: v ? '800' : '400' }}>{v ? 'VENCIDA em ' : 'Vence em '}{dataBR(p.vencimento)}</Texto>
            {p.status === 'parcial' ? <Texto muted>Pagamento parcial — abatido {formatBRL(p.pago)}</Texto> : null}
            {editar ? <AcoesParcela parcela={{ id: p.id, numero: p.numero, valor: p.valor, pago: p.pago, vencimento: p.vencimento, status: p.status }} onFeito={(m) => { setOk(m); setErro(null); }} /> : null}
            {empresa?.chave_pix ? (pixId === p.id ? <><PixQr chave={empresa.chave_pix} valor={saldo} nome={empresa.nome} cidade={empresa.endereco?.cidade ?? 'BRASIL'} txid={`OS${c?.ordens_servico?.numero ?? ''}P${p.numero}`} /><Botao titulo="Ocultar Pix" variante="secundario" onPress={() => setPixId(null)} style={{ minHeight: 44 }} /></> : <Botao titulo="Gerar QR Pix" variante="secundario" onPress={() => setPixId(p.id)} style={{ minHeight: 44 }} />) : <Texto muted>Cadastre a chave Pix da empresa para gerar o QR Pix.</Texto>}
            {c?.os_id ? <Botao titulo="Abrir O.S." variante="secundario" onPress={() => router.push(`/os/${c.os_id}`)} style={{ minHeight: 44 }} /> : null}
          </Cartao>); })) : aba === 'pagar' ? (<>
        {editar ? (nova ? <Cartao>
          <Titulo>Nova despesa</Titulo>
          <Campo rotulo="Descrição *" value={d.descricao} onChangeText={(v) => setD({ ...d, descricao: v })} />
          <Campo rotulo="Valor (R$) *" value={d.valor} onChangeText={(v) => setD({ ...d, valor: v })} keyboardType="decimal-pad" />
          <Campo rotulo="Vencimento (AAAA-MM-DD)" value={d.vencimento} onChangeText={(v) => setD({ ...d, vencimento: v })} />
          <Campo rotulo="Fornecedor" value={d.fornecedor} onChangeText={(v) => setD({ ...d, fornecedor: v })} />
          <Botao titulo="Salvar despesa" onPress={salvarDespesa} carregando={m.criarDespesa.isPending} />
          <Botao titulo="Cancelar" variante="secundario" onPress={() => setNova(false)} />
        </Cartao> : <Botao titulo="+ Nova despesa" onPress={() => { setNova(true); setOk(null); }} />) : null}
        {pag.isLoading ? <Carregando /> : pag.error ? <Erro mensagem="Não foi possível carregar." onTentar={() => pag.refetch()} /> : !pag.data?.length ? <EstadoVazio titulo="Nenhuma despesa" texto="Cadastre peças, combustível e outros custos." /> :
          pag.data.map((x) => { const v = vencida(x.vencimento, x.status); return (
            <Cartao key={x.id}>
              <Texto style={{ fontWeight: '700' }}>{x.descricao} · {formatBRL(x.valor)}</Texto>
              {x.fornecedor ? <Texto muted>{x.fornecedor}</Texto> : null}
              <Texto style={{ color: v ? '#d33' : undefined, fontWeight: v ? '800' : '400' }}>{x.status === 'paga' ? `Paga em ${dataBR((x.pago_em ?? '').slice(0, 10))}` : `${v ? 'VENCIDA em ' : 'Vence em '}${dataBR(x.vencimento)}`}</Texto>
              {editar && x.status === 'aberta' ? <Botao titulo="Dar baixa (paga)" variante="secundario" onPress={() => m.pagarDespesa.mutate(x.id, { onSuccess: () => setOk('Despesa baixada.'), onError: (e: any) => setErro(e.message) })} style={{ minHeight: 44 }} /> : null}
            </Cartao>); })}
      </>) : null}
    </Tela>
  );
}
