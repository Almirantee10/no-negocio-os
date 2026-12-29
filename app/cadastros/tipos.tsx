import React, { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../src/lib/useTheme';
import { BotaoIcone, ToggleAtivo, type TipoAcao } from '../../src/components/BotaoIcone';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../src/lib/supabase';
import { useSessao } from '../../src/lib/queries/sessao';
import { useCadastro } from '../../src/lib/queries/cadastros';
import { tiposDaEmpresa } from '../../src/lib/tiposNegocio';
import { modoAgro, usaCategorias, segDaCat } from '../../src/lib/categoriasSeg';
import { CadastrosCabecalho, useCategoriaSel } from '../../src/components/CadastrosCabecalho';
import { Botao, Cabecalho, Campo, Cartao, Carregando, Chip, Erro, Sucesso, Tela, Texto } from '../../src/components/ui';

type Item = { segmentos?: string[] | null; id: string; nome: string; ativo: boolean; ordem: number; categorias_ids: string[]; tipos_equipamento_ids: string[] };

// Tipos de atendimento. Para a assistência interna, cada um pertence a uma ou mais categorias principais e a tipos de equipamento específicos.
export default function Atendimentos() {
  const { empresa, pode } = useSessao(); const qc = useQueryClient(); const porCat = usaCategorias(empresa as any); const { catId } = useCategoriaSel(); const tiposEq = useCadastro('tipos_equipamento'); const catsEq = useCadastro('categorias_equipamento'); const catSeg = segDaCat((catsEq.data ?? []).find((c) => c.id === catId));
  const [nome, setNome] = useState(''); const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null); const [salvando, setSalvando] = useState(false); const [aberto, setAberto] = useState<string | null>(null);
  const podeEditar = pode('config.editar') || pode('catalogo.gerenciar'); const t = useTheme(); const claro = t.claro; const [edit, setEdit] = useState<string | null>(null); const [nomeEd, setNomeEd] = useState('');
  const { data, isLoading } = useQuery({ queryKey: ['cad', 'atend', empresa?.id], enabled: !!empresa, queryFn: async () => { const { data, error } = await supabase.from('tipos_atendimento').select('id,nome,ativo,ordem,segmentos,categorias_ids,tipos_equipamento_ids').order('ordem').order('nome'); if (error) throw error; return data as Item[]; } });
  const refresh = () => { void qc.invalidateQueries({ queryKey: ['cad'] }); void qc.invalidateQueries({ queryKey: ['tipos-cat'] }); void qc.invalidateQueries({ queryKey: ['estrutura-cat'] }); void qc.invalidateQueries({ queryKey: ['cad-vinc'] }); };
  // Cadastro antigo do segmento urbano sem categoria aparece em todas, marcado, para o usuário vincular manualmente (nada é vinculado sozinho).
  const semCat = (i: Item) => catSeg === 'urbano' && (i.segmentos ?? []).includes('urbano') && !(i.categorias_ids ?? []).length;
  const lista = (data ?? []).filter((i) => (!modoAgro(empresa as any) || !(i.segmentos ?? []).length || (i.segmentos ?? []).includes('agro')) && (!porCat || !catId || !(i.segmentos ?? []).includes(catSeg) || i.categorias_ids.includes(catId) || semCat(i)));
  const tiposDaCat = (tiposEq.data ?? []).filter((t) => t.ativo && (!porCat || t.categoria_id === catId));
  async function salvar() {
    setErro(null); setOk(null); const n = nome.trim();
    if (n.length < 2) return setErro('Informe o nome (mínimo 2 caracteres).');
    if ((data ?? []).some((i) => i.nome.toLowerCase() === n.toLowerCase())) return setErro('Já existe um tipo de atendimento com esse nome.');
    setSalvando(true);
    const { error } = await supabase.from('tipos_atendimento').insert({ empresa_id: empresa!.id, nome: n, ordem: (data ?? []).reduce((m, x) => Math.max(m, x.ordem + 1), 0), ...(porCat ? { segmentos: [catSeg], categorias_ids: catId ? [catId] : [], ...(catSeg === 'urbano' ? { tipos_equipamento_ids: tiposDaCat.map((x) => x.id) } : {}) } : {}) });
    setSalvando(false);
    if (error) return setErro(error.code === '23505' ? 'Já existe um tipo de atendimento com esse nome.' : 'Não foi possível salvar. Verifique sua permissão e tente de novo.');
    setNome(''); setOk('Tipo de atendimento salvo na categoria selecionada.'); refresh();
  }
  async function alterar(i: Item, patch: Partial<Item>) { setErro(null); const { error } = await supabase.from('tipos_atendimento').update(patch).eq('id', i.id); if (error) setErro('Não foi possível alterar.'); else refresh(); }
  async function excluir(i: Item) { setErro(null); const { error } = await supabase.from('tipos_atendimento').delete().eq('id', i.id); if (error) setErro(error.code === '23503' ? 'Este tipo já foi usado em O.S. Desative-o em vez de excluir.' : 'Não foi possível excluir.'); else refresh(); }
  async function mover(i: Item, d: -1 | 1) { const l = lista; const k = l.findIndex((x) => x.id === i.id); const o = l[k + d]; if (!o) return; await supabase.from('tipos_atendimento').update({ ordem: o.ordem }).eq('id', i.id); await supabase.from('tipos_atendimento').update({ ordem: i.ordem }).eq('id', o.id); refresh(); }
  return (
    <Tela>
      {porCat || modoAgro(empresa as any) ? <CadastrosCabecalho aba="tipos" /> : <Cabecalho titulo="Cadastros" />}
      <Texto muted>{porCat ? 'Tipos de atendimento da categoria. Cada um vale só para os equipamentos vinculados e define quais serviços específicos aparecem na O.S.' : 'Tipos de atendimento usados na abertura da O.S.'}</Texto>
      {podeEditar ? <Cartao><Campo rotulo="Novo tipo de atendimento" value={nome} onChangeText={setNome} testID="cad-nome" placeholder="Nome" />
        {erro ? <Erro mensagem={erro} /> : null}{ok ? <Sucesso mensagem={ok} /> : null}
        <Botao titulo="Salvar" onPress={salvar} carregando={salvando} testID="cad-salvar" /></Cartao> : <Texto muted>Somente quem gerencia o negócio pode cadastrar.</Texto>}
      {isLoading ? <Carregando /> : lista.map((i) => { const nEq = i.tipos_equipamento_ids.filter((x) => tiposDaCat.some((e) => e.id === x)).length; return (
        <View key={i.id} testID={`atend-${i.nome}`} style={{ borderRadius: 14, borderWidth: 1, borderColor: t.border, backgroundColor: t.card, padding: 12, gap: 8, opacity: i.ativo ? 1 : 0.7 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: '#D97706' + (claro ? '1A' : '33'), alignItems: 'center', justifyContent: 'center' }}><Ionicons name="construct-outline" size={22} color="#D97706" /></View>
            <View style={{ flex: 1 }}><Text style={{ color: t.fg, fontWeight: '700', fontSize: 17 }}>{i.nome}</Text>
              <Text style={{ color: i.ativo ? '#16A34A' : t.muted, fontSize: 14 }}>{i.ativo ? 'Ativo' : 'Inativo'}{porCat ? ` · ${nEq} equipamento${nEq === 1 ? '' : 's'}` : ''}{semCat(i) ? ' · Sem categoria' : ''}</Text></View>
            {podeEditar ? <ToggleAtivo ativo={i.ativo} testID={`atend-${i.ativo ? 'desativar' : 'ativar'}-${i.nome}`} rotulo={`${i.ativo ? 'Desativar' : 'Ativar'} ${i.nome}`} onPress={() => alterar(i, { ativo: !i.ativo })} /> : null}
          </View>
          {semCat(i) && podeEditar && catId ? <Pressable testID={`atend-vincular-cat-${i.nome}`} onPress={() => alterar(i, { categorias_ids: [catId], tipos_equipamento_ids: tiposDaCat.map((x) => x.id) })} style={{ minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: '#16A34A', alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#16A34A', fontWeight: '700' }}>Vincular a esta categoria</Text></Pressable> : null}
          {edit === i.id ? (<View style={{ gap: 8 }}>
            <TextInput testID="atend-edit-nome" accessibilityLabel="Nome" value={nomeEd} onChangeText={setNomeEd} style={{ minHeight: 46, borderRadius: 999, borderWidth: 1, borderColor: t.border, paddingHorizontal: 16, color: t.fg, fontSize: 16 }} />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable onPress={() => setEdit(null)} style={{ flex: 1, minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: t.border, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: t.fg, fontWeight: '700' }}>Cancelar</Text></Pressable>
              <Pressable testID="atend-edit-salvar" onPress={async () => { const n = nomeEd.trim(); if (n.length < 2) return setErro('Informe o nome (mínimo 2 caracteres).'); await alterar(i, { nome: n }); setEdit(null); }} style={{ flex: 1, minHeight: 44, borderRadius: 12, backgroundColor: t.primary, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: t.onPrimary, fontWeight: '700' }}>Salvar</Text></Pressable></View>
          </View>) : podeEditar ? (<View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 4 }}>
            {([
              ...(porCat ? [['vincular', 'Equipamentos', () => setAberto(aberto === i.id ? null : i.id), `atend-eq-${i.nome}`]] : []),
              ['subir', 'Subir', () => mover(i, -1), `atend-subir-${i.nome}`],
              ['descer', 'Descer', () => mover(i, 1), `atend-descer-${i.nome}`],
              ['editar', 'Editar', () => { setEdit(i.id); setNomeEd(i.nome); }, `atend-editar-${i.nome}`],
              ['excluir', 'Excluir', () => excluir(i), `atend-excluir-${i.nome}`],
            ] as [TipoAcao, string, () => void, string][]).map(([tp, rot, fn, tid]) => <BotaoIcone key={rot} tipo={tp} testID={tid} rotulo={`${rot} ${i.nome}`} onPress={fn} destaque={tp === 'vincular' && aberto === i.id} />)}
          </View>) : null}
          {aberto === i.id ? <View style={{ gap: 6 }}><Texto muted>Equipamentos desta categoria que recebem este atendimento:</Texto>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{tiposDaCat.map((t) => { const on = i.tipos_equipamento_ids.includes(t.id); return <Chip key={t.id} rotulo={t.nome} ativo={on} testID={`atend-vinc-${i.nome}-${t.nome}`} onPress={() => alterar(i, { tipos_equipamento_ids: on ? i.tipos_equipamento_ids.filter((x) => x !== t.id) : [...i.tipos_equipamento_ids, t.id] })} />; })}</View></View> : null}
        </View>); })}
      {!isLoading && !lista.length ? <Texto muted>Nenhum registro vinculado a esta categoria.</Texto> : null}
    </Tela>
  );
}
