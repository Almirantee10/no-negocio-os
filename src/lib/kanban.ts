// Colunas do quadro de O.S. e regras de leitura (puras, testáveis). O destino real é decidido no servidor (os_mover).
export const COLUNAS = [
  { id: 'abertas', rotulo: 'Abertas' }, { id: 'agendadas', rotulo: 'Agendadas' }, { id: 'em_atendimento', rotulo: 'Em atendimento' }, { id: 'pausadas', rotulo: 'Pausadas' },
  { id: 'aguardando_pecas', rotulo: 'Aguardando peças' }, { id: 'aguardando_aprovacao', rotulo: 'Aguardando aprovação' }, { id: 'aguardando_assinatura', rotulo: 'Aguardando assinatura' },
  { id: 'finalizadas', rotulo: 'Finalizadas' }, { id: 'canceladas', rotulo: 'Canceladas' },
] as const;
// Colunas da assistência técnica: são calculadas pelo andamento real da O.S. (diagnóstico, orçamento, testes, retirada);
// o status gravado no banco continua o mesmo e segue valendo para financeiro, agenda e indicadores.
export const COLUNAS_ASSISTENCIA = [
  { id: 'em_diagnostico', rotulo: 'Em diagnóstico' }, { id: 'orcamento_aprovado', rotulo: 'Orçamento aprovado' }, { id: 'em_testes', rotulo: 'Em testes' },
  { id: 'pronto_retirada', rotulo: 'Pronto para retirada' }, { id: 'devolvido_sem_reparo', rotulo: 'Devolvido sem reparo' },
] as const;
export const IDS_AUTOMATICAS: string[] = COLUNAS_ASSISTENCIA.map((c) => c.id);
export type ColunaId = (typeof COLUNAS)[number]['id'] | (typeof COLUNAS_ASSISTENCIA)[number]['id'];
export const TODAS_COLUNAS = [...COLUNAS, ...COLUNAS_ASSISTENCIA] as { id: ColunaId; rotulo: string }[];
// Ordem das colunas: empresa só de assistência segue a ordem da bancada; as demais mantêm o quadro padrão (+ colunas da assistência antes de Finalizadas).
const ORDEM_INTERNA: ColunaId[] = ['abertas', 'em_diagnostico', 'aguardando_aprovacao', 'orcamento_aprovado', 'aguardando_pecas', 'em_atendimento', 'em_testes', 'pronto_retirada', 'devolvido_sem_reparo', 'finalizadas', 'canceladas'];
export function ordemColunas(soInterna: boolean, temInterna: boolean): { id: ColunaId; rotulo: string }[] {
  if (soInterna) return ORDEM_INTERNA.map((id) => TODAS_COLUNAS.find((c) => c.id === id)!);
  if (!temInterna) return [...COLUNAS];
  const i = COLUNAS.findIndex((c) => c.id === 'finalizadas'); return [...COLUNAS.slice(0, i), ...COLUNAS_ASSISTENCIA, ...COLUNAS.slice(i)] as any;
}
// Sinais lidos do andamento da assistência (uma linha por O.S. interna).
export type AndamentoInterna = { diagnostico: boolean; resultado: string | null; orcamentoAprovado: boolean; testes: 'nenhum' | 'andamento' | 'aprovado'; pronto: boolean; retirado: boolean };
export function colunaDaOs(o: { status: string; tipo_negocio?: string | null; andamento?: AndamentoInterna | null }): ColunaId {
  const a = o.andamento; if (o.tipo_negocio !== 'interna' || !a) return colunaDoStatus(o.status);
  const st = o.status;
  if (st === 'cancelada') return 'canceladas';
  if (st === 'concluida') {
    if (a.resultado === 'sem_reparo') return 'devolvido_sem_reparo'; if (a.retirado) return 'finalizadas'; if (a.pronto) return 'pronto_retirada'; return a.testes === 'nenhum' ? 'finalizadas' : 'em_testes'; // sem checklist nem retirada = O.S. antiga, já entregue
  }
  if (a.pronto && !a.retirado) return 'pronto_retirada'; // marcado como pronto antes de finalizar a O.S.
  if (st === 'aguardando_pecas') return 'aguardando_pecas';
  if (st === 'aguardando_aprovacao') return 'aguardando_aprovacao';
  if (st === 'aguardando_finalizacao' || st === 'aguardando_pagamento' || a.testes === 'andamento') return 'em_testes';
  if (['em_atendimento', 'em_execucao', 'em_deslocamento', 'pausada'].includes(st)) return 'em_atendimento';
  if (a.orcamentoAprovado) return 'orcamento_aprovado';
  if (st === 'aguardando_orcamento' || a.diagnostico) return 'em_diagnostico';
  return colunaDoStatus(st);
}

