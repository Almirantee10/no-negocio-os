import { Tabela } from '../../src/components/Tabela';
import { useLayout } from '../../src/lib/useLayout';
import React, { useState } from 'react';
import * as DocumentPicker from 'expo-document-picker';
import { useCatalogo, useImportarProdutos, useSalvarProduto, type Produto } from '../../src/lib/queries/catalogo';
import { margem, parseCsv, validarLinhasProduto } from '../../src/lib/catalogo';
import { useSessao } from '../../src/lib/queries/sessao';
import { Botao, Cabecalho, Campo, Cartao, Carregando, Chip, EstadoVazio, Erro, Sucesso, Tela, Texto } from '../../src/components/ui';
import { View } from 'react-native';

const vazio = { descricao: '', codigo: '', tipo: 'produto' as 'produto' | 'servico', unidade: 'un', custo: '', venda: '', categoria: '', fornecedor: '', estoque_minimo: '' };
const num = (s: string) => Number(s.replace(',', '.')) || 0;

export default function Produtos() {
  const L = useLayout(); const { pode } = useSessao(); const gerencia = pode('catalogo.gerenciar');
  const [busca, setBusca] = useState(''); const { data, isLoading, error, refetch } = useCatalogo(busca);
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
      <Campo rotulo="Buscar por nome ou código" value={busca} onChangeText={setBusca} />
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
      {isLoading ? <Carregando /> : error ? <Erro mensagem="Não foi possível carregar o catálogo." onTentar={() => refetch()} /> :
        !data?.length ? <EstadoVazio titulo="Catálogo vazio" texto="Cadastre peças e serviços para usar em orçamentos e O.S." /> :
        L.desktop ? <Tabela testID="tabela-produtos" linhas={data as any[]} onAbrir={(p: any) => { if (gerencia) edit(p); }} rotuloAbrir="Editar item" ordemInicial={{ coluna: 'descricao' }} colunas={[
          { id: 'descricao', titulo: 'Descrição', flex: 3, render: (p: any) => p.descricao, valor: (p: any) => p.descricao },
          { id: 'tipo', titulo: 'Tipo', flex: 1, render: (p: any) => (p.tipo === 'servico' ? 'Serviço' : 'Produto'), valor: (p: any) => p.tipo },
          { id: 'codigo', titulo: 'Código', flex: 1, render: (p: any) => p.codigo ?? '—', valor: (p: any) => p.codigo },
          { id: 'custo', titulo: 'Custo', flex: 1, alinhar: 'right', render: (p: any) => `R$ ${Number(p.custo).toFixed(2).replace('.', ',')}`, valor: (p: any) => Number(p.custo) },
          { id: 'venda', titulo: 'Venda', flex: 1, alinhar: 'right', render: (p: any) => `R$ ${Number(p.venda).toFixed(2).replace('.', ',')}`, valor: (p: any) => Number(p.venda) },
          { id: 'margem', titulo: 'Margem', flex: 1, alinhar: 'right', render: (p: any) => `${margem(p.custo, p.venda)}%`, valor: (p: any) => Number(margem(p.custo, p.venda)) },
        ]} /> :
        data.map((p) => (
          <Cartao key={p.id} onPress={gerencia ? () => edit(p) : undefined}>
            <Texto style={{ fontWeight: '700' }}>{p.descricao}</Texto>
            <Texto muted>{p.tipo === 'servico' ? 'Serviço' : 'Produto'}{p.codigo ? ` · ${p.codigo}` : ''} · R$ {p.venda.toFixed(2).replace('.', ',')} · margem {margem(p.custo, p.venda)}%</Texto>
          </Cartao>))}
    </Tela>
  );
}
