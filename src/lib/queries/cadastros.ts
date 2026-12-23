import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../supabase';
import { useSessao } from './sessao';
import type { CadItem } from '../cadastros';

export type Tabela = 'tipos_equipamento' | 'acessorios';
export function useCadastro(tabela: Tabela) {
  const { empresa } = useSessao();
  return useQuery({ queryKey: ['cad', tabela, empresa?.id], enabled: !!empresa, queryFn: async () => {
    const cols = tabela === 'acessorios' ? 'id,nome,ordem,ativo,tipos_ids' : 'id,nome,ordem,ativo';
    const { data, error } = await supabase.from(tabela).select(cols).order('ordem').order('nome'); if (error) throw error;
    return (data ?? []) as unknown as CadItem[]; } });
}
const msg = (e: any, pad: string) => (e?.code === '23505' ? 'Já existe um cadastro com esse nome.' : e?.code === 'P0001' || /já foi usado/.test(e?.message ?? '') ? e.message : e?.code === '42501' ? 'Você não tem permissão para alterar este cadastro.' : pad);
export function useCadastroMut(tabela: Tabela) {
  const { empresa } = useSessao(); const qc = useQueryClient(); const inv = () => qc.invalidateQueries({ queryKey: ['cad', tabela] });
  const criar = useMutation({ mutationFn: async (v: { nome: string; ordem: number; tipos_ids?: string[] }) => { const { error } = await supabase.from(tabela).insert({ ...v, empresa_id: empresa!.id }); if (error) throw new Error(msg(error, 'Não foi possível salvar.')); }, onSuccess: inv });
  const criarVarios = useMutation({ mutationFn: async (v: { nome: string; ordem: number }[]) => { const { error } = await supabase.from(tabela).upsert(v.map((x) => ({ ...x, empresa_id: empresa!.id }))); if (error) throw new Error(msg(error, 'Não foi possível adicionar as sugestões.')); }, onSuccess: inv });
  const editar = useMutation({ mutationFn: async (v: { id: string; nome?: string; ativo?: boolean; tipos_ids?: string[] }) => { const { id, ...c } = v; const { error } = await supabase.from(tabela).update(c).eq('id', id); if (error) throw new Error(msg(error, 'Não foi possível salvar.')); }, onSuccess: inv });
  const ordenar = useMutation({ mutationFn: async (v: { id: string; ordem: number }[]) => { for (const x of v) { const { error } = await supabase.from(tabela).update({ ordem: x.ordem }).eq('id', x.id); if (error) throw new Error('Não foi possível reordenar.'); } }, onSuccess: inv });
  const excluir = useMutation({ mutationFn: async (id: string) => { const { error } = await supabase.from(tabela).delete().eq('id', id); if (error) throw new Error(msg(error, 'Não foi possível excluir.')); }, onSuccess: inv });
  return { criar, criarVarios, editar, ordenar, excluir };
}

import { TIPOS_EQUIPAMENTO } from '../recebimento';
// Tipos ativos da empresa, na ordem cadastrada. Empresa sem nenhum cadastro ainda usa a lista inicial (sugestão) até cadastrar os seus.
export function useTiposAtivos() {
  const q = useCadastro('tipos_equipamento'); const todos = q.data ?? [];
  const ativos = todos.filter((x) => x.ativo);
  const usaPadrao = !q.isLoading && todos.length === 0;
  return { isLoading: q.isLoading, usaPadrao, tipos: usaPadrao ? TIPOS_EQUIPAMENTO.map((n) => ({ id: n, nome: n, ordem: 0, ativo: true })) : ativos };
}
