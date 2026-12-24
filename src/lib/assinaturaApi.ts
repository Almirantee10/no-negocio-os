import { supabase } from './supabase';
export type AcaoAssinatura = { acao: 'criar'; forma: string; cupom?: string; plano?: string; doc?: string } | { acao: 'validar_cupom'; cupom: string } | { acao: 'mudar_plano'; plano: string } | { acao: 'alterar_forma'; forma: string } | { acao: 'cancelar' };
// Chama a função do servidor que conversa com o Asaas (a chave nunca passa pelo aplicativo).
export async function chamarAssinatura(body: AcaoAssinatura): Promise<{ url?: string | null; ok?: boolean; acesso_ate?: string; tipo?: string; planos?: { codigo: string; normal: number; primeiro_mes: number }[] }> {
  const { data, error } = await supabase.functions.invoke('assinatura', { body });
  if (error) {
    let msg = 'Não foi possível concluir agora. Tente novamente.';
    try { const j = await (error as any).context?.json?.(); if (j?.erro) msg = j.erro; } catch { /* sem corpo */ }
    throw new Error(msg);
  }
  return data;
}
