import { supabase } from './supabase';
// Contratação sem login (pagar primeiro). A função do servidor valida tudo e limita tentativas.
async function chamar<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('contratar', { body });
  if (error) {
    let msg = 'Não foi possível concluir agora. Tente novamente.';
    try { const j = await (error as any).context?.json?.(); if (j?.erro) msg = j.erro; } catch { /* sem corpo */ }
    throw new Error(msg);
  }
  return data as T;
}
export const iniciarContratacao = (d: { plano: string; nome: string; email: string; doc: string; forma: 'PIX' | 'CREDIT_CARD'; aceite: boolean; utm?: Record<string, string> }) => chamar<{ url: string; token: string }>({ acao: 'criar', ...d });
export const statusContratacao = (token: string) => chamar<{ pagamento: string; ativacao: string; plano: string; email: string }>({ acao: 'status', token });
export const reenviarAtivacao = (token: string) => chamar<{ ok: boolean }>({ acao: 'reenviar', token });
export const reenviarAtivacaoPorEmail = (email: string) => chamar<{ ok: boolean; mensagem?: string }>({ acao: 'reenviar_email', email });
