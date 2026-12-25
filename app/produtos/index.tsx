import { Tabela } from '../../src/components/Tabela';
import { useLayout } from '../../src/lib/useLayout';
import React, { useMemo, useState } from 'react';
import * as DocumentPicker from 'expo-document-picker';
import { useCatalogo, useImportarProdutos, useSalvarProduto, type Produto } from '../../src/lib/queries/catalogo';
import { margem, parseCsv, validarLinhasProduto } from '../../src/lib/catalogo';
import { useSessao } from '../../src/lib/queries/sessao';
import { Botao, Cabecalho, Campo, Cartao, Chip, Erro, Sucesso, Tela, Texto } from '../../src/components/ui';
import { Seletor } from '../../src/components/Seletor';
import { EsqueletoCartoesOs, EstadoLista } from '../../src/components/EstadosOs';
import { AbasContador, BotaoCartao, BotaoMais, CartaoPadrao, Pilula, casa, useLimite } from '../../src/components/ListaPadrao';
import { formatBRL } from '../../src/lib/money';
import { View } from 'react-native';

const vazio = { descricao: '', codigo: '', tipo: 'produto' as 'produto' | 'servico', unidade: 'un', custo: '', venda: '', categoria: '', fornecedor: '', estoque_minimo: '' };
const num = (s: string) => Number(s.replace(',', '.')) || 0;

