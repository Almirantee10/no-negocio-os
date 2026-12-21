// Regras puras do fluxo de atendimento por etapas (testadas em tests/unit/fluxo.test.ts).
export const ETAPAS = ['Identificação', 'Início do atendimento', 'Fotos antes', 'Diagnóstico e execução', 'Fotos depois', 'Encerramento', 'Revisão', 'Assinaturas', 'Finalização'] as const;
export type SituacaoEtapa = 'pendente' | 'andamento' | 'concluida' | 'erro';

export type EntradaFluxo = {
  etapa: number; usa_fluxo: boolean; encerrado_em: string | null; concluida: boolean;
  diagnostico: string | null; servico: string | null; assinatura_cliente: boolean; assinatura_tecnico: boolean;
  fotos_antes: number; fotos_depois: number; fotos_obrigatorias: boolean;
};
const preenchido = (v: string | null | undefined) => !!v && v.trim().length > 0;

// Critério de cada etapa e se ela é obrigatória.
export function criterios(e: EntradaFluxo): { ok: boolean; obrig: boolean; motivo: string }[] {
  return [
    { ok: true, obrig: false, motivo: '' },
    { ok: e.usa_fluxo, obrig: true, motivo: 'Inicie o atendimento.' },
    { ok: e.fotos_antes > 0 || (!e.fotos_obrigatorias && e.etapa > 3), obrig: e.fotos_obrigatorias, motivo: 'Adicione ao menos uma foto antes do serviço.' },
    { ok: preenchido(e.diagnostico) && preenchido(e.servico), obrig: true, motivo: 'Preencha o diagnóstico técnico e os serviços realizados.' },
    { ok: e.fotos_depois > 0 || (!e.fotos_obrigatorias && e.etapa > 5), obrig: e.fotos_obrigatorias, motivo: 'Adicione ao menos uma foto depois do serviço.' },
    { ok: !!e.encerrado_em, obrig: true, motivo: 'Encerre o atendimento.' },
    { ok: e.etapa > 7 || e.concluida, obrig: false, motivo: '' },
    { ok: e.assinatura_cliente && e.assinatura_tecnico, obrig: true, motivo: 'Colete as assinaturas do cliente e do técnico.' },
    { ok: e.concluida, obrig: true, motivo: '' },
  ];
}

// cinza = pendente · azul = em andamento · verde = concluída · vermelho = obrigatória pendente (em etapa já ultrapassada)
export function situacaoEtapas(e: EntradaFluxo): SituacaoEtapa[] {
  const c = criterios(e);
  return c.map((x, i) => {
    const n = i + 1;
    if (n === e.etapa && !e.concluida) return 'andamento';
    if (x.ok) return 'concluida';
    if (x.obrig && n < e.etapa) return 'erro';
    return 'pendente';
  });
}

// Só avança se as etapas obrigatórias anteriores ao destino estiverem cumpridas.
export function bloqueioAvanco(e: EntradaFluxo, destino: number): string | null {
  if (destino <= e.etapa) return null;
  const c = criterios({ ...e, etapa: destino });
  for (let i = 0; i < destino - 1; i++) if (c[i].obrig && !c[i].ok) return c[i].motivo;
  return null;
}

export function tempoTrabalhadoSeg(o: { iniciado_em: string | null; encerrado_em: string | null; pausado_em: string | null; pausa_total_seg: number }, agora: number): number {
  if (!o.iniciado_em) return 0;
  const ini = new Date(o.iniciado_em).getTime();
  const fim = o.encerrado_em ? new Date(o.encerrado_em).getTime() : agora;
  let pausa = o.pausa_total_seg * 1000;
  if (o.pausado_em && !o.encerrado_em) pausa += Math.max(0, agora - new Date(o.pausado_em).getTime());
  return Math.max(0, Math.floor((fim - ini - pausa) / 1000));
}

export function formatDuracao(seg: number): string {
  const s = Math.max(0, Math.floor(seg)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}
export function formatDuracaoCurta(seg: number): string {
  const s = Math.max(0, Math.round(seg)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h ? `${h} h ${m} min` : `${m} min`;
}
