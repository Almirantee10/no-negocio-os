import { useQuery } from '@tanstack/react-query';
import { supabase } from '../supabase';
import { useSessao } from './sessao';
import { normalizarSerie, type Gran, type LinhaSerie } from '../gestao';

/** Uma consulta alimenta todos os gráficos de evolução e de comparação por técnico (faturamento, O.S., horas, recebido). */
export function useGestaoSerie(ini: string, fim: string, tecnico: string | null, gran: Gran, habilitado = true) {
  const { empresa } = useSessao();
  return useQuery({
    queryKey: ['gestao-serie', empresa?.id, ini, fim, tecnico, gran], enabled: !!empresa && habilitado, staleTime: 30_000,
    queryFn: async (): Promise<LinhaSerie[]> => {
      const { data, error } = await supabase.rpc('gestao_serie', { p_empresa: empresa!.id, p_ini: ini, p_fim: fim, p_tecnico: tecnico, p_gran: gran });
      if (error) throw new Error('Não foi possível carregar a evolução do período.');
      return normalizarSerie(data as any[]);
    },
  });
}

export type SituacaoOs = { status: string; n: number };
export function useGestaoSituacao(ini: string, fim: string, tecnico: string | null) {
  const { empresa } = useSessao();
  return useQuery({
    queryKey: ['gestao-situacao', empresa?.id, ini, fim, tecnico], enabled: !!empresa, staleTime: 30_000,
    queryFn: async (): Promise<SituacaoOs[]> => {
      const { data, error } = await supabase.rpc('gestao_situacao', { p_empresa: empresa!.id, p_ini: ini, p_fim: fim, p_tecnico: tecnico });
      if (error) throw new Error('Não foi possível carregar a situação das O.S.');
      return ((data ?? []) as any[]).map((r) => ({ status: String(r.status), n: Number(r.n) }));
    },
  });
}
