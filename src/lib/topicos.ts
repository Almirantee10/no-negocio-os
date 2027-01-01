// Tópicos da O.S. aberta (central de atendimento com navegação livre). Funções puras, testadas em tests/unit/topicos.test.ts.
export type TopicoId = 'cadastro' | 'geral' | 'km' | 'km_ini' | 'km_fim' | 'horas' | 'servicos' | 'pecas' | 'diagnostico' | 'orcamento' | 'fotos' | 'despesas' | 'financeiro' | 'pagamento' | 'qualidade' | 'pronta' | 'assinaturas';
export type Topico = { id: TopicoId; rotulo: string; icone: string };
export type CtxTopicos = { tipoNegocio?: string | null; modalidade?: string | null; temHoras?: boolean; temKm?: boolean; temServicos?: boolean; modoKm?: string | null };

const T: Record<TopicoId, Topico> = {
  cadastro: { id: 'cadastro', rotulo: 'Cadastro', icone: 'id-card-outline' },
  geral: { id: 'geral', rotulo: 'Geral', icone: 'clipboard-outline' },
  km: { id: 'km', rotulo: 'KM total', icone: 'navigate-outline' },
  km_ini: { id: 'km_ini', rotulo: 'KM inicial', icone: 'navigate-outline' },
  km_fim: { id: 'km_fim', rotulo: 'KM final', icone: 'flag-outline' },
  horas: { id: 'horas', rotulo: 'Horas', icone: 'time-outline' },
  servicos: { id: 'servicos', rotulo: 'Serviços', icone: 'construct-outline' },
  pecas: { id: 'pecas', rotulo: 'Peças', icone: 'cube-outline' },
  diagnostico: { id: 'diagnostico', rotulo: 'Diagnóstico', icone: 'document-text-outline' },
  orcamento: { id: 'orcamento', rotulo: 'Orçamento', icone: 'pricetag-outline' },
  fotos: { id: 'fotos', rotulo: 'Fotos', icone: 'camera-outline' },
  despesas: { id: 'despesas', rotulo: 'Despesas', icone: 'receipt-outline' },
  financeiro: { id: 'financeiro', rotulo: 'Resumo', icone: 'cash-outline' },
  pagamento: { id: 'pagamento', rotulo: 'Pagamento', icone: 'card-outline' },
  qualidade: { id: 'qualidade', rotulo: 'Testes', icone: 'shield-checkmark-outline' },
  pronta: { id: 'pronta', rotulo: 'Pronta p/ retirada', icone: 'cube-outline' },
  assinaturas: { id: 'assinaturas', rotulo: 'Assinaturas', icone: 'create-outline' },
};

// Horas e KM: só em hora corrida (agro e urbano). Assistência interna nunca. Se já houver registro, o tópico continua visível (nada se perde).
export function usaHoras(c: CtxTopicos) { return c.tipoNegocio !== 'interna' && (c.modalidade === 'hora_corrida' || !!c.temHoras); }
export function usaKm(c: CtxTopicos) { return c.tipoNegocio !== 'interna' && (c.modalidade === 'hora_corrida' || !!c.temKm); }

