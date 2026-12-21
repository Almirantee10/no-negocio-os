export const STATUS = ['aberta','agendada','em_deslocamento','em_atendimento','pausada','aguardando_orcamento','aguardando_aprovacao','aguardando_pecas','em_execucao','aguardando_pagamento','aguardando_finalizacao','concluida','cancelada'] as const;
export type StatusOs = (typeof STATUS)[number];

export const ROTULO_STATUS: Record<StatusOs, string> = {
  aberta: 'Aberta', agendada: 'Agendada', em_deslocamento: 'Em deslocamento', em_atendimento: 'Em atendimento', pausada: 'Pausada',
  aguardando_orcamento: 'Aguardando orçamento', aguardando_aprovacao: 'Aguardando aprovação', aguardando_pecas: 'Aguardando peças',
  em_execucao: 'Em execução', aguardando_pagamento: 'Aguardando pagamento', aguardando_finalizacao: 'Aguardando finalização', concluida: 'Concluída', cancelada: 'Cancelada',
};

// espelha core.transicao_ok (supabase/migrations/0003_os.sql)
export function transicaoOk(de: StatusOs, para: StatusOs): boolean {
  if (de === para) return false;
  if (de === 'concluida' || de === 'cancelada') return false;
  if (para === 'cancelada') return true;
  if (para === 'concluida') return ['em_execucao', 'em_atendimento', 'pausada', 'aguardando_pagamento', 'aguardando_finalizacao'].includes(de);
  if (para === 'aguardando_pagamento') return ['em_execucao', 'em_atendimento', 'pausada', 'aguardando_pecas', 'aguardando_finalizacao'].includes(de);
  if (para === 'aguardando_finalizacao') return ['em_execucao', 'em_atendimento', 'pausada', 'aguardando_pecas'].includes(de);
  return true;
}
export const proximosStatus = (de: StatusOs): StatusOs[] => STATUS.filter((s) => transicaoOk(de, s));

export function camposFaltantes(os: Record<string, unknown>, obrigatorios: string[]): string[] {
  return obrigatorios.filter((k) => { const v = os[k]; return v === null || v === undefined || String(v).trim() === ''; });
}

export const ROTULO_CAMPO: Record<string, string> = { relatorio: 'Relatório técnico', diagnostico: 'Diagnóstico', servico: 'Serviço executado', recomendacoes: 'Recomendações', assinatura_cliente_path: 'Assinatura do cliente', assinatura_tecnico_path: 'Assinatura do técnico', garantia_dias: 'Garantia' };

export function svgDoTraco(tracos: [number, number][][], w: number, h: number): string | null {
  const validos = tracos.filter((t) => t.length > 1);
  if (!validos.length) return null;
  const d = validos.map((t) => 'M' + t.map(([x, y]) => `${Math.round(x)} ${Math.round(y)}`).join(' L')).join(' ');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><path d="${d}" fill="none" stroke="#000" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
