// Regras de apresentação da assinatura (funções puras). O bloqueio real é feito no banco; aqui só texto e decisões de tela.
export type StatusAssin = 'em_teste' | 'teste_expirado' | 'aguardando_pagamento' | 'ativa' | 'vencida' | 'cancelada' | 'suspensa' | 'liberada_manual' | 'cortesia' | 'sem_assinatura';
export type EstadoAssin = {
  status: StatusAssin; status_gravado?: string; teste_ativo?: boolean; teste_negado?: string | null; acesso: 'total' | 'leitura'; trial_inicio?: string | null; trial_fim?: string | null; dias_restantes?: number | null; fim?: string | null;
  proximo_vencimento?: string | null; acesso_ate?: string | null; periodo_fim?: string | null; contratada_em?: string | null; forma_pagamento?: string | null;
  tolerancia_dias?: number; desconto_pct?: number; cancelamento_solicitado_em?: string | null; preco_final?: number; plano?: { codigo?: string; nome: string; preco_mensal: number; max_usuarios: number; max_fotos_os?: number };
};
export const ROTULO_STATUS: Record<StatusAssin, string> = {
  em_teste: 'Em teste gratuito', teste_expirado: 'Teste expirado', aguardando_pagamento: 'Aguardando pagamento', ativa: 'Ativa', vencida: 'Pagamento vencido',
  cancelada: 'Cancelada', suspensa: 'Suspensa', liberada_manual: 'Liberada manualmente', cortesia: 'Cortesia', sem_assinatura: 'Sem assinatura',
};
export const MSG_BLOQUEADO = 'Sua assinatura não está ativa. Assine o plano para continuar utilizando esta funcionalidade.';
export const somenteLeitura = (e?: EstadoAssin | null) => !!e && e.acesso === 'leitura';
export const ehBloqueio = (texto: string) => texto.includes('LOS80');
export function avisoTeste(e?: EstadoAssin | null): string | null {
  if (!e || e.acesso !== 'total' || !(e.status === 'em_teste' || e.teste_ativo)) return null;
  const d = e.dias_restantes ?? 0;
  return d <= 1 ? 'Seu teste grátis termina hoje ou amanhã. Escolha seu plano para continuar.' : `Você está no período de teste grátis. Restam ${d} dias para aproveitar todas as funcionalidades.`;
}
// Janela de "teste expirado" só para quem nunca contratou (cortesia/suspensa etc. têm mensagens próprias).
export const mostrarTelaExpirada = (e?: EstadoAssin | null) => !!e && e.acesso === 'leitura' && ['teste_expirado', 'vencida', 'cancelada', 'aguardando_pagamento'].includes(e.status);
export function textoExpirado(e: EstadoAssin): { titulo: string; corpo: string } {
  if (e.status === 'teste_expirado') return { titulo: 'Seu período de teste grátis terminou.', corpo: 'Seus dados continuam disponíveis para consulta. Escolha um plano para continuar criando e gerenciando seus atendimentos.' };
  if (e.status === 'vencida') return { titulo: 'Seu pagamento está vencido.', corpo: 'Seus dados continuam disponíveis para consulta. Regularize a assinatura para voltar a criar e editar.' };
  if (e.status === 'cancelada') return { titulo: 'Sua assinatura foi encerrada.', corpo: 'Seus dados continuam disponíveis para consulta. Assine novamente para voltar a criar e editar.' };
  return { titulo: 'Sua assinatura não está ativa.', corpo: 'Seus dados continuam disponíveis para consulta. Assine o plano para continuar criando e editando.' };
}
export const FORMAS = [{ id: 'PIX', rotulo: 'Pix mensal' }, { id: 'BOLETO', rotulo: 'Boleto mensal' }, { id: 'CREDIT_CARD', rotulo: 'Cartão de crédito (recorrente)' }] as const;
export const ROTULO_FORMA: Record<string, string> = { PIX: 'Pix', BOLETO: 'Boleto', CREDIT_CARD: 'Cartão de crédito' };
