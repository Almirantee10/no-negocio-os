export type FormaAprovacao = 'presencial' | 'whatsapp' | 'telefone';
// A aprovação do orçamento é só um registro informativo: nada é obrigatório (assinatura, nome ou descrição) e ela nunca bloqueia a O.S.
export function validarAprovacao(_v: { forma: FormaAprovacao; nome: string; obs: string; temAssinatura: boolean }): string | null { return null; }
export const ROTULO_FORMA: Record<string, string> = { presencial: 'presencial', whatsapp: 'por WhatsApp', telefone: 'por telefone', portal: 'pelo link do cliente' };
