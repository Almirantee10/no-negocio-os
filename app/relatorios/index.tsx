import React, { useState } from 'react';
import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../src/lib/useTheme';
import { Recolhivel } from '../../src/components/Recolhivel';
import { PERIODOS, intervalo } from '../../src/lib/periodos';
import { salvarTexto } from '../../src/lib/arquivo';
import { htmlDeCsv } from '../../src/lib/csv';
import { useTiposECategorias } from '../../src/lib/queries/os';
import { Seletor } from '../../src/components/Seletor';
import { Platform } from 'react-native';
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
  const perfil = perfilPainel(tiposDaEmpresa(empresa)); const tcQ = useTiposECategorias(); const marcasQ = useCadastro('marcas_equipamento');
  const [fSit, setFSit] = useState<string | null>(null); const [fTipo, setFTipo] = useState<string | null>(null); const [fMarca, setFMarca] = useState<string | null>(null); const [fOrc, setFOrc] = useState<string | null>(null);
  const filtroOs = { situacao: (fSit as any) ?? null, tipoId: fTipo, marca: fMarca };
  const extraOs = () => [fSit ? `Situação: ${({ andamento: perfil.oficina ? 'Em atendimento' : 'Em andamento', concluida: perfil.oficina ? 'Entregues' : 'Finalizadas', cancelada: 'Canceladas' } as any)[fSit] ?? fSit}` : null, fTipo ? `Tipo: ${(tcQ.data?.tipos ?? []).find((x: any) => x.id === fTipo)?.nome ?? ''}` : null, fMarca ? `Marca: ${fMarca}` : null].filter(Boolean).join(' · ');
  const filtrosTxt = () => [`Período: ${PERIODOS.find((p) => p.id === per)?.rotulo ?? ''} (${ini.split('-').reverse().join('/')} a ${fim.split('-').reverse().join('/')})`, catRel ? `Categoria: ${catsUrb.find((c: any) => c.id === catRel)?.nome ?? ''}` : null].filter(Boolean).join(' · ');
  if (!pode('relatorios.ver')) return <Tela><Cabecalho titulo="Relatórios" /><Erro mensagem="Você não tem permissão para ver relatórios." /></Tela>;
  async function gerar(id: string, nome: string, fn: () => Promise<string>) {
    setOk(null); setErro(null); setOcupado(id);
    try { await salvarTexto(nome, await fn()); setOk('Arquivo gerado. Ele abre no Excel.'); } catch (e: any) { setErro(e.message ?? 'Não foi possível gerar o relatório.'); } finally { setOcupado(null); }
  }
  async function pdf(id: string, titulo: string, fn: () => Promise<string>, extra = '') {
    setOk(null); setErro(null); setOcupado('pdf-' + id);
    try { const csv = await fn(); const w = window.open('', '_blank'); if (!w) { setErro('O navegador bloqueou a janela. Libere pop-ups e tente de novo.'); return; } w.document.write(htmlDeCsv(titulo, csv, [filtrosTxt(), extra].filter(Boolean).join(' · '), String((empresa as any)?.nome ?? ''))); w.document.close(); w.focus(); setTimeout(() => w.print(), 300); }
    catch (e: any) { setErro(e.message ?? 'Não foi possível gerar o relatório.'); } finally { setOcupado(null); }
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
  const Exportar = ({ id, titulo, desc, onPress, testID, onPdf }: { id: string; titulo: string; desc: string; onPress: () => void; testID: string; onPdf?: () => void }) => (
    <View style={{ gap: 6 }}><Texto muted style={{ fontSize: 13 }}>{desc}</Texto><Botao titulo={titulo} variante="secundario" onPress={onPress} carregando={ocupado === id} testID={testID} />{onPdf && Platform.OS === 'web' ? <Botao titulo="Imprimir / salvar em PDF" variante="secundario" onPress={onPdf} carregando={ocupado === 'pdf-' + id} testID={testID + '-pdf'} /> : null}</View>);
  return (
    <Tela>
      <Cabecalho titulo="Relatórios" />
      <Recolhivel titulo={`Filtros · ${PERIODOS.find((p) => p.id === per)?.rotulo ?? ''}`} testID="rel-filtros">
        <Texto muted>Período dos relatórios de O.S. e recebimentos:</Texto>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{PERIODOS.slice(0, 6).map((p) => <Chip key={p.id} rotulo={p.rotulo} ativo={per === p.id} onPress={() => setPer(p.id)} />)}</View>
        {catsUrb.length > 1 ? <><Texto muted>Categoria:</Texto><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}><Chip rotulo="Todas" ativo={!catRel} onPress={() => setCatRel(null)} testID="rel-cat-todas" />{catsUrb.map((c: any) => <Chip key={c.id} rotulo={c.nome} ativo={catRel === c.id} onPress={() => setCatRel(c.id)} testID={`rel-cat-${c.nome}`} />)}</View></> : null}
        <Texto muted>Filtros das O.S. e dos serviços e peças:</Texto>
        <Seletor rotulo="Situação da O.S." opcoes={[{ id: 'andamento', rotulo: perfil.oficina ? 'Em atendimento' : 'Em andamento' }, { id: 'concluida', rotulo: perfil.oficina ? 'Entregues' : 'Finalizadas' }, { id: 'cancelada', rotulo: 'Canceladas' }]} valor={fSit} onChange={setFSit} placeholder="Todas" testID="rel-f-sit" />
        <Seletor rotulo="Tipo de atendimento" opcoes={(tcQ.data?.tipos ?? []).map((x: any) => ({ id: x.id, rotulo: x.nome }))} valor={fTipo} onChange={setFTipo} placeholder="Todos" testID="rel-f-tipo" />
        {perfil.segmento !== 'agro' ? <Seletor rotulo="Marca do equipamento" opcoes={Array.from(new Set(((marcasQ.data ?? []) as any[]).filter((m) => m.ativo).map((m) => m.nome as string))).sort().map((n) => ({ id: n, rotulo: n }))} valor={fMarca} onChange={setFMarca} placeholder="Todas" testID="rel-f-marca" /> : null}
        {perfil.analise.orcamentos ? <Seletor rotulo="Situação do orçamento" opcoes={[{ id: 'rascunho', rotulo: 'Rascunho' }, { id: 'enviado', rotulo: 'Aguardando aprovação' }, { id: 'aprovado', rotulo: 'Aprovado' }, { id: 'recusado', rotulo: 'Recusado' }]} valor={fOrc} onChange={setFOrc} placeholder="Todas" testID="rel-f-orc" /> : null}
      </Recolhivel>
      {ok ? <Sucesso mensagem={ok} /> : null}{erro ? <Erro mensagem={erro} /> : null}
      {pode('os.ver_todas') ? <Categoria id="desempenho" icone="people-outline" cor="#0D9488" titulo="Desempenho por técnico" sub="Indicadores de cada técnico e comparativo da equipe"><DesempenhoRelatorio categoria={catRel} /></Categoria> : null}
      <Categoria id="operacional" icone="clipboard-outline" cor="#2563EB" titulo="Operacional" sub={perfil.oficina ? 'Equipamentos recebidos, em reparo e entregues' : 'Atendimentos e ordens de serviço'}>
        <Exportar id="os" titulo={perfil.relatorios.os} desc={perfil.relatorios.osDescricao} testID="rel-os" onPress={() => gerar('os', `ordens-de-servico-${ini}-a-${fim}.csv`, () => csvOrdens(ini, fim, catRel, perfil.oficina, filtroOs))} onPdf={() => pdf('os', perfil.relatorios.os.replace('Exportar ', '').replace(' (CSV)', ''), () => csvOrdens(ini, fim, catRel, perfil.oficina, filtroOs), extraOs())} />
      </Categoria>
      {perfil.analise.orcamentos ? <Categoria id="orcamentos" icone="document-text-outline" cor="#0284C7" titulo="Orçamentos" sub="Enviados, aprovados e recusados no período">
        <Exportar id="orc" titulo="Exportar orçamentos (CSV)" desc="Número, cliente, situação, datas de criação e aprovação, motivo da recusa e total." testID="rel-orc" onPress={() => gerar('orc', `orcamentos-${ini}-a-${fim}.csv`, () => csvOrcamentos(ini, fim, fOrc))} onPdf={() => pdf('orc', 'Orçamentos', () => csvOrcamentos(ini, fim, fOrc), fOrc ? `Situação do orçamento: ${({ rascunho: 'Rascunho', enviado: 'Aguardando aprovação', aprovado: 'Aprovado', recusado: 'Recusado' } as any)[fOrc] ?? fOrc}` : '')} />
      </Categoria> : null}
      <Categoria id="pecas-servicos" icone="construct-outline" cor="#EA580C" titulo="Peças e serviços" sub={perfil.oficina ? 'Serviços realizados e peças utilizadas nos equipamentos' : 'Serviços executados e peças utilizadas'}>
        <Exportar id="itens" titulo="Exportar serviços e peças (CSV)" desc="Uma linha por serviço ou peça lançada nas O.S. do período, com quantidade e valores." testID="rel-itens" onPress={() => gerar('itens', `servicos-e-pecas-${ini}-a-${fim}.csv`, () => csvServicosPecas(ini, fim, catRel, perfil.oficina))} onPdf={() => pdf('itens', 'Serviços e peças', () => csvServicosPecas(ini, fim, catRel, perfil.oficina))} />
      </Categoria>
      {pode('financeiro.ver') ? <Categoria id="financeiro" icone="stats-chart-outline" cor="#16A34A" titulo="Financeiro" sub="Receitas, despesas e resultados">
        <Exportar id="rec" titulo="Exportar recebimentos (CSV)" desc="Pagamentos e estornos do período, com forma, desconto e juros." testID="rel-rec" onPress={() => gerar('rec', `recebimentos-${ini}-a-${fim}.csv`, () => csvRecebimentos(ini, fim))} onPdf={() => pdf('rec', 'Recebimentos', () => csvRecebimentos(ini, fim))} />
        <Texto muted style={{ fontSize: 13 }}>Rentabilidade e fluxo de caixa estão em Financeiro, aba Análises, com filtros e exportação.</Texto>
      </Categoria> : null}
      <Categoria id="clientes" icone="people-outline" cor="#9333EA" titulo="Clientes" sub="Lista de clientes que você pode ver">
        <Exportar id="cli" titulo="Exportar clientes (CSV)" desc="Cadastro dos clientes que você pode ver." testID="rel-cli" onPress={() => gerar('cli', 'clientes.csv', csvClientes)} onPdf={() => pdf('cli', 'Clientes', csvClientes)} />
      </Categoria>
    </Tela>
  );
}