export default function Produtos() {
  const L = useLayout(); const { pode } = useSessao(); const gerencia = pode('catalogo.gerenciar');
  const [busca, setBusca] = useState(''); const { data: todos0, isLoading, error, refetch } = useCatalogo(''); const [aba, setAba] = useState('todos'); const [ordem, setOrdem] = useState('az');
  const todos = todos0 ?? [];
  const data = useMemo(() => { const l = todos.filter((p) => (aba === 'todos' || p.tipo === (aba === 'servicos' ? 'servico' : 'produto')) && (!busca.trim() || casa(busca, [p.descricao, p.codigo, p.categoria, p.fornecedor]))); return [...l].sort((a, b) => ordem === 'venda' ? Number(b.venda) - Number(a.venda) : ordem === 'cat' ? String(a.categoria ?? 'zzz').localeCompare(String(b.categoria ?? 'zzz'), 'pt-BR') : a.descricao.localeCompare(b.descricao, 'pt-BR')); }, [todos, aba, busca, ordem]);
  const { limite, mais } = useLimite([aba, busca, ordem]);
  const [f, setF] = useState<(typeof vazio & { id?: string }) | null>(null); const [erroF, setErroF] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null); const [erroImp, setErroImp] = useState<string[]>([]);
  const salvar = useSalvarProduto(); const importar = useImportarProdutos();

  async function enviar() {
    if (!f) return; setErroF(null);
    if (!f.descricao.trim()) return setErroF('Informe a descrição.');
    if (num(f.venda) < 0 || num(f.custo) < 0) return setErroF('Preços não podem ser negativos.');
    try {
      await salvar.mutateAsync({ id: f.id, descricao: f.descricao.trim(), codigo: f.codigo.trim() || null, tipo: f.tipo, unidade: f.unidade || 'un', custo: num(f.custo), venda: num(f.venda), categoria: f.categoria || null, fornecedor: f.fornecedor || null, estoque_minimo: num(f.estoque_minimo) } as any);
      setF(null);
    } catch (e: any) { setErroF(e.message); }
  }
  async function importarArquivo() {
    setMsg(null); setErroImp([]);
    const r = await DocumentPicker.getDocumentAsync({ type: ['text/csv', 'text/comma-separated-values', 'application/vnd.ms-excel', 'text/plain'], copyToCacheDirectory: true });
    if (r.canceled || !r.assets?.[0]) return;
    try {
      const texto = await (await fetch(r.assets[0].uri)).text();
      const { validos, erros } = validarLinhasProduto(parseCsv(texto));
      setErroImp(erros.map((e) => `Linha ${e.linha}: ${e.motivo}`));
      if (validos.length) { const n = await importar.mutateAsync(validos); setMsg(`${n} itens importados.`); }
      else if (!erros.length) setErroImp(['O arquivo não tem linhas para importar. Use as colunas: codigo;descricao;tipo;unidade;custo;venda.']);
    } catch { setErroImp(['Não foi possível ler o arquivo.']); }
  }
  const edit = (p: Produto) => setF({ id: p.id, descricao: p.descricao, codigo: p.codigo ?? '', tipo: p.tipo, unidade: p.unidade, custo: String(p.custo), venda: String(p.venda), categoria: p.categoria ?? '', fornecedor: p.fornecedor ?? '', estoque_minimo: String(p.estoque_minimo) });

  return (
    <Tela>
      <Cabecalho titulo="Produtos e serviços" />
      {!isLoading && todos.length ? <AbasContador abas={[{ id: 'todos', rotulo: 'Todos', n: todos.length }, { id: 'produtos', rotulo: 'Produtos', n: todos.filter((p) => p.tipo === 'produto').length }, { id: 'servicos', rotulo: 'Serviços', n: todos.filter((p) => p.tipo === 'servico').length }]} ativa={aba} onChange={setAba} /> : null}
      <Campo rotulo="Buscar: código, descrição, categoria ou fornecedor" value={busca} onChangeText={setBusca} testID="prod-busca" />
      {todos.length ? <View style={{ maxWidth: 260 }}><Seletor rotulo="Ordenar por" opcoes={[{ id: 'az', rotulo: 'Descrição (A–Z)' }, { id: 'venda', rotulo: 'Maior preço de venda' }, { id: 'cat', rotulo: 'Categoria' }]} valor={ordem} onChange={(v) => setOrdem((v as string) || 'az')} testID="prod-ordem" /></View> : null}
      {gerencia ? <><Botao titulo="+ Novo item" onPress={() => setF({ ...vazio })} /><Botao titulo="Importar CSV" variante="secundario" onPress={importarArquivo} carregando={importar.isPending} /></> : null}
      {msg ? <Sucesso mensagem={msg} /> : null}
      {erroImp.length ? <Erro mensagem={erroImp.slice(0, 8).join('\n') + (erroImp.length > 8 ? `\n… e mais ${erroImp.length - 8}` : '')} /> : null}
      {f ? (
        <Cartao>
          <View style={{ flexDirection: 'row', gap: 8 }}><Chip rotulo="Produto" ativo={f.tipo === 'produto'} onPress={() => setF({ ...f, tipo: 'produto' })} /><Chip rotulo="Serviço" ativo={f.tipo === 'servico'} onPress={() => setF({ ...f, tipo: 'servico' })} /></View>
          <Campo rotulo="Descrição *" value={f.descricao} onChangeText={(v) => setF({ ...f, descricao: v })} testID="prod-desc" />
          <Campo rotulo="Código" value={f.codigo} onChangeText={(v) => setF({ ...f, codigo: v })} />
          <Campo rotulo="Unidade (un, m, h…)" value={f.unidade} onChangeText={(v) => setF({ ...f, unidade: v })} />
          <Campo rotulo="Preço de custo" value={f.custo} onChangeText={(v) => setF({ ...f, custo: v })} keyboardType="decimal-pad" />
          <Campo rotulo="Preço de venda" value={f.venda} onChangeText={(v) => setF({ ...f, venda: v })} keyboardType="decimal-pad" testID="prod-venda" />
          <Texto muted>Margem: {margem(num(f.custo), num(f.venda))}%</Texto>
          <Campo rotulo="Categoria" value={f.categoria} onChangeText={(v) => setF({ ...f, categoria: v })} />
          <Campo rotulo="Fornecedor" value={f.fornecedor} onChangeText={(v) => setF({ ...f, fornecedor: v })} />
          {erroF ? <Erro mensagem={erroF} /> : null}
          <Botao titulo="Salvar item" onPress={enviar} carregando={salvar.isPending} />
          <Botao titulo="Cancelar" variante="secundario" onPress={() => setF(null)} />
        </Cartao>) : null}
      {isLoading ? <EsqueletoCartoesOs /> : error && !todos0 ? <EstadoLista testID="prod-erro" icone="alert-circle-outline" titulo="Não foi possível carregar as informações." texto="Tente novamente em instantes." acao="Tentar novamente" onAcao={() => refetch()} /> :
        !todos.length ? <EstadoLista testID="prod-vazio" icone="pricetags-outline" titulo="Nenhum item cadastrado" texto="Cadastre peças e serviços para usar em orçamentos e O.S." acao={gerencia ? 'Novo item' : undefined} onAcao={() => setF({ ...vazio })} /> :
        !data.length ? <EstadoLista testID="prod-sem-resultado" icone="search-outline" titulo="Nenhum resultado encontrado" texto="Tente alterar sua pesquisa ou escolher outra aba." acao="Limpar filtros" onAcao={() => { setBusca(''); setAba('todos'); }} /> :
        L.desktop ? <Tabela testID="tabela-produtos" linhas={data as any[]} onAbrir={(p: any) => { if (gerencia) edit(p); }} rotuloAbrir="Editar item" ordemInicial={{ coluna: 'descricao' }} colunas={[
          { id: 'descricao', titulo: 'Descrição', flex: 3, render: (p: any) => p.descricao, valor: (p: any) => p.descricao },
          { id: 'tipo', titulo: 'Tipo', flex: 1, render: (p: any) => (p.tipo === 'servico' ? 'Serviço' : 'Produto'), valor: (p: any) => p.tipo },
          { id: 'codigo', titulo: 'Código', flex: 1, render: (p: any) => p.codigo ?? '—', valor: (p: any) => p.codigo },
          { id: 'custo', titulo: 'Custo', flex: 1, alinhar: 'right', render: (p: any) => `R$ ${Number(p.custo).toFixed(2).replace('.', ',')}`, valor: (p: any) => Number(p.custo) },
          { id: 'venda', titulo: 'Venda', flex: 1, alinhar: 'right', render: (p: any) => `R$ ${Number(p.venda).toFixed(2).replace('.', ',')}`, valor: (p: any) => Number(p.venda) },
          { id: 'margem', titulo: 'Margem', flex: 1, alinhar: 'right', render: (p: any) => `${margem(p.custo, p.venda)}%`, valor: (p: any) => Number(margem(p.custo, p.venda)) },
        ]} /> :
        <>
          {data.slice(0, limite).map((p) => (
            <CartaoPadrao key={p.id} testID={`prod-card-${p.id}`} onPress={gerencia ? () => edit(p) : undefined}
              topoEsq={<Pilula rotulo={p.tipo === 'servico' ? 'Serviço' : 'Produto'} cor={p.tipo === 'servico' ? '#7C3AED' : '#2563EB'} fundo={p.tipo === 'servico' ? '#7C3AED1F' : '#2563EB1F'} icone={p.tipo === 'servico' ? 'construct-outline' : 'cube-outline'} />}
              titulo={p.descricao}
              campos={[{ rotulo: 'Código', valor: p.codigo }, { rotulo: 'Categoria', valor: p.categoria }, { rotulo: 'Preço de venda', valor: `${formatBRL(Number(p.venda))} / ${p.unidade}` }, ...(gerencia ? [{ rotulo: 'Custo · margem', valor: `${formatBRL(Number(p.custo))} · ${margem(p.custo, p.venda)}%` }] : [])]}
              rodapeEsq={gerencia ? <BotaoCartao principal testID={`prod-editar-${p.id}`} rotulo="Editar" icone="create-outline" onPress={() => edit(p)} /> : undefined} />))}
          <BotaoMais total={data.length} limite={limite} onMais={mais} />
        </>}
    </Tela>
  );
}
