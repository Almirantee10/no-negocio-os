import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from './supabase';
import { useSessao } from './queries/sessao';

export const PRAZO_EMAIL_DIAS = 30;
export type EstadoEmail = { exigido: boolean; verificado: boolean; prazo_em: string; email: string | null };
/** Aviso só quando a conta foi criada pelo cadastro e o e-mail ainda não foi confirmado. */
export const precisaAviso = (e?: EstadoEmail | null) => !!e && e.exigido && !e.verificado;
export const prazoVencido = (e: EstadoEmail, agora = Date.now()) => new Date(e.prazo_em).getTime() < agora;
export const dataPrazo = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });

export function useEmailVerificacao() {
  const { session } = useSessao() as any;
  return useQuery({ queryKey: ['email-verificacao', session?.user?.id], enabled: !!session, staleTime: 60_000, queryFn: async (): Promise<EstadoEmail | null> => {
    const { data, error } = await supabase.rpc('email_verificacao_estado'); if (error) return null; return data as EstadoEmail;
  } });
}
export function useEnviarConfirmacaoEmail() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: async () => {
    const { data, error } = await supabase.functions.invoke('email-verificacao', { body: { acao: 'enviar' } });
    if (error) { let msg = 'Não foi possível enviar o e-mail agora. Tente novamente.'; try { const j = await (error as any).context?.json?.(); if (j?.erro) msg = j.erro; } catch { /* mantém */ } throw new Error(msg); }
    if (data?.erro) throw new Error(data.erro); return data as { ok: boolean; ja?: boolean };
  }, onSuccess: (d) => { if (d?.ja) void qc.invalidateQueries({ queryKey: ['email-verificacao'] }); } });
}
export async function confirmarEmailComToken(token: string): Promise<{ ok: boolean; erro?: string }> {
  const { data, error } = await supabase.functions.invoke('email-verificacao', { body: { acao: 'confirmar', token } });
  if (error) { let msg = 'Não foi possível confirmar agora. Tente novamente.'; try { const j = await (error as any).context?.json?.(); if (j?.erro) msg = j.erro; } catch { /* mantém */ } return { ok: false, erro: msg }; }
  return data?.ok ? { ok: true } : { ok: false, erro: data?.erro ?? 'Link inválido.' };
}
