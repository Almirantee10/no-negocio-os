import React, { useState } from 'react';
import { View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../src/lib/supabase';
import { useSessao } from '../../src/lib/queries/sessao';
import { useCadastro } from '../../src/lib/queries/cadastros';
import { tiposDaEmpresa } from '../../src/lib/tiposNegocio';
import { CadastrosCabecalho, useCategoriaSel } from '../../src/components/CadastrosCabecalho';
import { Botao, Cabecalho, Campo, Cartao, Carregando, Chip, Erro, Sucesso, Tela, Texto } from '../../src/components/ui';

type Item = { segmentos?: string[] | null; id: string; nome: string; ativo: boolean; ordem: number; categorias_ids: string[]; tipos_equipamento_ids: string[] };

// Tipos de atendimento. Para a assistência interna, cada um pertence a uma ou mais categorias principais e a tipos de equipamento específicos.
export default function Atendimentos() {
  const { empresa, pode } = useSessao(); const qc = useQueryClient(); const porCat = tiposDaEmpresa(empresa).includes('interna'); const { catId } = useCategoriaSel(); const tiposEq = useCadastro('tipos_equipamento');
  const [nome, setNome] = useState(''); const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null); const [salvando, setSalvando] = useState(false); const [aberto, setAberto] = useState<string | null>(null);
  const podeEditar = pode('config.editar');
  const { data, isLoading } = useQuery({ queryKey: ['cad', 'atend', empresa?.id], enabled: !!empresa, queryFn: async () => { const { data, error } = await supabase.from('tipos_atendimento').select('id,nome,ativo,ordem,segmentos,categorias_ids,tipos_equipamento_ids').order('ordem').order('nome'); if (error) throw error; return data as Item[]; } });
  const refresh = () => { void qc.invalidateQueries({ queryKey: ['cad'] }); void qc.invalidateQueries({ queryKey: ['tipos-cat'] }); void qc.invalidateQueries({ queryKey: ['estrutura-cat'] }); void qc.invalidateQueries({ queryKey: ['cad-vinc'] }); };
  const lista = (data ?? []).filter((i) => !porCat || !catId || !(i.segmentos ?? []).includes('interna') || i.categorias_ids.includes(catId));
  const tiposDaCat = (tiposEq.data ?? []).filter((t) => t.ativo && (!porCat || t.categoria_id === catId));
  async function salvar() {
    setErro(null); setOk(null); const n = nome.trim();
    if (n.length < 2) return setErro('Informe o nome (mínimo 2 caracteres).');
    if ((data ?? []).some((i) => i.nome.toLowerCase() === n.toLowerCase())) return setErro('Já existe um tipo de atendimento com esse nome.');
    setSalvando(true);
    const { error } = await supabase.from('tipos_atendimento').insert({ empresa_id: empresa!.id, nome: n, ordem: (data ?? []).reduce((m, x) => Math.max(m, x.ordem + 1), 0), ...(porCat ? { segmentos: ['interna'], categorias_ids: catId ? [catId] : [] } : {}) });
    setSalvando(false);
    if (error) return setErro(error.code === '23505' ? 'Já existe um tipo de atendimento com esse nome.' : 'Não foi possível salvar. Verifique sua permissão e tente de novo.');
    setNome(''); setOk('Tipo de atendimento salvo na categoria selecionada.'); refresh();
  }
  async function alterar(i: Item, patch: Partial<Item>) { setErro(null); const { error } = await supabase.from('tipos_atendimento').update(patch).eq('id', i.id); if (error) setErro('Não foi possível alterar.'); else refresh(); }
  async function excluir(i: Item) { setErro(null); const { error } = await supabase.from('tipos_atendimento').delete().eq('id', i.id); if (error) setErro(error.code === '23503' ? 'Este tipo já foi usado em O.S. Desative-o em vez de excluir.' : 'Não foi possível excluir.'); else refresh(); }
  async function mover(i: Item, d: -1 | 1) { const l = lista; const k = l.findIndex((x) => x.id === i.id); const o = l[k + d]; if (!o) return; await supabase.from('tipos_atendimento').update({ ordem: o.ordem }).eq('id', i.id); await supabase.from('tipos_atendimento').update({ ordem: i.ordem }).eq('id', o.id); refresh(); }
  return (
    <Tela>
      {porCat ? <CadastrosCabecalho aba="tipos" /> : <Cabecalho titulo="Cadastros" />}
      <Texto muted>{porCat ? 'Tipos de atendimento da categoria. Cada um vale só para os equipamentos vinculados e define quais serviços específicos aparecem na O.S.' : 'Tipos de atendimento usados na abertura da O.S.'}</Texto>
      {podeEditar ? <Cartao><Campo rotulo="Novo tipo de atendimento" value={nome} onChangeText={setNome} testID="cad-nome" placeholder="Nome" />
        {erro ? <Erro mensagem={erro} /> : null}{ok ? <Sucesso mensagem={ok} /> : null}
        <Botao titulo="Salvar" onPress={salvar} carregando={salvando} testID="cad-salvar" /></Cartao> : <Texto muted>Somente quem gerencia o negócio pode cadastrar.</Texto>}
      {isLoading ? <Carregando /> : lista.map((i) => (
        <Cartao key={i.id} testID={`atend-${i.nome}`}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <Texto style={{ flex: 1, minWidth: 140, fontWeight: '700', opacity: i.ativo ? 1 : 0.5 }}>{i.nome}{i.ativo ? '' : ' (inativo)'}</Texto>
          {podeEditar ? <>
            {porCat ? <Botao titulo={`Equipamentos (${i.tipos_equipamento_ids.filter((t) => tiposDaCat.some((x) => x.id === t)).length})`} variante="secundario" onPress={() => setAberto(aberto === i.id ? null : i.id)} style={{ minHeight: 40 }} testID={`atend-eq-${i.nome}`} /> : null}
            <Botao titulo="↑" variante="secundario" onPress={() => mover(i, -1)} style={{ minHeight: 40, minWidth: 44 }} /><Botao titulo="↓" variante="secundario" onPress={() => mover(i, 1)} style={{ minHeight: 40, minWidth: 44 }} />
            <Botao titulo={i.ativo ? 'Desativar' : 'Ativar'} variante="secundario" onPress={() => alterar(i, { ativo: !i.ativo })} style={{ minHeight: 40 }} />
            <Botao titulo="Excluir" variante="secundario" onPress={() => excluir(i)} style={{ minHeight: 40 }} testID={`atend-excluir-${i.nome}`} /></> : null}</View>
          {aberto === i.id ? <View style={{ gap: 6 }}><Texto muted>Equipamentos desta categoria que recebem este atendimento:</Texto>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{tiposDaCat.map((t) => { const on = i.tipos_equipamento_ids.includes(t.id); return <Chip key={t.id} rotulo={t.nome} ativo={on} testID={`atend-vinc-${i.nome}-${t.nome}`} onPress={() => alterar(i, { tipos_equipamento_ids: on ? i.tipos_equipamento_ids.filter((x) => x !== t.id) : [...i.tipos_equipamento_ids, t.id] })} />; })}</View></View> : null}
        </Cartao>))}
      {!isLoading && !lista.length ? <Texto muted>Nenhum registro vinculado a esta categoria.</Texto> : null}
    </Tela>
  );
}
