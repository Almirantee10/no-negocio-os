import { useQuery } from '@tanstack/react-query';
import { supabase } from '../supabase';
import { useSessao } from './sessao';
import type { EstadoAssin } from '../assinatura';

// Estado da assinatura da EMPRESA (vale para todos os usuários dela). Calculado no servidor, com o relógio do servidor.
export function useAssinaturaEstado() {
  const { empresa } = useSessao() as any;
  return useQuery({ queryKey: ['assinatura-estado', empresa?.id], enabled: !!empresa?.id, refetchInterval: 60_000, refetchOnWindowFocus: true, staleTime: 10_000,
    queryFn: async () => { const { data, error } = await supabase.rpc('minha_assinatura', { p_empresa: empresa.id }); if (error) throw new Error('Não foi possível carregar a assinatura.'); return data as EstadoAssin; } });
}
export function useEhAdmin() {
  const { session } = useSessao();
  return useQuery({ queryKey: ['sou-admin', session?.user?.id], enabled: !!session, staleTime: 300_000, queryFn: async () => { const { data, error } = await supabase.rpc('sou_admin'); if (error) return false; return !!data; } });
}
