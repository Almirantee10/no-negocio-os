// Acompanhamento do aparelho pelo cliente (funções puras).
export const ETAPAS_ACOMP = [
  { id: 'recebido', rotulo: 'Aparelho recebido', texto: 'Recebemos o seu aparelho e ele está na fila para análise.' },
  { id: 'diagnostico', rotulo: 'Em diagnóstico', texto: 'Estamos analisando o aparelho para descobrir o defeito.' },
  { id: 'aprovacao', rotulo: 'Aguardando a sua aprovação', texto: 'O orçamento foi enviado e aguarda a sua resposta para começarmos o reparo.' },
  { id: 'aprovado', rotulo: 'Orçamento aprovado', texto: 'Orçamento aprovado. O reparo começa em breve.' },
  { id: 'pecas', rotulo: 'Aguardando peças', texto: 'Estamos aguardando a chegada das peças para continuar o reparo.' },
  { id: 'reparo', rotulo: 'Em reparo', texto: 'O seu aparelho está sendo consertado.' },
  { id: 'testes', rotulo: 'Em testes', texto: 'Reparo feito. Estamos testando tudo antes de liberar.' },
  { id: 'pronto', rotulo: 'Pronto para retirada', texto: 'O seu aparelho está pronto! Pode retirar com a gente.' },
  { id: 'entregue', rotulo: 'Entregue', texto: 'Aparelho retirado. Obrigado pela confiança!' },
] as const;
export const ETAPAS_FINAIS_ESPECIAIS: Record<string, { rotulo: string; texto: string }> = {
  sem_reparo: { rotulo: 'Devolvido sem reparo', texto: 'Não foi possível consertar este aparelho. Fale com a assistência para combinar a devolução.' },
  cancelada: { rotulo: 'Atendimento cancelado', texto: 'Este atendimento foi cancelado. Fale com a assistência se tiver dúvidas.' },
};
export function descreverEtapa(id: string): { rotulo: string; texto: string; indice: number } {
  const i = ETAPAS_ACOMP.findIndex((e) => e.id === id);
  if (i >= 0) return { rotulo: ETAPAS_ACOMP[i].rotulo, texto: ETAPAS_ACOMP[i].texto, indice: i };
  const e = ETAPAS_FINAIS_ESPECIAIS[id]; return e ? { ...e, indice: -1 } : { rotulo: 'Em andamento', texto: 'Seu atendimento está em andamento.', indice: -1 };
}
export function mensagemAcompanhamento(p: { cliente: string; empresa?: string | null; numero: number; link: string }): string {
  const nome = p.cliente.trim().split(/\s+/)[0] || 'tudo bem';
  return `Olá, ${nome}! Acompanhe o conserto do seu aparelho (O.S. #${p.numero}${p.empresa ? ` - ${p.empresa}` : ''}) por este link: ${p.link}`;
}
