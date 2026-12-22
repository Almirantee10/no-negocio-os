import { useQuery } from '@tanstack/react-query';
import { supabase } from '../supabase';
import { useSessao } from './sessao';

export type LinhaRentab = { os_id: string; numero: number; cliente: string; tecnico: string; finalizado_em: string; receita: number; custo_itens: number; custo_mao_obra: number; comissao: number; margem: number; margem_pct: number | null };
export type FluxoConta = { conta_id: string | null; nome: string; saldo_inicial: number; entradas_periodo: number; saldo_atual: number };
export type Projetado = { faixa: string; ordem: number; a_receber: number; a_pagar: number };
const n = (v: unknown) => Number(v ?? 0);

export function useRentabilidade(ini: string, fim: string, tecnico: string | null, cliente: string | null, tipo: string | null) {
  const { empresa } = useSessao();
  return useQuery({ queryKey: ['fin-rent', empresa?.id, ini, fim, tecnico, cliente, tipo], enabled: !!empresa, queryFn: async () => {
    const { data, error } = await supabase.rpc('fin_rentabilidade', { p_empresa: empresa!.id, p_ini: ini, p_fim: fim, p_tecnico: tecnico, p_cliente: cliente, p_tipo: tipo }); if (error) throw error;
    return (data ?? []).map((r: any) => ({ ...r, numero: n(r.numero), receita: n(r.receita), custo_itens: n(r.custo_itens), custo_mao_obra: n(r.custo_mao_obra), comissao: n(r.comissao), margem: n(r.margem), margem_pct: r.margem_pct == null ? null : n(r.margem_pct) })) as LinhaRentab[]; } });
}
export function useFluxoContas(ini: string, fim: string) {
  const { empresa } = useSessao();
  return useQuery({ queryKey: ['fin-fluxo', empresa?.id, ini, fim], enabled: !!empresa, queryFn: async () => {
    const { data, error } = await supabase.rpc('fin_fluxo_contas', { p_empresa: empresa!.id, p_ini: ini, p_fim: fim }); if (error) throw error;
    return (data ?? []).map((r: any) => ({ ...r, saldo_inicial: n(r.saldo_inicial), entradas_periodo: n(r.entradas_periodo), saldo_atual: n(r.saldo_atual) })) as FluxoConta[]; } });
}
export function useProjetado() {
  const { empresa } = useSessao();
  return useQuery({ queryKey: ['fin-proj', empresa?.id], enabled: !!empresa, queryFn: async () => {
    const { data, error } = await supabase.rpc('fin_projetado', { p_empresa: empresa!.id }); if (error) throw error;
    return (data ?? []).map((r: any) => ({ ...r, a_receber: n(r.a_receber), a_pagar: n(r.a_pagar) })) as Projetado[]; } });
}
