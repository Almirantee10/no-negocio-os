import { useQuery } from '@tanstack/react-query';
import { supabase } from '../supabase';
import { useSessao } from './sessao';

export type Dash = { os_abertas: number; os_atrasadas: number; os_concluidas: number; agendadas_hoje: number; orcamentos_pendentes: number; por_status: Record<string, number>;
  faturado?: number; recebido?: number; a_receber?: number; vencido?: number; despesas?: number; lucro_estimado?: number; ticket_medio?: number;
  por_mes?: { mes: string; faturado: number; recebido: number; despesas: number }[]; por_categoria?: { categoria: string; total: number }[] };

export function useDashboard(ini: string, fim: string, tecnico?: string | null, categoria: string | null = null) {
  const { empresa } = useSessao();
  return useQuery({
    queryKey: ['dashboard', empresa?.id, ini, fim, tecnico ?? null, categoria], enabled: !!empresa,
    queryFn: async () => { const { data, error } = await supabase.rpc('dashboard', { p_empresa: empresa!.id, p_ini: ini, p_fim: fim, p_tecnico: tecnico ?? null, p_categoria: categoria }); if (error) throw error; return data as Dash; },
  });
}

import { indicadoresAssistencia } from '../recursos';
export function useIndicadoresAssistencia(ini: string, habilitado: boolean) {
  const { empresa } = useSessao();
  return useQuery({
    queryKey: ['dash-assistencia', empresa?.id, ini], enabled: !!empresa && habilitado,
    queryFn: async () => {
      const { data, error } = await supabase.from('ordens_servico').select('status,tipo_negocio,previsto_em,finalizado_em').eq('tipo_negocio', 'interna').limit(2000);
      if (error) throw new Error('Falha ao carregar os indicadores da assistência.');
      return indicadoresAssistencia(data ?? [], ini);
    },
  });
}

import type { LinhaDesempenho } from '../desempenho';
// Indicadores por técnico (uma linha por técnico). Quem só é técnico recebe apenas a própria linha; o servidor valida a permissão.
export function useDesempenhoTecnicos(ini: string, fim: string, tecnico?: string | null, habilitado = true, categoria: string | null = null) {
  const { empresa } = useSessao();
  return useQuery({
    queryKey: ['desempenho-tecnicos', empresa?.id, ini, fim, tecnico ?? null, categoria], enabled: !!empresa && habilitado,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('desempenho_tecnicos', { p_empresa: empresa!.id, p_ini: ini, p_fim: fim, p_tecnico: tecnico ?? null, p_categoria: categoria });
      if (error) throw new Error('Não foi possível carregar o desempenho por técnico.');
      return (data ?? []) as LinhaDesempenho[];
    },
  });
}


export type LinhaDetalhe = { os_id: string; numero: number; cliente: string | null; quando: string | null; valor: number | null; mao_obra: number | null; pecas_materiais: number | null; deslocamento: number | null; tecnico: string | null };
/** Registros que compõem um indicador do painel de técnicos (mesmos critérios de desempenho_tecnicos). */
export function useDesempenhoDetalhe(ini: string, fim: string, tecnico: string | null, indicador: string) {
  const { empresa } = useSessao();
  return useQuery({
    queryKey: ['desempenho-detalhe', empresa?.id, ini, fim, tecnico, indicador], enabled: !!empresa && !!indicador,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('desempenho_detalhe', { p_empresa: empresa!.id, p_ini: ini, p_fim: fim, p_tecnico: tecnico || null, p_indicador: indicador });
      if (error) throw new Error('Não foi possível carregar o detalhamento.');
      return (data ?? []) as LinhaDetalhe[];
    },
  });
}
