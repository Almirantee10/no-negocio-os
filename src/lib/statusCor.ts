// Cores de status da O.S. (padrão único: lista, kanban, dashboard, agenda, detalhes). Sempre acompanhadas do texto do status.
import type { StatusOs } from './os';
export type CorStatus = { cor: string; fundo: string; icone: string };
export const COR_STATUS: Record<StatusOs, CorStatus> = {
  aberta: { cor: '#2563EB', fundo: '#2563EB1F', icone: 'folder-open-outline' },
  agendada: { cor: '#7C3AED', fundo: '#7C3AED1F', icone: 'calendar-outline' },
  em_deslocamento: { cor: '#16A34A', fundo: '#16A34A1F', icone: 'navigate-outline' },
  em_atendimento: { cor: '#16A34A', fundo: '#16A34A1F', icone: 'play-circle' },
  em_execucao: { cor: '#16A34A', fundo: '#16A34A1F', icone: 'play-circle' },
  pausada: { cor: '#CA8A04', fundo: '#EAB3081F', icone: 'pause-circle' },
  aguardando_pecas: { cor: '#EA580C', fundo: '#EA580C1F', icone: 'cube-outline' },
  aguardando_orcamento: { cor: '#0284C7', fundo: '#0EA5E91F', icone: 'document-text-outline' },
  aguardando_aprovacao: { cor: '#0284C7', fundo: '#0EA5E91F', icone: 'hourglass-outline' },
  aguardando_finalizacao: { cor: '#9333EA', fundo: '#A855F71F', icone: 'create-outline' },
  aguardando_pagamento: { cor: '#9333EA', fundo: '#A855F71F', icone: 'card-outline' },
  concluida: { cor: '#15803D', fundo: '#15803D1F', icone: 'checkmark-circle' },
  cancelada: { cor: '#DC2626', fundo: '#DC26261F', icone: 'close-circle' },
};
export const corStatus = (s: string): CorStatus => (COR_STATUS as any)[s] ?? { cor: '#6B7280', fundo: '#6B72801F', icone: 'ellipse-outline' };

// Cor por coluna do Kanban (mesma paleta dos status).
const COL: Record<string, string> = { abertas: 'aberta', agendadas: 'agendada', em_atendimento: 'em_atendimento', pausadas: 'pausada', aguardando_pecas: 'aguardando_pecas', aguardando_aprovacao: 'aguardando_aprovacao', aguardando_assinatura: 'aguardando_finalizacao', finalizadas: 'concluida', canceladas: 'cancelada', em_diagnostico: 'aberta', orcamento_aprovado: 'aguardando_aprovacao', em_testes: 'em_atendimento', pronto_retirada: 'concluida', devolvido_sem_reparo: 'cancelada' };
export const corColuna = (id: string): CorStatus => corStatus(COL[id] ?? 'aberta');

// Orçamentos: cada situação com a mesma cor em lista, indicadores e detalhe.
export const COR_ORC: Record<string, { cor: string; icone: string }> = {
  rascunho: { cor: '#6B7280', icone: 'create-outline' }, enviado: { cor: '#2563EB', icone: 'paper-plane-outline' }, visualizado: { cor: '#CA8A04', icone: 'eye-outline' },
  aprovado: { cor: '#16A34A', icone: 'checkmark-circle-outline' }, recusado: { cor: '#DC2626', icone: 'close-circle-outline' }, vencido: { cor: '#EA580C', icone: 'time-outline' }, convertido: { cor: '#9333EA', icone: 'swap-horizontal-outline' },
};
export const corOrc = (s: string) => COR_ORC[s] ?? COR_ORC.rascunho;
