import React, { useState } from 'react';
import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../src/lib/useTheme';
import { Recolhivel } from '../../src/components/Recolhivel';
import { PERIODOS, intervalo } from '../../src/lib/periodos';
import { salvarTexto } from '../../src/lib/arquivo';
import { csvClientes, csvOrcamentos, csvOrdens, csvRecebimentos, csvServicosPecas } from '../../src/lib/queries/relatorios';
import { useSessao } from '../../src/lib/queries/sessao';
import { useCadastro } from '../../src/lib/queries/cadastros';
import { catsVisiveis } from '../../src/lib/categoriasSeg';
import { perfilPainel } from '../../src/lib/painelSegmento';
import { tiposDaEmpresa } from '../../src/lib/tiposNegocio';
import { DesempenhoRelatorio } from '../../src/components/DesempenhoRelatorio';
import { Botao, Cabecalho, Cartao, Chip, Erro, Sucesso, Tela, Texto } from '../../src/components/ui';

// Exportações para Excel (CSV). Cada usuário exporta apenas o que as permissões dele permitem ver.
export default function Relatorios() {
  const { pode, empresa } = useSessao(); const catsQ = useCadastro('categorias_equipamento'); const [catRel, setCatRel] = useState<string | null>(null); const catsUrb = catsVisiveis((catsQ.data ?? []) as any[], empresa as any).filter((c: any) => c.ativo); const [per, setPer] = useState('mes'); const { ini, fim } = intervalo(per); const [ocupado, setOcupado] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null); const [erro, setErro] = useState<string | null>(null);
  const perfil = perfilPainel(tiposDaEmpresa(empresa));
  if (!pode('relatorios.ver')) return <Tela><Cabecalho titulo="Relatórios" /><Erro mensagem="Você não tem permissão para ver relatórios." /></Tela>;
  async function gerar(id: string, nome: string, fn: () => Promise<string>) {
    setOk(null); setErro(null); setOcupado(id);
    try { await salvarTexto(nome, await fn()); setOk('Arquivo gerado. Ele abre no Excel.'); } catch (e: any) { setErro(e.message ?? 'Não foi possível gerar o relatório.'); } finally { setOcupado(null); }
  }
  const t = useTheme(); const claro = t.claro;
  const Categoria = ({ icone, cor, titulo, sub, children, id }: { icone: string; cor: string; titulo: string; sub: string; children: React.ReactNode; id: string }) => (
    <View testID={`rel-cat-${id}`} style={{ backgroundColor: claro ? '#FFFFFF' : t.card, borderRadius: 16, borderWidth: 1, borderColor: t.border, padding: 14, gap: 10, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: cor + (claro ? '1A' : '33'), alignItems: 'center', justifyContent: 'center' }}><Ionicons name={icone as any} size={24} color={cor} /></View>
        <View style={{ flex: 1 }}><Texto style={{ fontWeight: '800', fontSize: 17 }}>{titulo}</Texto><Texto muted style={{ fontSize: 13 }}>{sub}</Texto></View>
      </View>
      {children}
    </View>);
  const Exportar = ({ id, titulo, desc, onPress, testID }: { id: string; titulo: string; desc: string; onPress: () => void; testID: string }) => (
    <View style={{ gap: 6 }}><Texto muted style={{ fontSize: 13 }}>{desc}</Texto><Botao titulo={titulo} variante="secundario" onPress={onPress} carregando={ocupado === id} testID={testID} /></View>);
  return (
    <Tela>
      <Cabecalho titulo="Relatórios" />
      <Recolhivel titulo={`Filtros · ${PERIODOS.find((p) => p.id === per)?.rotulo ?? ''}`} testID="rel-filtros">
        <Texto muted>Período dos relatórios de O.S. e recebimentos:</Texto>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{PERIODOS.slice(0, 6).map((p) => <Chip key={p.id} rotulo={p.rotulo} ativo={per === p.id} onPress={() => setPer(p.id)} />)}</View>
        {catsUrb.length > 1 ? <><Texto muted>Categoria:</Texto><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}><Chip rotulo="Todas" ativo={!catRel} onPress={() => setCatRel(null)} testID="rel-cat-todas" />{catsUrb.map((c: any) => <Chip key={c.id} rotulo={c.nome} ativo={catRel === c.id} onPress={() => setCatRel(c.id)} testID={`rel-cat-${c.nome}`} />)}</View></> : null}
      </Recolhivel>
      {ok ? <Sucesso mensagem={ok} /> : null}{erro ? <Erro mensagem={erro} /> : null}
      {pode('os.ver_todas') ? <Categoria id="desempenho" icone="people-outline" cor="#0D9488" titulo="Desempenho por técnico" sub="Indicadores de cada técnico e comparativo da equipe"><DesempenhoRelatorio /></Categoria> : null}
      <Categoria id="operacional" icone="clipboard-outline" cor="#2563EB" titulo="Operacional" sub={perfil.oficina ? 'Equipamentos recebidos, em reparo e entregues' : 'Atendimentos e ordens de serviço'}>
        <Exportar id="os" titulo={perfil.relatorios.os} desc={perfil.relatorios.osDescricao} testID="rel-os" onPress={() => gerar('os', `ordens-de-servico-${ini}-a-${fim}.csv`, () => csvOrdens(ini, fim, catRel, perfil.oficina))} />
      </Categoria>
      {perfil.analise.orcamentos ? <Categoria id="orcamentos" icone="document-text-outline" cor="#0284C7" titulo="Orçamentos" sub="Enviados, aprovados e recusados no período">
        <Exportar id="orc" titulo="Exportar orçamentos (CSV)" desc="Número, cliente, situação, datas de criação e aprovação, motivo da recusa e total." testID="rel-orc" onPress={() => gerar('orc', `orcamentos-${ini}-a-${fim}.csv`, () => csvOrcamentos(ini, fim))} />
      </Categoria> : null}
      <Categoria id="pecas-servicos" icone="construct-outline" cor="#EA580C" titulo="Peças e serviços" sub={perfil.oficina ? 'Serviços realizados e peças utilizadas nos equipamentos' : 'Serviços executados e peças utilizadas'}>
        <Exportar id="itens" titulo="Exportar serviços e peças (CSV)" desc="Uma linha por serviço ou peça lançada nas O.S. do período, com quantidade e valores." testID="rel-itens" onPress={() => gerar('itens', `servicos-e-pecas-${ini}-a-${fim}.csv`, () => csvServicosPecas(ini, fim, catRel, perfil.oficina))} />
      </Categoria>
      {pode('financeiro.ver') ? <Categoria id="financeiro" icone="stats-chart-outline" cor="#16A34A" titulo="Financeiro" sub="Receitas, despesas e resultados">
        <Exportar id="rec" titulo="Exportar recebimentos (CSV)" desc="Pagamentos e estornos do período, com forma, desconto e juros." testID="rel-rec" onPress={() => gerar('rec', `recebimentos-${ini}-a-${fim}.csv`, () => csvRecebimentos(ini, fim))} />
        <Texto muted style={{ fontSize: 13 }}>Rentabilidade e fluxo de caixa estão em Financeiro, aba Análises, com filtros e exportação.</Texto>
      </Categoria> : null}
      <Categoria id="clientes" icone="people-outline" cor="#9333EA" titulo="Clientes" sub="Lista de clientes que você pode ver">
        <Exportar id="cli" titulo="Exportar clientes (CSV)" desc="Cadastro dos clientes que você pode ver." testID="rel-cli" onPress={() => gerar('cli', 'clientes.csv', csvClientes)} />
      </Categoria>
    </Tela>
  );
}
