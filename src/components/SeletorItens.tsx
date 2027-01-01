import { useSessao } from '../lib/queries/sessao';
import React, { useEffect, useRef, useState, useMemo } from 'react';
import { LayoutAnimation, Platform, Pressable, ScrollView, Text, UIManager, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useCatalogo, filtrarPorCategoria, type Produto } from '../lib/queries/catalogo';
import { formatBRL, parseBRL, type Item } from '../lib/money';
import { ehLinhaAuto } from '../lib/fluxo';
import { useTheme } from '../lib/useTheme';
import { ICONE_TIPO, NOME_TIPO, ORDEM_TIPOS, PLURAL_TIPO, abertosAposRemover, contagens, indicesDoFiltro, posicaoNovoItem, primeiroIncompleto, subtotalItem, totais, type Filtro, type Tipo } from '../lib/itensLista';
import { Botao, Campo, Cartao, Chip, Erro, Texto } from './ui';

if (Platform.OS === 'android') UIManager.setLayoutAnimationEnabledExperimental?.(true);
const anima = () => { try { LayoutAnimation.configureNext(LayoutAnimation.create(180, 'easeInEaseOut', 'opacity')); } catch { /* sem animação */ } };

export type GrupoItens = 'servicos' | 'pecas' | 'despesas';
const GRUPO_TIPOS: Record<GrupoItens, Tipo[]> = { servicos: ['servico'], pecas: ['peca', 'material'], despesas: ['despesa'] };
const AUTO = (i: Item) => ehLinhaAuto(i.descricao); // mão de obra e km automáticos nunca entram na lista editável (evita cobrança em duplicidade)

