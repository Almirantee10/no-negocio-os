import { CampoData } from '../../src/components/CampoData';
import { gerarDespesas, type ModoRepeticao } from '../../src/lib/despesas';
import { FinAnalise } from '../../src/components/FinAnalise';
import React, { useState } from 'react';
import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { useSessao } from '../../src/lib/queries/sessao';
import { useFinMutations, usePagar, useReceber, useResumo, vencida } from '../../src/lib/queries/financeiro';
import { formatBRL, parseBRL } from '../../src/lib/money';
import { FORMAS } from '../../src/components/Recebimento';
import { ListaReceber, ListaPagar } from '../../src/components/FinListas';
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
  const [nova, setNova] = useState(false); const [d, setD] = useState({ descricao: '', valor: '', vencimento: fim, fornecedor: '', categoria: '' }); const [rep, setRep] = useState<{ modo: ModoRepeticao; n: string }>({ modo: 'unica', n: '' });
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
    try { const q = Number(rep.n); if (rep.modo !== 'unica' && !(Number.isInteger(q) && q >= 2)) return setErro('Informe a quantidade de meses (mínimo 2).'); const ps = gerarDespesas(d.descricao.trim(), v, d.vencimento, rep.modo, q); await m.criarDespesa.mutateAsync({ parcelas: ps, fornecedor: d.fornecedor.trim(), categoria: d.categoria.trim() }); setOk(ps.length > 1 ? `${ps.length} despesas criadas.` : 'Despesa salva.'); setNova(false); setRep({ modo: 'unica', n: '' }); setD({ descricao: '', valor: '', vencimento: fim, fornecedor: '', categoria: '' }); } catch (e: any) { setErro(e.message); }
  }

  return (
    <Tela>
      <Cabecalho titulo="Financeiro" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}><Chip rotulo="Visão geral" ativo={aba === 'geral'} onPress={() => setAba('geral')} /><Chip rotulo="Contas a receber" ativo={aba === 'receber'} onPress={() => setAba('receber')} />{empresa?.usar_despesas ? <Chip rotulo="Contas a pagar" ativo={aba === 'pagar'} onPress={() => setAba('pagar')} /> : null}<Chip rotulo="Análises" ativo={aba === 'analise'} onPress={() => setAba('analise')} /><Chip rotulo="Contas bancárias" ativo={aba === 'contas'} onPress={() => setAba('contas')} /><Chip rotulo="Metas" ativo={aba === 'metas'} onPress={() => setAba('metas')} /></ScrollView>
      {ok ? <Sucesso mensagem={ok} /> : null}{erro ? <Erro mensagem={erro} /> : null}

      {aba === 'analise' ? <FinAnalise /> : aba === 'geral' ? <FinGeral /> : aba === 'metas' ? <FinMetas /> : aba === 'contas' ? <FinContas /> : aba === 'receber' ? <ListaReceber q={rec as any} editar={editar} empresa={empresa} onFeito={(m) => { setOk(m); setErro(null); }} /> : aba === 'pagar' ? (<>
        {editar ? (nova ? <Cartao>
          <Titulo>Nova despesa</Titulo>
          <Campo rotulo="Descrição *" value={d.descricao} onChangeText={(v) => setD({ ...d, descricao: v })} />
          <Campo rotulo="Valor (R$) *" value={d.valor} onChangeText={(v) => setD({ ...d, valor: v })} keyboardType="decimal-pad" />
          <CampoData rotulo="Vencimento (AAAA-MM-DD)" value={d.vencimento} onChangeText={(v) => setD({ ...d, vencimento: v })} />
          <Campo rotulo="Fornecedor" value={d.fornecedor} onChangeText={(v) => setD({ ...d, fornecedor: v })} />
          <Campo rotulo="Categoria (ex.: combustível, peças, aluguel)" value={d.categoria} onChangeText={(v) => setD({ ...d, categoria: v })} testID="desp-categoria" />
          <Texto style={{ fontWeight: '600' }}>Repetição</Texto>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{([['unica', 'Única'], ['parcelada', 'Parcelada (divide o valor)'], ['mensal', 'Mensal (repete o valor)']] as const).map(([id, n]) => <Chip key={id} rotulo={n} ativo={rep.modo === id} onPress={() => setRep({ ...rep, modo: id })} />)}</View>
          {rep.modo !== 'unica' ? <Campo rotulo={rep.modo === 'parcelada' ? 'Número de parcelas' : 'Quantidade de meses'} value={rep.n} onChangeText={(v) => setRep({ ...rep, n: v.replace(/\D/g, '') })} keyboardType="number-pad" testID="desp-qtd" /> : null}
          <Botao titulo="Salvar despesa" onPress={salvarDespesa} carregando={m.criarDespesa.isPending} />
          <Botao titulo="Cancelar" variante="secundario" onPress={() => setNova(false)} />
        </Cartao> : <Botao titulo="+ Nova despesa" onPress={() => { setNova(true); setOk(null); }} />) : null}
        <ListaPagar q={pag as any} editar={editar} onBaixar={(id) => m.pagarDespesa.mutate(id, { onSuccess: () => setOk('Despesa baixada.'), onError: (e: any) => setErro(e.message) })} />
      </>) : null}
    </Tela>
  );
}
