import React, { useState } from 'react';
import { View } from 'react-native';
import { PERIODOS, intervalo } from '../../src/lib/periodos';
import { salvarTexto } from '../../src/lib/arquivo';
import { csvClientes, csvOrdens, csvRecebimentos } from '../../src/lib/queries/relatorios';
import { useSessao } from '../../src/lib/queries/sessao';
import { Botao, Cabecalho, Cartao, Chip, Erro, Sucesso, Tela, Texto } from '../../src/components/ui';

// Exportações para Excel (CSV). Cada usuário exporta apenas o que as permissões dele permitem ver.
export default function Relatorios() {
  const { pode } = useSessao(); const [per, setPer] = useState('mes'); const { ini, fim } = intervalo(per); const [ocupado, setOcupado] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null); const [erro, setErro] = useState<string | null>(null);
  if (!pode('relatorios.ver')) return <Tela><Cabecalho titulo="Relatórios" /><Erro mensagem="Você não tem permissão para ver relatórios." /></Tela>;
  async function gerar(id: string, nome: string, fn: () => Promise<string>) {
    setOk(null); setErro(null); setOcupado(id);
    try { await salvarTexto(nome, await fn()); setOk('Arquivo gerado. Ele abre no Excel.'); } catch (e: any) { setErro(e.message ?? 'Não foi possível gerar o relatório.'); } finally { setOcupado(null); }
  }
  return (
    <Tela>
      <Cabecalho titulo="Relatórios" />
      <Texto muted>Período dos relatórios de O.S. e recebimentos:</Texto>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{PERIODOS.slice(0, 6).map((p) => <Chip key={p.id} rotulo={p.rotulo} ativo={per === p.id} onPress={() => setPer(p.id)} />)}</View>
      {ok ? <Sucesso mensagem={ok} /> : null}{erro ? <Erro mensagem={erro} /> : null}
      <Cartao style={{ borderLeftWidth: 5, borderLeftColor: '#2563EB' }}><Texto style={{ fontWeight: '700' }}>Ordens de serviço</Texto><Texto muted>Número, cliente, situação, datas, desconto e total.</Texto>
        <Botao titulo="Exportar O.S. (CSV)" variante="secundario" onPress={() => gerar('os', `ordens-de-servico-${ini}-a-${fim}.csv`, () => csvOrdens(ini, fim))} carregando={ocupado === 'os'} testID="rel-os" /></Cartao>
      {pode('financeiro.ver') ? <Cartao style={{ borderLeftWidth: 5, borderLeftColor: '#16A34A' }}><Texto style={{ fontWeight: '700' }}>Recebimentos</Texto><Texto muted>Pagamentos e estornos do período, com forma, desconto e juros.</Texto>
        <Botao titulo="Exportar recebimentos (CSV)" variante="secundario" onPress={() => gerar('rec', `recebimentos-${ini}-a-${fim}.csv`, () => csvRecebimentos(ini, fim))} carregando={ocupado === 'rec'} testID="rel-rec" /></Cartao> : null}
      <Cartao style={{ borderLeftWidth: 5, borderLeftColor: '#9333EA' }}><Texto style={{ fontWeight: '700' }}>Clientes</Texto><Texto muted>Lista de clientes que você pode ver.</Texto>
        <Botao titulo="Exportar clientes (CSV)" variante="secundario" onPress={() => gerar('cli', 'clientes.csv', csvClientes)} carregando={ocupado === 'cli'} testID="rel-cli" /></Cartao>
      {pode('financeiro.ver') ? <Cartao style={{ borderLeftWidth: 5, borderLeftColor: '#CA8A04' }}><Texto style={{ fontWeight: '700' }}>Rentabilidade e fluxo de caixa</Texto><Texto muted>Estão em Financeiro, aba Análises, com filtros e exportação.</Texto></Cartao> : null}
    </Tela>
  );
}
