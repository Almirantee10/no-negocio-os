// Garantia de 7 dias: textos e cálculos puros (o prazo real vem do servidor; aqui só se formata).
export const GARANTIA_DIAS = 7;
export const ROTULO_REEMBOLSO: Record<string, string> = {
  recebida: 'Solicitação recebida', assinatura_cancelada: 'Assinatura cancelada', reembolso_solicitado: 'Reembolso solicitado',
  reembolso_processando: 'Reembolso em processamento', reembolso_concluido: 'Reembolso concluído', falha: 'Falha no processamento',
};
export const MSG_REEMBOLSO: Record<string, string> = {
  recebida: 'Recebemos sua solicitação.', assinatura_cancelada: 'Sua assinatura foi cancelada. Estamos solicitando o reembolso.',
  reembolso_solicitado: 'O pedido de reembolso foi enviado ao provedor de pagamentos.',
  reembolso_processando: 'O reembolso está sendo processado. O prazo para aparecer na sua conta ou fatura depende da forma de pagamento e da instituição financeira.',
  reembolso_concluido: 'O reembolso foi confirmado pelo provedor de pagamentos.',
  falha: 'Houve uma dificuldade técnica. Sua assinatura está cancelada e nossa equipe já foi acionada para concluir o reembolso com prioridade.',
};
/** "restam 5 dias", "resta 1 dia", "hoje é o último dia" (arredonda para cima: até 24h ainda conta como último dia). */
export function prazoRestante(segundos: number): string {
  if (segundos <= 0) return 'Prazo encerrado';
  const dias = Math.ceil(segundos / 86400);
  if (dias <= 1) return 'Hoje é o último dia para solicitar o reembolso';
  return `Restam ${dias} dias para solicitar o reembolso integral`;
}
export const dataBR = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString('pt-BR') : '—');