export function colunaDoStatus(status: string): ColunaId {
  switch (status) {
    case 'agendada': return 'agendadas';
    case 'em_deslocamento': case 'em_atendimento': case 'em_execucao': return 'em_atendimento';
    case 'pausada': return 'pausadas';
    case 'aguardando_pecas': return 'aguardando_pecas';
    case 'aguardando_aprovacao': return 'aguardando_aprovacao';
    case 'aguardando_finalizacao': case 'aguardando_pagamento': return 'aguardando_assinatura';
    case 'concluida': return 'finalizadas';
    case 'cancelada': return 'canceladas';
    default: return 'abertas'; // aberta, aguardando_orcamento
  }
}
export const atrasada = (previsto: string | null, status: string, agora = Date.now()) => !!previsto && status !== 'concluida' && status !== 'cancelada' && new Date(previsto).getTime() < agora;
export const ROTULO_MODALIDADE: Record<string, string> = { hora_corrida: 'Hora corrida', valor_fechado: 'Valor fechado' };

// Resposta de os_mover → mensagem e destino na interface
export type ResultadoMover = { ok: boolean; erro?: string; finalizar?: boolean };
export function mensagemMover(r: ResultadoMover): { tipo: 'ok' | 'erro' | 'finalizar'; texto: string } {
  if (r.ok) return { tipo: 'ok', texto: 'O.S. movida.' };
  if (r.finalizar) return { tipo: 'finalizar', texto: r.erro ?? 'Conclua as etapas obrigatórias dentro da O.S.' };
  return { tipo: 'erro', texto: r.erro ?? 'Não foi possível mover a O.S.' };
}
export type CartaoKanban = { id: string; status: string; tipo_negocio?: string | null; andamento?: AndamentoInterna | null; previsto_em: string | null; prioridade: string; modalidade: string; numero: number; clientes: { nome: string } | null };
export type FiltrosKanban = { busca: string; prioridade: string | null; modalidade: string | null; tipo: string | null; atrasadas: boolean; minhas: boolean; periodo: 'tudo' | 'hoje' | '7d' | '30d' };
export const norm = (v: unknown) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function filtrar<T extends CartaoKanban & { tipo_id?: string | null; tecnico_id?: string | null; criado_em?: string }>(l: T[], f: FiltrosKanban, uid: string | undefined, agora = Date.now(), nomeTec?: (id?: string | null) => string | null): T[] {
  const b = norm(f.busca.trim()); const n = Number(b.replace('#', ''));
  const desde = f.periodo === 'hoje' ? agora - 86400000 : f.periodo === '7d' ? agora - 7 * 86400000 : f.periodo === '30d' ? agora - 30 * 86400000 : 0;
  return l.filter((o) => (!b || (Number.isInteger(n) && b.replace('#', '') !== '' && o.numero === n) || [(o as any).clientes?.nome, (o as any).equipamentos?.nome, (o as any).equipamentos?.marca, (o as any).equipamentos?.modelo, (o as any).equipamentos?.serie, (o as any).tipos_atendimento?.nome, (o as any).descricao, nomeTec?.(o.tecnico_id)].some((x) => norm(x).includes(b)))
    && (!f.prioridade || o.prioridade === f.prioridade) && (!f.modalidade || o.modalidade === f.modalidade) && (!f.tipo || o.tipo_id === f.tipo)
    && (!f.atrasadas || atrasada(o.previsto_em, o.status, agora)) && (!f.minhas || o.tecnico_id === uid) && (!desde || !o.criado_em || new Date(o.criado_em).getTime() >= desde));
}

export const ROTULO_STATUS_FIN: Record<string, string> = { pendente: 'Pendente', a_receber: 'A receber', parcial: 'Parcialmente recebido', recebido: 'Recebido', vencido: 'Vencido', sem_cobranca: 'Sem cobrança', estornado: 'Estornado' };

// Situação financeira de uma O.S. a partir da conta a receber carregada (espelha core.os_fin / os_status_fin).
export function statusFinDaConta(conta: { parcelas: { valor: number | string; pago: number | string; vencimento: string; status: string; pagamentos?: { estorno_de?: string | null }[] }[] } | null | undefined, statusOs: string, hoje = new Date().toISOString().slice(0, 10)): string {
  if (!conta) return statusOs === 'concluida' || statusOs === 'cancelada' ? 'sem_cobranca' : 'pendente';
  const ps = conta.parcelas.filter((p) => p.status !== 'cancelada'); const valor = ps.reduce((a, p) => a + Number(p.valor), 0); const pago = ps.reduce((a, p) => a + Number(p.pago), 0);
  if (pago <= 0 && conta.parcelas.some((p) => (p.pagamentos ?? []).some((g) => g.estorno_de))) return 'estornado';
  if (valor - pago <= 0.004) return 'recebido';
  if (ps.some((p) => ['aberta', 'parcial'].includes(p.status) && p.vencimento < hoje)) return 'vencido';
  return pago > 0 ? 'parcial' : 'a_receber';
}
