import { useQuery } from '@tanstack/react-query';
import { supabase } from '../supabase';
import { useSessao } from './sessao';
import { normalizarSerie, type Gran, type LinhaSerie } from '../gestao';

/** Uma consulta alimenta todos os gráficos de evolução e de comparação por técnico (faturamento, O.S., horas, recebido). */
export function useGestaoSerie(ini: string, fim: string, tecnico: string | null, gran: Gran, habilitado = true, categoria: string | null = null) {
  const { empresa } = useSessao();
  return useQuery({
    queryKey: ['gestao-serie', empresa?.id, ini, fim, tecnico, gran, categoria], enabled: !!empresa && habilitado, staleTime: 30_000,
    queryFn: async (): Promise<LinhaSerie[]> => {
      const { data, error } = await supabase.rpc('gestao_serie', { p_empresa: empresa!.id, p_ini: ini, p_fim: fim, p_tecnico: tecnico, p_gran: gran, p_categoria: categoria });
      if (error) throw new Error('Não foi possível carregar a evolução do período.');
      return normalizarSerie(data as any[]);
    },
  });
}

export type SituacaoOs = { status: string; n: number };
export function useGestaoSituacao(ini: string, fim: string, tecnico: string | null, categoria: string | null = null) {
  const { empresa } = useSessao();
  return useQuery({
    queryKey: ['gestao-situacao', empresa?.id, ini, fim, tecnico, categoria], enabled: !!empresa, staleTime: 30_000,
    queryFn: async (): Promise<SituacaoOs[]> => {
      const { data, error } = await supabase.rpc('gestao_situacao', { p_empresa: empresa!.id, p_ini: ini, p_fim: fim, p_tecnico: tecnico, p_categoria: categoria });
      if (error) throw new Error('Não foi possível carregar a situação das O.S.');
      return ((data ?? []) as any[]).map((r) => ({ status: String(r.status), n: Number(r.n) }));
    },
  });
}

export type AnaliseGestao = {
  recebidos: number; entregues: number; dias_recebimento_finalizacao: number | null; dias_pronto_retirada: number | null;
  orcamentos: { total: number; aprovados: number; recusados: number; pendentes: number; valor_aprovado: number | null; valor_pendente: number | null };
  orcamentos_por_mes?: { mes: string; n: number }[];
  servicos_top: { nome: string; n: number }[]; equipamentos_top: { nome: string; n: number }[]; por_tipo: { nome: string; n: number; valor: number }[] | null;
};
/** Tempos médios, orçamentos, serviços e equipamentos mais atendidos e faturamento por tipo: mesma origem e mesmos filtros dos demais gráficos. */
export function useGestaoAnalise(ini: string, fim: string, tecnico: string | null, categoria: string | null) {
  const { empresa } = useSessao();
  return useQuery({
    queryKey: ['gestao-analise', empresa?.id, ini, fim, tecnico, categoria], enabled: !!empresa, staleTime: 30_000,
    queryFn: async (): Promise<AnaliseGestao> => {
      const { data, error } = await supabase.rpc('gestao_analise', { p_empresa: empresa!.id, p_ini: ini, p_fim: fim, p_tecnico: tecnico, p_categoria: categoria });
      if (error) throw new Error('Não foi possível carregar as análises do período.');
      return data as AnaliseGestao;
    },
  });
}