// Lista de itens reutilizável (orçamento, O.S., serviços adicionais, peças/materiais, despesas): filtros por categoria,
// cartões recolhíveis, adição já na categoria certa, subtotal da categoria e total geral sempre sobre todos os itens.
export function SeletorItens({ itens, onChange, grupo, desconto, salvar, categoriaId }: { itens: Item[]; onChange: (i: Item[]) => void; grupo?: GrupoItens; desconto?: number; salvar?: () => Promise<void>; categoriaId?: string | null }) {
  const t = useTheme(); const { pode } = useSessao(); const podePreco = pode('preco.alterar');
  const tipos = grupo ? GRUPO_TIPOS[grupo] : ORDEM_TIPOS; const elegivel = (i: Item) => !grupo || (tipos.includes(i.tipo) && !AUTO(i));
  const [filtro, setFiltro] = useState<Filtro>('todos'); const [abertos, setAbertos] = useState<number[]>([]); const [escolhendo, setEscolhendo] = useState<null | 'avulso' | 'catalogo'>(null);
  const [catTipo, setCatTipo] = useState<Tipo | null>(null); const [busca, setBusca] = useState(''); const [aviso, setAviso] = useState<string | null>(null);
  const [excluir, setExcluir] = useState<number | null>(null); const [reclass, setReclass] = useState<number | null>(null); const [novo, setNovo] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null); const [novos, setNovos] = useState<number[]>([]); const [errosAceite, setErrosAceite] = useState<Record<number, string>>({}); const [aceitando, setAceitando] = useState<number | null>(null);
  const trava = useRef(false); const refs = useRef<Record<number, any>>({});
  const { data: cat0 } = useCatalogo(busca); const cat = useMemo(() => (cat0 ? filtrarPorCategoria(cat0, categoriaId) : cat0), [cat0, categoriaId]);
  const cont = contagens(itens, tipos, elegivel); const idx = indicesDoFiltro(itens, filtro, elegivel); const tot = totais(itens, filtro, desconto ?? 0, elegivel);
  const filtroAtivo: Filtro = filtro !== 'todos' && !tipos.includes(filtro as Tipo) ? 'todos' : filtro;
  useEffect(() => { if (novo != null && Platform.OS === 'web') { const el = refs.current[novo]; try { el?.scrollIntoView?.({ behavior: 'smooth', block: 'center' }); } catch { /* sem rolagem */ } } }, [novo]);

  const upd = (i: number, p: Partial<Item>) => onChange(itens.map((x, k) => (k === i ? { ...x, ...p } : x)));
  const abrirUm = (i: number) => { anima(); setAbertos((a) => (a.includes(i) ? a.filter((k) => k !== i) : [i])); setExcluir(null); setReclass(null); };
  const inserir = (item: Item) => {
    if (trava.current) return; trava.current = true; setTimeout(() => { trava.current = false; }, 500);
    const pend = primeiroIncompleto(itens, elegivel);
    if (pend >= 0) { setAviso('Preencha a descrição do item anterior antes de adicionar outro. Nada foi apagado.'); anima(); setAbertos([pend]); return; }
    // O item novo entra ANTES das linhas automáticas (mão de obra e KM), que ficam sempre no fim: assim a posição dele não muda depois e ele aparece aberto.
    const pos = posicaoNovoItem(itens, AUTO);
    setAviso(null); anima(); onChange([...itens.slice(0, pos), item, ...itens.slice(pos)]); setAbertos([pos]); setNovo(pos); setNovos((n) => [...n, pos]); setEscolhendo(null); setCatTipo(null); setBusca('');
  };
  const avulso = (c: Tipo) => inserir({ tipo: c, descricao: '', qtd: 1, valor_unit: 0, custo_unit: 0 });
  const doCatalogo = (p: Produto, c: Tipo) => inserir({ tipo: c, descricao: p.descricao, qtd: 1, valor_unit: p.venda, custo_unit: p.custo, produto_id: p.id });
  const categoriaAtual = (): Tipo | null => (filtroAtivo !== 'todos' ? filtroAtivo : tipos.length === 1 ? tipos[0] : null);
  const iniciar = (modo: 'avulso' | 'catalogo') => {
    const c = categoriaAtual(); setAviso(null);
    if (modo === 'avulso') { if (c) avulso(c); else setEscolhendo(escolhendo === 'avulso' ? null : 'avulso'); return; }
    if (c) { setCatTipo(c); setEscolhendo('catalogo'); } else setEscolhendo(escolhendo === 'catalogo' && !catTipo ? null : 'catalogo');
  };
  const remover = (i: number) => { anima(); onChange(itens.filter((_, k) => k !== i)); setAbertos((a) => abertosAposRemover(a, i)); setNovos((a) => abertosAposRemover(a, i)); setExcluir(null); };
  // Aceitar: valida, salva (quando há salvamento remoto) e só então recolhe e confirma.
  const aceitar = async (i: number) => {
    const it = itens[i]; const falta: string[] = []; if (!it.descricao.trim()) falta.push('descrição'); if (!(it.qtd > 0)) falta.push('quantidade');
    if (falta.length) { setErrosAceite((e) => ({ ...e, [i]: `Preencha: ${falta.join(' e ')}.` })); return; }
    setErrosAceite((e) => { const { [i]: _x, ...r } = e; return r; });
    if (salvar) { setAceitando(i); try { await salvar(); } catch (e: any) { setErrosAceite((x) => ({ ...x, [i]: e?.message ?? 'Não foi possível salvar. Seus dados foram mantidos; tente novamente.' })); setAceitando(null); return; } setAceitando(null); }
    const eraNovo = novos.includes(i); anima(); setAbertos((a) => a.filter((k) => k !== i)); setNovos((n) => n.filter((k) => k !== i)); setExcluir(null); setReclass(null);
    setToast(eraNovo ? 'Item adicionado com sucesso!' : 'Item atualizado com sucesso!'); setTimeout(() => setToast(null), 2000);
  };
  const catalogoFiltrado = (cat ?? []).filter((p) => (catTipo === 'servico' ? p.tipo === 'servico' : p.tipo !== 'servico')).slice(0, 8);
  const mostraFiltros = tipos.length > 1; const ref = (k: number) => (r: any) => { refs.current[k] = r; };

  return (
    <View style={{ gap: 8 }} testID="lista-itens">
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}><Texto style={{ fontWeight: '700' }}>{grupo ? 'Itens' : 'Itens do orçamento / O.S.'}</Texto><Texto muted>{cont.todos} {cont.todos === 1 ? 'item' : 'itens'}</Texto></View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
        <Pressable testID="expandir-todos" accessibilityRole="button" accessibilityLabel="Expandir todos" onPress={() => { anima(); setAbertos(idx); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, padding: 6 }}><Ionicons name="chevron-expand-outline" size={18} color={t.fg} /><Texto style={{ fontSize: 13 }}>Expandir</Texto></Pressable>
        <Pressable testID="recolher-todos" accessibilityRole="button" accessibilityLabel="Recolher todos" onPress={() => { anima(); setAbertos((a) => a.filter((k) => !idx.includes(k))); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, padding: 6 }}><Ionicons name="chevron-collapse-outline" size={18} color={t.fg} /><Texto style={{ fontSize: 13 }}>Recolher</Texto></Pressable>
        </View>
      </View>
      {mostraFiltros ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 2 }} testID="filtros-itens">
        <Chip testID="filtro-todos" rotulo={`Todos (${cont.todos})`} ativo={filtroAtivo === 'todos'} onPress={() => { anima(); setFiltro('todos'); }} />
        {tipos.map((x) => <Chip key={x} testID={`filtro-${x}`} rotulo={`${PLURAL_TIPO[x]} (${cont[x]})`} ativo={filtroAtivo === x} onPress={() => { anima(); setFiltro(x); }} />)}
      </ScrollView> : null}
      {!idx.length ? <Cartao><Texto muted testID="itens-vazio">{filtroAtivo === 'todos' ? 'Nenhum item cadastrado ainda.' : `Nenhum item em ${PLURAL_TIPO[filtroAtivo as Tipo]}.`}</Texto></Cartao> : null}
      {idx.map((i) => {
        const it = itens[i]; const aberto = abertos.includes(i); const nome = NOME_TIPO[it.tipo];
        return (
          <View key={i} ref={ref(i)} testID={`item-card-${i}`} style={{ borderWidth: 1, borderColor: aberto ? t.primary : t.border, borderRadius: 14, backgroundColor: t.card, overflow: 'hidden' }}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: aberto }} accessibilityLabel={`${nome}: ${it.descricao || 'sem descrição'}`} onPress={() => abrirUm(i)} testID={`item-cab-${i}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 }}>
              <View style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: t.border, alignItems: 'center', justifyContent: 'center' }}><Ionicons name={ICONE_TIPO[it.tipo] as any} size={20} color={t.fg} /></View>
              <View style={{ flex: 1 }}>
                <Texto muted style={{ fontSize: 12 }}>{nome}</Texto>
                <Text style={{ fontWeight: '700', color: t.fg }} numberOfLines={aberto ? 3 : 1}>{it.descricao || 'Sem descrição'}</Text>
                <Texto muted style={{ fontSize: 12 }}>Qtd: {String(it.qtd).replace('.', ',')} · {formatBRL(it.valor_unit)}/un.</Texto>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 2 }}><Texto style={{ fontWeight: '800', color: t.primary }}>{formatBRL(subtotalItem(it))}</Texto><Ionicons name={aberto ? 'chevron-up' : 'chevron-down'} size={18} color={t.muted} /></View>
            </Pressable>
            {aberto ? (
              <View style={{ padding: 12, paddingTop: 0, gap: 8 }}>
                <Campo rotulo="Descrição" value={it.descricao} onChangeText={(v) => upd(i, { descricao: v })} testID={`item-desc-${i}`} />
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <View style={{ flex: 1 }}><Campo rotulo="Qtd" value={String(it.qtd)} onChangeText={(v) => upd(i, { qtd: Math.max(parseBRL(v), 0) })} keyboardType="decimal-pad" /></View>
                  <View style={{ flex: 2 }}><Campo rotulo={podePreco ? 'Valor unitário (R$)' : 'Valor unitário (R$) — preço do catálogo'} value={it.valor_unit ? String(it.valor_unit).replace('.', ',') : ''} onChangeText={(v) => podePreco && upd(i, { valor_unit: Math.max(parseBRL(v), 0) })} editable={podePreco} keyboardType="decimal-pad" /></View>
                </View>
                <Texto muted>Subtotal: {formatBRL(subtotalItem(it))}</Texto>
                {tipos.length > 1 ? (reclass === i
                  ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{tipos.map((x) => <Chip key={x} rotulo={NOME_TIPO[x]} ativo={it.tipo === x} onPress={() => { upd(i, { tipo: x }); setReclass(null); }} />)}</View>
                  : <Pressable onPress={() => setReclass(i)} accessibilityRole="button"><Texto style={{ color: t.primary, fontWeight: '600' }}>Alterar categoria ({nome})</Texto></Pressable>) : null}
                {errosAceite[i] ? <Erro mensagem={errosAceite[i]} /> : null}
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {excluir === i
                    ? <><Botao titulo="Confirmar exclusão" onPress={() => remover(i)} style={{ flex: 1, minHeight: 44 }} testID={`item-confirmar-${i}`} /><Botao titulo="Cancelar" variante="secundario" onPress={() => setExcluir(null)} style={{ flex: 1, minHeight: 44 }} /></>
                    : <><Botao titulo="Excluir item" variante="secundario" onPress={() => setExcluir(i)} style={{ flex: 1, minHeight: 44 }} testID={`item-excluir-${i}`} /><Botao titulo="Aceitar" onPress={() => void aceitar(i)} carregando={aceitando === i} style={{ flex: 1, minHeight: 44 }} testID={`item-aceitar-${i}`} /></>}
                </View>
              </View>) : null}
          </View>);
      })}
      {toast ? <View testID="itens-toast" accessibilityLiveRegion="polite" style={{ backgroundColor: '#16A34A', borderRadius: 12, padding: 12 }}><Text style={{ color: '#fff', fontWeight: '700' }}>{toast}</Text></View> : null}
      {aviso ? <Texto testID="itens-aviso" style={{ color: '#B45309' }}>{aviso}</Texto> : null}
      {escolhendo && !categoriaAtual() && !(escolhendo === 'catalogo' && catTipo) ? (
        <View testID="nova-categoria" style={{ borderWidth: 2, borderColor: t.primary, borderRadius: 16, padding: 14, gap: 10, backgroundColor: t.card }}>
          <Texto style={{ fontWeight: '800', fontSize: 17 }}>Qual a categoria do novo item?</Texto>
          <Texto muted>Toque em uma opção para continuar.</Texto>
          <View style={{ flexDirection: 'row', gap: 10 }}>{tipos.map((x) => (
            <Pressable key={x} testID={`nova-cat-${x}`} accessibilityRole="button" accessibilityLabel={NOME_TIPO[x]} onPress={() => (escolhendo === 'avulso' ? avulso(x) : setCatTipo(x))}
              style={({ pressed }) => ({ flex: 1, minHeight: 68, borderRadius: 14, backgroundColor: t.primary, alignItems: 'center', justifyContent: 'center', gap: 4, padding: 10, opacity: pressed ? 0.85 : 1 })}>
              <Ionicons name={ICONE_TIPO[x] as any} size={26} color="#fff" /><Text style={{ color: '#fff', fontWeight: '800', fontSize: 17 }}>{NOME_TIPO[x]}</Text>
            </Pressable>))}</View>
          <Pressable accessibilityRole="button" onPress={() => { setEscolhendo(null); setCatTipo(null); }} style={{ alignSelf: 'center', padding: 6 }}><Texto muted>Cancelar</Texto></Pressable>
        </View>) : null}
      {escolhendo === 'catalogo' && catTipo ? (
        <Cartao>
          <Texto style={{ fontWeight: '700' }}>Catálogo · {PLURAL_TIPO[catTipo]}</Texto>
          <Campo rotulo="Buscar no catálogo" value={busca} onChangeText={setBusca} />
          {catalogoFiltrado.map((p) => <Cartao key={p.id} onPress={() => doCatalogo(p, catTipo)}><Texto style={{ fontWeight: '700' }}>{p.descricao}</Texto><Texto muted>{formatBRL(p.venda)}</Texto></Cartao>)}
          {!catalogoFiltrado.length ? <Texto muted>Nada encontrado em {PLURAL_TIPO[catTipo]}. Use “Item avulso”.</Texto> : null}
          <Botao titulo="Fechar catálogo" variante="secundario" onPress={() => { setEscolhendo(null); setCatTipo(null); }} />
        </Cartao>) : null}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Botao titulo="+ Do catálogo" variante="secundario" onPress={() => iniciar('catalogo')} style={{ flex: 1 }} testID="add-catalogo" />
        {podePreco ? <Botao titulo={grupo === 'pecas' ? '+ Adicionar peça' : grupo === 'despesas' ? '+ Adicionar despesa' : grupo === 'servicos' ? '+ Adicionar serviço' : '+ Item avulso'} variante="secundario" onPress={() => iniciar('avulso')} style={{ flex: 1 }} testID="add-avulso" /> : null}
      </View>
      <Cartao testID="itens-totais">
        {filtroAtivo !== 'todos' ? <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Texto muted>Subtotal de {PLURAL_TIPO[filtroAtivo as Tipo]}</Texto><Texto style={{ fontWeight: '700' }} testID="subtotal-categoria">{formatBRL(tot.categoria)}</Texto></View> : null}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Texto muted>Subtotal geral</Texto><Texto style={{ fontWeight: '700' }} testID="subtotal-geral">{formatBRL(tot.geral)}</Texto></View>
        {desconto !== undefined && desconto > 0 ? <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Texto muted>Desconto</Texto><Texto style={{ fontWeight: '700' }}>- {formatBRL(tot.desconto)}</Texto></View> : null}
        {desconto !== undefined ? <><Texto muted>Total geral</Texto><Texto style={{ fontWeight: '800', fontSize: 22, color: t.primary }} testID="total-geral">{formatBRL(tot.total)}</Texto></> : null}
      </Cartao>
    </View>
  );
}

export const itensParaRpc = (itens: Item[]) => itens.filter((i) => i.descricao.trim() && i.qtd > 0).map((i) => ({ tipo: i.tipo, produto_id: i.produto_id ?? null, descricao: i.descricao.trim(), qtd: i.qtd, valor_unit: i.valor_unit, custo_unit: i.custo_unit }));
