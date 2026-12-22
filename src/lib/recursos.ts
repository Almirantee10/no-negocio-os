// Configuração central de recursos por segmento. Telas, painéis e Kanban consultam aqui em vez de espalhar `if (segmento)`.
// Para um futuro segmento (ex.: transportadoras), basta acrescentar uma entrada: nenhuma tela precisa ser reescrita.
import type { TipoNegocio } from './tiposNegocio';
export type Recursos = {
  horas: boolean; km: boolean; deslocamento: boolean; fazenda: boolean; horimetro: boolean;
  recebimento: boolean; checklistEntrada: boolean; etiqueta: boolean; retirada: boolean; diagnostico: boolean;
  horaCorrida: boolean; valorFechado: boolean;
};
const f = false, v = true;
export const RECURSOS: Record<TipoNegocio, Recursos> = {
  agro:    { horas: v, km: v, deslocamento: v, fazenda: v, horimetro: v, recebimento: f, checklistEntrada: f, etiqueta: f, retirada: f, diagnostico: f, horaCorrida: v, valorFechado: v },
  urbano:  { horas: v, km: v, deslocamento: v, fazenda: f, horimetro: f, recebimento: f, checklistEntrada: f, etiqueta: f, retirada: f, diagnostico: f, horaCorrida: v, valorFechado: v },
  interna: { horas: f, km: f, deslocamento: f, fazenda: f, horimetro: f, recebimento: v, checklistEntrada: v, etiqueta: v, retirada: v, diagnostico: v, horaCorrida: f, valorFechado: v },
};
// Empresa com vários segmentos: o recurso aparece se qualquer segmento ativo o usa (a O.S. individual usa o do seu tipo).
export const recursosDaEmpresa = (tipos: TipoNegocio[]): Recursos => {
  const base = { ...RECURSOS.interna }; (Object.keys(base) as (keyof Recursos)[]).forEach((k) => { base[k] = tipos.some((t) => RECURSOS[t]?.[k]); }); return base;
};
export const recursosDaOs = (tipo?: string | null): Recursos => RECURSOS[(tipo as TipoNegocio) in RECURSOS ? (tipo as TipoNegocio) : 'urbano'];

// Rótulos do quadro por segmento: só renomeia colunas que existem no servidor; a assistência pura usa o vocabulário da oficina.
const ROTULOS_INTERNA: Record<string, string> = { abertas: 'Equipamento recebido', em_atendimento: 'Em reparo', aguardando_aprovacao: 'Aguardando aprovação', aguardando_pecas: 'Aguardando peças', aguardando_assinatura: 'Pronto para retirada', em_diagnostico: 'Em diagnóstico', orcamento_aprovado: 'Orçamento aprovado', em_testes: 'Em testes', pronto_retirada: 'Pronto para retirada', devolvido_sem_reparo: 'Devolvido sem reparo', finalizadas: 'Entregue', canceladas: 'Cancelado' };
export const rotuloColuna = (id: string, padrao: string, tipos: TipoNegocio[]) => (tipos.length === 1 && tipos[0] === 'interna' ? ROTULOS_INTERNA[id] ?? padrao : padrao);
// Colunas que o segmento nunca usa ficam ocultas (assistência não agenda deslocamento nem pausa cronômetro).
const OCULTAS_INTERNA = new Set(['agendadas', 'pausadas', 'aguardando_assinatura']);
const SO_ASSISTENCIA = new Set(['em_diagnostico', 'orcamento_aprovado', 'em_testes', 'pronto_retirada', 'devolvido_sem_reparo']);
export const colunaVisivel = (id: string, tipos: TipoNegocio[]) => (SO_ASSISTENCIA.has(id) ? tipos.includes('interna') : !(tipos.length === 1 && tipos[0] === 'interna' && OCULTAS_INTERNA.has(id)));

// Indicadores da assistência técnica a partir do status das O.S. (pura, testável).
export type OsResumo = { status: string; tipo_negocio?: string | null; previsto_em: string | null; finalizado_em?: string | null };
export function indicadoresAssistencia(os: OsResumo[], desde: string, agora = Date.now()) {
  const a = os.filter((o) => o.tipo_negocio === 'interna'); const ativas = a.filter((o) => o.status !== 'concluida' && o.status !== 'cancelada');
  const n = (st: string[]) => ativas.filter((o) => st.includes(o.status)).length;
  return {
    recebidos: n(['aberta', 'aguardando_orcamento', 'agendada']), aguardando_aprovacao: n(['aguardando_aprovacao']), aguardando_pecas: n(['aguardando_pecas']),
    em_reparo: n(['em_atendimento', 'em_execucao', 'pausada']), prontos: n(['aguardando_finalizacao', 'aguardando_pagamento']),
    entregues: a.filter((o) => o.status === 'concluida' && (o.finalizado_em ?? '') >= desde).length,
    atrasados: ativas.filter((o) => !!o.previsto_em && new Date(o.previsto_em).getTime() < agora).length,
  };
}
