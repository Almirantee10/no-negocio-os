import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../supabase';
import { useSessao } from './sessao';
import type { CadItem } from '../cadastros';
import { montarSemente } from '../catalogoPadrao';
import { montarSementeV2, montarSementeV3 } from '../catalogoV2';
import { montarSementeUrbano } from '../catalogoUrbano';
import { tiposDaEmpresa } from '../tiposNegocio';
import { TIPOS_EQUIPAMENTO } from '../recebimento';

export type Tabela = 'categorias_equipamento' | 'tipos_equipamento' | 'acessorios' | 'marcas_equipamento' | 'modelos_equipamento';
const COLS: Record<Tabela, string> = { categorias_equipamento: 'id,nome,ordem,ativo,segmento,icone,cor,descricao,personalizada', tipos_equipamento: 'id,nome,ordem,ativo,categoria_id', acessorios: 'id,nome,ordem,ativo,tipos_ids,categoria_id', marcas_equipamento: 'id,nome,ordem,ativo,categoria_id,tipos_ids', modelos_equipamento: 'id,nome,ordem,ativo,marca_id' };
export function useCadastro(tabela: Tabela) {
  const { empresa } = useSessao();
  return useQuery({ queryKey: ['cad', tabela, empresa?.id], enabled: !!empresa, queryFn: async () => {
    const { data, error } = await supabase.from(tabela).select(COLS[tabela]).order('ordem').order('nome'); if (error) throw error;
    return (data ?? []) as unknown as CadItem[]; } });
}
const msg = (e: any, pad: string) => (e?.code === '23505' ? 'Já existe um cadastro com esse nome.' : e?.code === '23503' ? 'Este registro possui itens vinculados. Desative-o em vez de excluir.' : e?.code === 'P0001' || /já foi usado/.test(e?.message ?? '') ? e.message : e?.code === '42501' ? 'Você não tem permissão para alterar este cadastro.' : pad);
export function useCadastroMut(tabela: Tabela) {
  const { empresa } = useSessao(); const qc = useQueryClient(); const inv = () => qc.invalidateQueries({ queryKey: ['cad'] });
  const criar = useMutation({ mutationFn: async (v: Record<string, unknown>) => { const { error } = await supabase.from(tabela).insert({ ...v, empresa_id: empresa!.id }); if (error) throw new Error(msg(error, 'Não foi possível salvar.')); }, onSuccess: inv });
  const editar = useMutation({ mutationFn: async (v: { id: string; nome?: string; ativo?: boolean; tipos_ids?: string[]; categoria_id?: string }) => { const { id, ...c } = v; const { error } = await supabase.from(tabela).update(c).eq('id', id); if (error) throw new Error(msg(error, 'Não foi possível salvar.')); }, onSuccess: inv });
  const ordenar = useMutation({ mutationFn: async (v: { id: string; ordem: number }[]) => { for (const x of v) { const { error } = await supabase.from(tabela).update({ ordem: x.ordem }).eq('id', x.id); if (error) throw new Error('Não foi possível reordenar.'); } }, onSuccess: inv });
  const excluir = useMutation({ mutationFn: async (id: string) => { const { error } = await supabase.from(tabela).delete().eq('id', id); if (error) throw new Error(msg(error, 'Não foi possível excluir.')); }, onSuccess: inv });
  return { criar, editar, ordenar, excluir };
}
// Cadastros padrão: copiados uma única vez para a empresa (nunca restaurados) quando o administrador abre os cadastros.
export function useSemearCadastros() {
  const { empresa, pode, recarregar } = useSessao() as any; const qc = useQueryClient(); const feito = React.useRef(false);
  React.useEffect(() => {
    if (!empresa || feito.current || !pode('config.editar')) return;
    const v1 = !empresa.cadastros_semeados_em; const v2 = !empresa.cadastros_v2_em; const v3 = !empresa.cadastros_v3_em; const vu = tiposDaEmpresa(empresa).includes('urbano') && !empresa.cadastros_urbano_em; if (!v1 && !v2 && !v3 && !vu) return; feito.current = true;
    (async () => {
      if (v1) { const r = await supabase.rpc('cadastros_semear', { p_empresa: empresa.id, p_dados: montarSemente() }); if (r.error) { feito.current = false; return; } }
      // catálogo das 3 categorias principais, já vinculado (uma única vez; empresas novas começam só com elas ativas)
      if (v2) { const r2 = await supabase.rpc('cadastros_semear_v2', { p_empresa: empresa.id, p_dados: montarSementeV2(), p_nova: v1 }); if (r2.error) { feito.current = false; return; } }
      else { const r3 = await supabase.rpc('cadastros_semear_v3', { p_empresa: empresa.id, p_dados: montarSementeV3(), p_nova: false }); if (r3.error) { feito.current = false; return; } }
      // categorias do segmento urbano (empresas já existentes começam com todas desativadas até escolherem; as novas escolhem no cadastro)
      if (vu) { const ru = await supabase.rpc('cadastros_semear_urbano', { p_empresa: empresa.id, p_dados: montarSementeUrbano(), p_ativas: [] }); if (ru.error) { feito.current = false; return; } }
      // categorias principais escolhidas no cadastro: só elas ficam ativas (uma única vez; depois a escolha é limpa)
      const ini = ((empresa as any).categorias_principais_iniciais ?? []) as string[];
      if (ini.length) {
        const ativar = await supabase.from('categorias_equipamento').update({ ativo: true }).eq('empresa_id', empresa.id).in('nome', ini);
        if (!ativar.error) { await supabase.from('categorias_equipamento').update({ ativo: false }).eq('empresa_id', empresa.id).eq('segmento', 'interna').not('nome', 'in', `(${ini.map((n) => `"${n}"`).join(',')})`); await supabase.from('empresas').update({ categorias_principais_iniciais: null }).eq('id', empresa.id); }
      }
      await recarregar(); void qc.invalidateQueries({ queryKey: ['cad'] }); void qc.invalidateQueries({ queryKey: ['checklist-modelos'] }); void qc.invalidateQueries({ queryKey: ['tipos-cat'] }); void qc.invalidateQueries({ queryKey: ['estrutura-cat'] });
    })();
  }, [empresa?.id, empresa?.cadastros_semeados_em, empresa?.cadastros_v2_em, empresa?.cadastros_v3_em, empresa?.cadastros_urbano_em, (empresa as any)?.tipos_negocio?.join(',')]);
}
// Tipos ativos (de categorias ativas) na ordem cadastrada. Empresa sem cadastro algum usa a lista antiga até ser semeada.
export function useTiposAtivos() {
  const q = useCadastro('tipos_equipamento'); const c = useCadastro('categorias_equipamento'); const todos = q.data ?? [];
  const catsAtivas = new Set((c.data ?? []).filter((x) => x.ativo).map((x) => x.id));
  const ativos = todos.filter((x) => x.ativo && (!x.categoria_id || catsAtivas.has(x.categoria_id)));
  const usaPadrao = !q.isLoading && todos.length === 0;
  return { isLoading: q.isLoading || c.isLoading, usaPadrao, tipos: usaPadrao ? TIPOS_EQUIPAMENTO.map((n) => ({ id: n, nome: n, ordem: 0, ativo: true, categoria_id: null as string | null })) : ativos };
}

