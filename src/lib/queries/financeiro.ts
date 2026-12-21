import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../supabase';
import { useSessao } from './sessao';

export type ParcelaAberta = { id: string; numero: number; valor: number; pago: number; vencimento: string; status: string; contas_receber: { os_id: string | null; descricao: string | null; clientes: { nome: string } | null; ordens_servico: { numero: number } | null } | null };
export type Despesa = { id: string; fornecedor: string | null; categoria: string | null; descricao: string; valor: number; vencimento: string; status: string; pago_em: string | null };

export const vencida = (venc: string, status: string) => status !== 'paga' && status !== 'cancelada' && venc < new Date().toISOString().slice(0, 10);

export function useReceber() {
  const { empresa, pode } = useSessao();
  return useQuery({
    queryKey: ['fin-receber', empresa?.id], enabled: !!empresa && pode('financeiro.ver'),
    queryFn: async () => {
      const { data, error } = await supabase.from('parcelas').select('id,numero,valor,pago,vencimento,status,contas_receber(os_id,descricao,clientes(nome),ordens_servico(numero))').in('status', ['aberta', 'parcial']).order('vencimento').limit(200);
      if (error) throw error; return (data ?? []).map((p: any) => ({ ...p, valor: Number(p.valor), pago: Number(p.pago) })) as ParcelaAberta[];
    },
  });
}
export function usePagar() {
  const { empresa, pode } = useSessao();
  return useQuery({
    queryKey: ['fin-pagar', empresa?.id], enabled: !!empresa && pode('financeiro.ver'),
    queryFn: async () => {
      const { data, error } = await supabase.from('contas_pagar').select('*').neq('status', 'cancelada').order('vencimento', { ascending: false }).limit(200);
      if (error) throw error; return (data ?? []).map((d: any) => ({ ...d, valor: Number(d.valor) })) as Despesa[];
    },
  });
}
export function useResumo(ini: string, fim: string) {
  const { empresa, pode } = useSessao();
  return useQuery({
    queryKey: ['fin-resumo', empresa?.id, ini, fim], enabled: !!empresa && pode('financeiro.ver'),
    queryFn: async () => { const { data, error } = await supabase.rpc('fin_resumo', { p_empresa: empresa!.id, p_ini: ini, p_fim: fim }); if (error) throw error; return data as Record<string, number>; },
  });
}
export function useFinMutations() {
  const qc = useQueryClient(); const { empresa } = useSessao();
  const inval = () => { for (const k of ['fin-receber', 'fin-pagar', 'fin-resumo', 'os']) void qc.invalidateQueries({ queryKey: [k] }); };
  return {
    receber: useMutation({ mutationFn: async (v: { parcela: string; valor: number; forma: string }) => {
      const { error } = await supabase.rpc('registrar_pagamento', { p_parcela: v.parcela, p_valor: v.valor, p_forma: v.forma });
      if (error) throw new Error(error.message.includes('maior que o saldo') ? 'Valor maior que o saldo da parcela.' : 'Não foi possível registrar o recebimento.');
    }, onSuccess: inval }),
    criarDespesa: useMutation({ mutationFn: async (v: { descricao: string; valor: number; vencimento: string; fornecedor?: string; categoria?: string }) => {
      const { error } = await supabase.from('contas_pagar').insert({ empresa_id: empresa!.id, descricao: v.descricao, valor: v.valor, vencimento: v.vencimento, fornecedor: v.fornecedor || null, categoria: v.categoria || null });
      if (error) throw new Error('Não foi possível salvar a despesa.');
    }, onSuccess: inval }),
    pagarDespesa: useMutation({ mutationFn: async (id: string) => {
      const { error } = await supabase.from('contas_pagar').update({ status: 'paga', pago_em: new Date().toISOString() }).eq('id', id).eq('status', 'aberta');
      if (error) throw new Error('Não foi possível dar baixa na despesa.');
    }, onSuccess: inval }),
  };
}
