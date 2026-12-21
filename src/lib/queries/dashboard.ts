import { useQuery } from '@tanstack/react-query';
import { supabase } from '../supabase';
import { useSessao } from './sessao';

export type Dash = { os_abertas: number; os_atrasadas: number; os_concluidas: number; agendadas_hoje: number; orcamentos_pendentes: number; por_status: Record<string, number>;
  faturado?: number; recebido?: number; a_receber?: number; vencido?: number; despesas?: number; lucro_estimado?: number; ticket_medio?: number;
  por_mes?: { mes: string; faturado: number; recebido: number; despesas: number }[]; por_categoria?: { categoria: string; total: number }[] };

export function useDashboard(ini: string, fim: string) {
  const { empresa } = useSessao();
  return useQuery({
    queryKey: ['dashboard', empresa?.id, ini, fim], enabled: !!empresa,
    queryFn: async () => { const { data, error } = await supabase.rpc('dashboard', { p_empresa: empresa!.id, p_ini: ini, p_fim: fim }); if (error) throw error; return data as Dash; },
  });
}