// Vínculo individual equipamento ↔ acessório (um acessório pode estar em vários equipamentos).
export type Vinculo = { tipo_id: string; acessorio_id: string; ordem: number };
export function useVinculos() {
  const { empresa } = useSessao();
  return useQuery({ queryKey: ['cad', 'vinculos', empresa?.id], enabled: !!empresa, queryFn: async () => {
    const { data, error } = await supabase.from('tipo_acessorios').select('tipo_id,acessorio_id,ordem').order('ordem'); if (error) throw error; return (data ?? []) as Vinculo[]; } });
}
export function useVinculosMut() {
  const { empresa } = useSessao(); const qc = useQueryClient(); const inv = () => qc.invalidateQueries({ queryKey: ['cad'] });
  const adicionar = useMutation({ mutationFn: async (v: { tipo_id: string; ids: string[]; ordemInicial: number }) => {
    if (!v.ids.length) return; const { error } = await supabase.from('tipo_acessorios').upsert(v.ids.map((id, i) => ({ empresa_id: empresa!.id, tipo_id: v.tipo_id, acessorio_id: id, ordem: v.ordemInicial + i })), { ignoreDuplicates: true, onConflict: 'tipo_id,acessorio_id' });
    if (error) throw new Error('Não foi possível salvar os vínculos.'); }, onSuccess: inv });
  const remover = useMutation({ mutationFn: async (v: { tipo_id: string; acessorio_id: string }) => { const { error } = await supabase.from('tipo_acessorios').delete().eq('tipo_id', v.tipo_id).eq('acessorio_id', v.acessorio_id); if (error) throw new Error('Não foi possível remover o vínculo.'); }, onSuccess: inv });
  const ordenar = useMutation({ mutationFn: async (v: { tipo_id: string; lista: { acessorio_id: string; ordem: number }[] }) => { for (const x of v.lista) { const { error } = await supabase.from('tipo_acessorios').update({ ordem: x.ordem }).eq('tipo_id', v.tipo_id).eq('acessorio_id', x.acessorio_id); if (error) throw new Error('Não foi possível reordenar.'); } }, onSuccess: inv });
  return { adicionar, remover, ordenar };
}
