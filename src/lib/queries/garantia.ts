import { useQuery } from '@tanstack/react-query';
import { supabase } from '../supabase';
import { useSessao } from './sessao';

export type Garantia = { elegivel: boolean; ja_solicitado?: boolean; protocolo?: string | null; reembolso_status?: string | null; motivo?: string; plano?: string; valor?: number; forma?: string; pago_em?: string; acesso_em?: string; prazo_fim?: string; segundos_restantes?: number };
export type Reembolso = { id: string; protocolo: string; tipo: string; status: string; valor: number | null; solicitado_em: string; comprovante_url: string | null; historico: { em: string; texto: string }[] };

// O prazo é calculado no servidor (não depende do relógio do aparelho).
export function useGarantia() {
  const { papel } = useSessao() as any;
  return useQuery({ queryKey: ['garantia'], enabled: papel === 'proprietario', queryFn: async () => {
    const { data, error } = await supabase.rpc('garantia_estado'); if (error) throw new Error('falha'); return data as Garantia; } });
}
export function useReembolsos() {
  const { empresa } = useSessao() as any;
  return useQuery({ queryKey: ['reembolsos', empresa?.id], enabled: !!empresa, queryFn: async () => {
    const { data, error } = await supabase.from('reembolsos').select('id, protocolo, tipo, status, valor, solicitado_em, comprovante_url, historico').eq('empresa_id', empresa.id).order('solicitado_em', { ascending: false }).limit(5);
    if (error) throw new Error('falha'); return (data ?? []) as Reembolso[]; } });
}
export async function solicitarCancelamento(acao: 'reembolso' | 'cancelar', motivo?: string): Promise<{ ok?: boolean; protocolo?: string; status?: string; mensagem?: string; acesso_ate?: string | null; valor?: number }> {
  const { data, error } = await supabase.functions.invoke('cancelamento', { body: { acao, motivo } });
  if (error) {
    let msg = 'Não foi possível concluir agora. Tente novamente.';
    try { const j = await (error as any).context?.json?.(); if (j?.erro) msg = j.erro; } catch { /* sem corpo */ }
    throw new Error(msg);
  }
  return data;
}