export function topicosDisponiveis(c: CtxTopicos): Topico[] {
  const interna = c.tipoNegocio === 'interna';
  const l: Topico[] = [T.cadastro, interna ? { ...T.geral, rotulo: 'Recebimento' } : T.geral];
  // Hora e KM: KM inicial vem antes da mão de obra e KM final depois do diagnóstico. Na modalidade de KM total existe uma única etapa.
  const kmTotal = usaKm(c) && c.modoKm === 'total'; const kmSep = usaKm(c) && !kmTotal;
  if (kmSep) l.push(T.km_ini);
  if (usaHoras(c)) l.push({ ...T.horas, rotulo: 'Mão de obra', icone: 'hammer-outline' });
  // Hora e KM: a mão de obra vem dos apontamentos, sem lançamento manual de serviços (a aba só aparece se já houver serviço lançado).
  const horaKm = !interna && c.modalidade === 'hora_corrida';
  // Assistência interna: diagnóstico → mão de obra → peças → orçamento (usa o que foi preenchido antes) → fotos.
  if (interna) l.push(T.diagnostico);
  if (!horaKm || c.temServicos) l.push(interna ? { ...T.servicos, rotulo: 'Mão de obra' } : T.servicos);
  l.push(T.pecas); if (interna) l.push(T.orcamento); else l.push(T.diagnostico);
  if (kmSep) l.push(T.km_fim); else if (kmTotal) l.push(T.km);
  l.push(T.fotos);
  if (!interna) l.push(T.despesas);
  if (interna) l.push(T.qualidade);
  // Assistência interna: Pagamento antes do Resumo financeiro (o resumo já mostra as condições definidas e a prévia do PDF). Demais segmentos: ordem anterior.
  if (interna) l.push(T.pagamento, T.financeiro, T.pronta, T.assinaturas); else l.push(T.financeiro, T.pagamento, T.assinaturas);
  return l;
}

export type Pendencia = { texto: string; topico: TopicoId };
export type EntradaPend = {
  tipoNegocio?: string | null; usaHoras: boolean; usaKm: boolean; modoHoras?: string; iniciado: boolean; encerrado: boolean; pausado?: boolean;
  deslocamentos: { km_ini: number | null; km_fim: number | null }[]; diagnostico: string; servico: string;
  fotosObrigatorias: boolean; fotosAntes: number; fotosDepois: number; assinCliente: boolean; assinTecnico: boolean; exigeProntoRetirada?: boolean; prontoRetirada?: boolean;
  /** Apontamentos de outros técnicos ainda não finalizados (em andamento ou pausados). */
  apontamentosAbertos?: { nome: string; pausado: boolean }[];
};
// Só na finalização: lista objetiva do que falta, cada item leva ao tópico correspondente.
export function pendenciasFinalizacao(e: EntradaPend): Pendencia[] {
  const p: Pendencia[] = [];
  if (e.usaHoras && e.modoHoras === 'automatico' && e.iniciado && !e.encerrado) p.push({ texto: 'Cronômetro ainda em andamento: encerre o apontamento', topico: 'horas' });
  for (const a of e.apontamentosAbertos ?? []) p.push({ texto: `${a.nome}: atendimento ${a.pausado ? 'pausado' : 'em andamento'}. Regularize o apontamento antes de finalizar a O.S.`, topico: 'horas' });
  if (e.usaKm && e.deslocamentos.some((d) => d.km_ini != null && d.km_fim == null)) p.push({ texto: 'Quilometragem inicial registrada sem conclusão', topico: 'km_fim' });
  if (!e.diagnostico.trim()) p.push({ texto: 'Diagnóstico técnico não informado', topico: 'diagnostico' });
  if (!e.servico.trim()) p.push({ texto: 'Serviço realizado não informado', topico: 'diagnostico' });
  if (e.fotosObrigatorias && !e.fotosAntes) p.push({ texto: 'Fotos antes do atendimento', topico: 'fotos' });
  if (e.fotosObrigatorias && !e.fotosDepois) p.push({ texto: 'Fotos depois do atendimento', topico: 'fotos' });
  if (e.exigeProntoRetirada && !e.prontoRetirada) p.push({ texto: 'Marcar o equipamento como pronto para retirada', topico: 'pronta' });
  if (!e.assinCliente) p.push({ texto: 'Assinatura do cliente pendente', topico: 'assinaturas' });
  if (!e.assinTecnico) p.push({ texto: 'Assinatura do técnico pendente', topico: 'assinaturas' });
  return p;
}
export const kmPendente = (d: { km_ini: number | null; km_fim: number | null }[]) => d.some((x) => x.km_ini != null && x.km_fim == null);
