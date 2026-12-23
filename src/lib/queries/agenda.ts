import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../supabase';
import { useSessao } from './sessao';

export type Agendamento = { id: string; os_id: string; tecnico_id: string; inicio: string; fim: string; endereco: string | null; obs: string | null; ordens_servico: { numero: number; descricao: string | null; clientes: { nome: string } | null } | null };

export function useAgenda(ini: string, fim: string) {
  const { empresa } = useSessao();
  return useQuery({
    queryKey: ['agenda', empresa?.id, ini, fim], enabled: !!empresa,
    queryFn: async () => {
      const { data, error } = await supabase.from('agendamentos').select('id,os_id,tecnico_id,inicio,fim,endereco,obs,ordens_servico(numero,descricao,status,clientes(nome))')
        .eq('ativo', true).gte('inicio', new Date(`${ini}T00:00:00-03:00`).toISOString()).lt('inicio', new Date(`${fim}T00:00:00-03:00`).toISOString()).order('inicio');
      if (error) throw error; return (data ?? []) as unknown as Agendamento[];
    },
  });
}
export function useOsAgendaveis() {
  const { empresa } = useSessao();
  return useQuery({
    queryKey: ['os-agendaveis', empresa?.id], enabled: !!empresa,
    queryFn: async () => {
      const { data, error } = await supabase.from('ordens_servico').select('id,numero,descricao,clientes(nome)').in('status', ['aberta', 'agendada', 'aguardando_aprovacao', 'aguardando_pecas']).order('numero', { ascending: false }).limit(50);
      if (error) throw error; return (data ?? []) as unknown as { id: string; numero: number; descricao: string | null; clientes: { nome: string } | null }[];
    },
  });
}
export function useAgendar() {
  const qc = useQueryClient(); const { empresa, session } = useSessao();
  return useMutation({
    mutationFn: async (v: { os_id: string; inicio: string; fim: string; tecnico_id?: string }) => {
      const { error } = await supabase.from('agendamentos').insert({ empresa_id: empresa!.id, os_id: v.os_id, tecnico_id: v.tecnico_id ?? session!.user.id, inicio: v.inicio, fim: v.fim });
      if (error) throw error;
    },
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['agenda'] }); void qc.invalidateQueries({ queryKey: ['os'] }); void qc.invalidateQueries({ queryKey: ['os-agendaveis'] }); },
  });
}
export function useCancelarAgendamento() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from('agendamentos').update({ ativo: false }).eq('id', id); if (error) throw error; },
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['agenda'] }); },
  });
}
