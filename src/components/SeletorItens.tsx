import { useSessao } from '../lib/queries/sessao';
import React, { useState } from 'react';
import { View } from 'react-native';
import { useCatalogo, type Produto } from '../lib/queries/catalogo';
import { formatBRL, parseBRL, type Item } from '../lib/money';
import { ROTULO_MAO_OBRA, ROTULO_DESLOC } from '../lib/fluxo';
import { Botao, Campo, Cartao, Chip, Texto } from './ui';

const TIPOS: { id: Item['tipo']; nome: string }[] = [{ id: 'servico', nome: 'Serviço' }, { id: 'peca', nome: 'Peça' }, { id: 'material', nome: 'Material' }, { id: 'deslocamento', nome: 'Deslocamento' }, { id: 'despesa', nome: 'Despesa' }];

export type GrupoItens = 'servicos' | 'pecas' | 'despesas';
const GRUPO_TIPOS: Record<GrupoItens, Item['tipo'][]> = { servicos: ['servico'], pecas: ['peca', 'material'], despesas: ['despesa'] };
const AUTO = (i: Item) => i.descricao === ROTULO_MAO_OBRA || i.descricao === ROTULO_DESLOC;
export function SeletorItens({ itens, onChange, grupo }: { itens: Item[]; onChange: (i: Item[]) => void; grupo?: GrupoItens }) {
  const visivel = (it: Item) => !grupo || (GRUPO_TIPOS[grupo].includes(it.tipo) && !AUTO(it));
  const tipoPadrao: Item['tipo'] = grupo ? GRUPO_TIPOS[grupo][0] : 'servico';
  const tiposEdit = grupo ? TIPOS.filter((t) => GRUPO_TIPOS[grupo].includes(t.id)) : TIPOS;
  const [catalogo, setCatalogo] = useState(false); const [busca, setBusca] = useState('');
  const { data } = useCatalogo(busca); const { pode } = useSessao(); const podePreco = pode('preco.alterar');
  const upd = (i: number, p: Partial<Item>) => onChange(itens.map((x, k) => (k === i ? { ...x, ...p } : x)));
  const add = (p: Produto) => { onChange([...itens, { tipo: grupo === 'pecas' ? 'peca' : p.tipo === 'servico' ? 'servico' : 'peca', descricao: p.descricao, qtd: 1, valor_unit: p.venda, custo_unit: p.custo, produto_id: p.id }]); setCatalogo(false); setBusca(''); };
  return (
    <View style={{ gap: 10 }}>
      {!grupo ? <Texto style={{ fontWeight: '700' }}>Itens</Texto> : null}
      {itens.map((it, i) => !visivel(it) ? null : (
        <Cartao key={i}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{tiposEdit.length > 1 ? tiposEdit.map((t) => <Chip key={t.id} rotulo={t.nome} ativo={it.tipo === t.id} onPress={() => upd(i, { tipo: t.id })} />) : null}</View>
          <Campo rotulo="Descrição" value={it.descricao} onChangeText={(v) => upd(i, { descricao: v })} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}><Campo rotulo="Qtd" value={String(it.qtd)} onChangeText={(v) => upd(i, { qtd: Math.max(parseBRL(v), 0) })} keyboardType="decimal-pad" /></View>
            <View style={{ flex: 2 }}><Campo rotulo={podePreco ? 'Valor unitário (R$)' : 'Valor unitário (R$) — preço do catálogo'} value={it.valor_unit ? String(it.valor_unit).replace('.', ',') : ''} onChangeText={(v) => podePreco && upd(i, { valor_unit: Math.max(parseBRL(v), 0) })} editable={podePreco} keyboardType="decimal-pad" /></View>
          </View>
          <Texto muted>Subtotal: {formatBRL(Math.round(it.qtd * it.valor_unit * 100) / 100)}</Texto>
          <Botao titulo="Remover item" variante="secundario" onPress={() => onChange(itens.filter((_, k) => k !== i))} style={{ minHeight: 40 }} />
        </Cartao>))}
      {catalogo ? (
        <Cartao>
          <Campo rotulo="Buscar no catálogo" value={busca} onChangeText={setBusca} />
          {(data ?? []).slice(0, 8).map((p) => <Cartao key={p.id} onPress={() => add(p)}><Texto style={{ fontWeight: '700' }}>{p.descricao}</Texto><Texto muted>{formatBRL(p.venda)}</Texto></Cartao>)}
          {!data?.length ? <Texto muted>Nada encontrado. Use “Item avulso”.</Texto> : null}
          <Botao titulo="Fechar catálogo" variante="secundario" onPress={() => setCatalogo(false)} />
        </Cartao>) : <Botao titulo="+ Do catálogo" variante="secundario" onPress={() => setCatalogo(true)} />}
      {podePreco ? <Botao titulo={grupo === 'pecas' ? '+ Adicionar peça' : grupo === 'despesas' ? '+ Adicionar despesa' : grupo === 'servicos' ? '+ Adicionar serviço' : '+ Item avulso'} variante="secundario" onPress={() => onChange([...itens, { tipo: tipoPadrao, descricao: '', qtd: 1, valor_unit: 0, custo_unit: 0 }])} /> : null}
    </View>
  );
}

export const itensParaRpc = (itens: Item[]) => itens.filter((i) => i.descricao.trim() && i.qtd > 0).map((i) => ({ tipo: i.tipo, produto_id: i.produto_id ?? null, descricao: i.descricao.trim(), qtd: i.qtd, valor_unit: i.valor_unit, custo_unit: i.custo_unit }));
