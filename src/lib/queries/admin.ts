import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../supabase';
import { useSessao } from './sessao';
import type { Linha } from '../admin';

export type PermAdmin = { papel: 'super' | 'comercial' | 'financeiro' | 'suporte' | 'analista' | 'tecnico'; nome?: string | null; chaves: string[] } | null;
export const PAPEIS: Record<string, string> = { super: 'Administrador geral', comercial: 'Comercial', financeiro: 'Financeiro', suporte: 'Suporte', analista: 'Analista de dados', tecnico: 'Administrador técnico' };

export async function rpcAdmin<T = any>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args as any);
  if (error) throw new Error(/acesso negado|42501/.test(error.message) ? 'Seu perfil não tem permissão para esta ação.' : error.message.replace(/^.*?: /, ''));
  return data as T;
}
export function useAdminPerm() {
  const { session } = useSessao();
  return useQuery({ queryKey: ['admin-perm', session?.user?.id], enabled: !!session, staleTime: 120_000, queryFn: () => rpcAdmin<PermAdmin>('admin_minhas_permissoes') });
}
export const pode = (p: PermAdmin | undefined, chave: string) => !!p && p.chaves.includes(chave);
export function useAdminLinhas() {
  const perm = useAdminPerm();
  return useQuery({ queryKey: ['admin-linhas'], enabled: pode(perm.data, 'empresas.ver'), staleTime: 20_000, refetchOnWindowFocus: true, queryFn: () => rpcAdmin<Linha[]>('admin_empresas_v2') });
}
export function useAdminRpc<T = any>(chave: string, fn: string, args?: Record<string, unknown>, habilitado = true) {
  return useQuery({ queryKey: ['admin-' + chave, args ?? null], enabled: habilitado, staleTime: 15_000, queryFn: () => rpcAdmin<T>(fn, args) });
}
// Executa uma ação administrativa e atualiza todas as telas do painel.
export function useAdminAcao<A = any>(fn: string) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (args: A) => rpcAdmin(fn, args as any), onSuccess: () => { qc.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith('admin') }); } });
}
export async function funcaoAdmin(corpo: Record<string, unknown>): Promise<any> {
  const { data, error } = await supabase.functions.invoke('admin-acao', { body: corpo });
  if (error) { let msg = 'Não foi possível concluir a ação.'; try { const j = await (error as any).context?.json?.(); if (j?.erro) msg = j.erro; } catch { /* sem corpo */ } throw new Error(msg); }
  return data;
}
export const useSouAdmin = () => { const p = useAdminPerm(); return { carregando: p.isLoading, admin: !!p.data, perm: p.data ?? null }; };
