import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../supabase';
import { useSessao } from './sessao';
import { hojeISO, proximaAposRealizar } from '../preventiva';

export type Preventiva = { id: string; cliente_id: string; equipamento_id: string | null; descricao: string; intervalo_meses: number; proxima_em: string; ultima_em: string | null; ativo: boolean; clientes?: { nome: string; whatsapp: string | null } | null; equipamentos?: { nome: string } | null };

export function usePreventivas() {
  const { empresa } = useSessao();
  return useQuery({ queryKey: ['preventivas', empresa?.id], enabled: !!empresa, queryFn: async () => {
    const { data, error } = await supabase.from('manutencoes_preventivas').select('*, clientes(nome,whatsapp), equipamentos(nome)').eq('ativo', true).order('proxima_em').limit(300);
    if (error) throw error; return (data ?? []) as Preventiva[]; } });
}
export function useEquipamentosDoCliente(cliente: string | null) {
  return useQuery({ queryKey: ['equip-cliente', cliente], enabled: !!cliente, queryFn: async () => {
    const { data, error } = await supabase.from('equipamentos').select('id,nome,marca,modelo').eq('cliente_id', cliente!).order('nome'); if (error) throw error; return data ?? []; } });
}
export function usePreventivaMut() {
  const { empresa } = useSessao(); const qc = useQueryClient(); const inval = () => qc.invalidateQueries({ queryKey: ['preventivas'] });
  return {
    criar: useMutation({ mutationFn: async (v: { cliente_id: string; equipamento_id: string | null; descricao: string; intervalo_meses: number; proxima_em: string }) => {
      const { error } = await supabase.from('manutencoes_preventivas').insert({ ...v, empresa_id: empresa!.id }); if (error) throw new Error('Não foi possível salvar o plano de manutenção.'); }, onSuccess: inval }),
    realizar: useMutation({ mutationFn: async (p: Preventiva) => {
      const hoje = hojeISO(); const { error } = await supabase.from('manutencoes_preventivas').update({ ultima_em: hoje, proxima_em: proximaAposRealizar(hoje, p.intervalo_meses) }).eq('id', p.id); if (error) throw new Error('Não foi possível registrar a visita.'); }, onSuccess: inval }),
    encerrar: useMutation({ mutationFn: async (id: string) => {
      const { error } = await supabase.from('manutencoes_preventivas').update({ ativo: false }).eq('id', id); if (error) throw new Error('Não foi possível encerrar o plano.'); }, onSuccess: inval }),
  };
}
