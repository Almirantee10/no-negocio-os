import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { PERIODOS, intervalo } from '../lib/periodos';
import { formatBRL } from '../lib/money';
import { paraCsv, resumoRentabilidade } from '../lib/csv';
import { salvarTexto } from '../lib/arquivo';
import { useFluxoContas, useProjetado, useRentabilidade } from '../lib/queries/finanalise';
import { useClientes } from '../lib/queries/clientes';
import { useEquipe } from '../lib/queries/equipe';
import { useTiposECategorias } from '../lib/queries/os';
import { useSessao } from '../lib/queries/sessao';
import { useTheme } from '../lib/useTheme';
import { Botao, Cartao, Carregando, Chip, Erro, Sucesso, Texto } from './ui';
import { Seletor } from './Seletor';

type Visao = 'rentab' | 'fluxo';
// Rentabilidade por O.S., fluxo de caixa por conta bancária, projeção por vencimento e exportação em CSV (abre no Excel).
export function FinAnalise() {
  const t = useTheme(); const { empresa } = useSessao(); const [visao, setVisao] = useState<Visao>('rentab'); const [per, setPer] = useState('mes'); const { ini, fim } = intervalo(per);
  const [fTec, setFTec] = useState<string | null>(null); const [fCli, setFCli] = useState<string | null>(null); const [fTipo, setFTipo] = useState<string | null>(null);
  const rent = useRentabilidade(ini, fim, fTec, fCli, fTipo); const fluxo = useFluxoContas(ini, fim); const proj = useProjetado();
  const eq = useEquipe(); const cls = useClientes(''); const tc = useTiposECategorias(); const [msg, setMsg] = useState<string | null>(null); const [erro, setErro] = useState<string | null>(null);
  const res = resumoRentabilidade(rent.data ?? []);
  async function exportar() {
    setMsg(null); setErro(null);
    try {
      if (visao === 'rentab') await salvarTexto(`rentabilidade-${ini}-a-${fim}.csv`, paraCsv(['O.S.', 'Cliente', 'Técnico', 'Finalizada em', 'Receita', 'Custo dos itens', 'Custo interno de mão de obra', 'Comissão', 'Margem', 'Margem %'], (rent.data ?? []).map((r) => [r.numero, r.cliente, r.tecnico, new Date(r.finalizado_em).toLocaleDateString('pt-BR'), r.receita, r.custo_itens, r.custo_mao_obra, r.comissao, r.margem, r.margem_pct])));
      else await salvarTexto(`fluxo-${ini}-a-${fim}.csv`, paraCsv(['Conta', 'Saldo inicial', 'Entradas no período', 'Saldo atual'], (fluxo.data ?? []).map((c) => [c.nome, c.saldo_inicial, c.entradas_periodo, c.saldo_atual])));
      setMsg('Arquivo gerado. Ele abre no Excel.');
    } catch (e: any) { setErro(e.message ?? 'Não foi possível exportar.'); }
  }
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', gap: 8 }}><Chip rotulo="Rentabilidade" ativo={visao === 'rentab'} onPress={() => setVisao('rentab')} /><Chip rotulo="Fluxo de caixa" ativo={visao === 'fluxo'} onPress={() => setVisao('fluxo')} /></View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{PERIODOS.slice(0, 6).map((p) => <Chip key={p.id} rotulo={p.rotulo} ativo={per === p.id} onPress={() => setPer(p.id)} />)}</View>
      {visao === 'rentab' ? <>
        <Seletor rotulo="Técnico" opcoes={(eq.data ?? []).map((m) => ({ id: m.user_id, rotulo: m.nome }))} valor={fTec} onChange={setFTec} placeholder="Todos" testID="rent-tecnico" />
        <Seletor rotulo="Cliente" opcoes={(cls.data ?? []).map((c: any) => ({ id: c.id, rotulo: c.nome }))} valor={fCli} onChange={setFCli} placeholder="Todos" testID="rent-cliente" />
        <Seletor rotulo="Tipo de atendimento" opcoes={(tc.data?.tipos ?? []).map((x) => ({ id: x.id, rotulo: x.nome }))} valor={fTipo} onChange={setFTipo} placeholder="Todos" testID="rent-tipo" />
        <Cartao testID="rent-resumo"><Text style={{ color: t.fg, fontWeight: '800' }}>{res.os} O.S. concluídas</Text>
          <Texto>Receita {formatBRL(res.receita)} · Custos {formatBRL(res.custo)}</Texto>
          <Texto style={{ fontWeight: '700' }}>Margem {formatBRL(res.margem)}{res.margem_pct == null ? '' : ` (${String(res.margem_pct).replace('.', ',')}%)`}</Texto>
          <Texto muted>Custos = itens + mão de obra interna (custo/hora do técnico × horas) + comissão. Defina custo/hora e comissão em Minha equipe.</Texto></Cartao>
        {rent.isLoading ? <Carregando /> : rent.error ? <Erro mensagem="Não foi possível carregar a rentabilidade." onTentar={() => rent.refetch()} /> : (rent.data ?? []).length === 0 ? <Texto muted>Nenhuma O.S. concluída neste período.</Texto> : (rent.data ?? []).map((r) => (
          <Cartao key={r.os_id} testID={`rent-${r.numero}`}><Text style={{ color: t.fg, fontWeight: '700' }}>O.S. #{r.numero} · {r.cliente}</Text>
            <Texto muted>{r.tecnico} · {new Date(r.finalizado_em).toLocaleDateString('pt-BR')}</Texto>
            <Texto>Receita {formatBRL(r.receita)} · Itens {formatBRL(r.custo_itens)} · Mão de obra {formatBRL(r.custo_mao_obra)} · Comissão {formatBRL(r.comissao)}</Texto>
            <Texto style={{ fontWeight: '700' }}>Margem {formatBRL(r.margem)}{r.margem_pct == null ? '' : ` (${String(r.margem_pct).replace('.', ',')}%)`}</Texto></Cartao>))}
      </> : <>
        {fluxo.isLoading ? <Carregando /> : fluxo.error ? <Erro mensagem="Não foi possível carregar o fluxo de caixa." onTentar={() => fluxo.refetch()} /> : (fluxo.data ?? []).map((c) => (
          <Cartao key={c.conta_id ?? 'sem'} testID={`fluxo-${c.nome}`}><Text style={{ color: t.fg, fontWeight: '800' }}>{c.nome}</Text>
            <Texto>Entradas no período {formatBRL(c.entradas_periodo)}</Texto><Texto muted>Saldo inicial {formatBRL(c.saldo_inicial)} · Saldo atual {formatBRL(c.saldo_atual)}</Texto></Cartao>))}
        <Text style={{ color: t.fg, fontWeight: '800', fontSize: 16 }}>Projeção por vencimento</Text>
        {proj.isLoading ? <Carregando /> : (proj.data ?? []).map((p) => (
          <Cartao key={p.ordem} testID={`proj-${p.ordem}`}><Text style={{ color: t.fg, fontWeight: '700' }}>{p.faixa}</Text>
            <Texto>A receber {formatBRL(p.a_receber)}{empresa?.usar_despesas ? ` · A pagar ${formatBRL(p.a_pagar)}` : ''}</Texto></Cartao>))}
      </>}
      {msg ? <Sucesso mensagem={msg} /> : null}{erro ? <Erro mensagem={erro} /> : null}
      <Botao titulo="Exportar para Excel (CSV)" variante="secundario" onPress={exportar} testID="exportar-csv" />
    </View>
  );
}
