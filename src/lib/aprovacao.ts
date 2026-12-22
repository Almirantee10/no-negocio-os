export type FormaAprovacao = 'presencial' | 'whatsapp' | 'telefone';
export const ROTULO_FORMA: Record<string, string> = { presencial: 'presencial, com assinatura', whatsapp: 'por WhatsApp', telefone: 'por telefone', portal: 'pelo link do cliente' };
// Regras de tela da aprovação (o banco repete as mesmas regras).
export function validarAprovacao(v: { forma: FormaAprovacao; nome: string; obs: string; temAssinatura: boolean }): string | null {
  if (v.nome.trim().length < 2) return 'Informe quem aprovou.';
  if (v.forma === 'presencial') return v.temAssinatura ? null : 'A aprovação presencial exige a assinatura do cliente.';
  return v.obs.trim().length >= 3 ? null : 'Descreva como o cliente aprovou (ex.: mensagem de WhatsApp de hoje).';
}
