// Regras puras do fluxo de atendimento por etapas (testadas em tests/unit/fluxo.test.ts).
export const ETAPAS = ['Identificação', 'Início do atendimento', 'Fotos antes', 'Diagnóstico e execução', 'Fotos depois', 'Encerramento', 'Revisão', 'Assinaturas', 'Finalização'] as const;
export type SituacaoEtapa = 'pendente' | 'andamento' | 'concluida' | 'erro';

export type ModoHoras = 'automatico' | 'manual_horarios' | 'manual_total' | 'sem';
export type ModoKm = 'inicial_final' | 'total' | 'sem';
export type EntradaFluxo = {
  modo_horas?: ModoHoras; etapa: number; usa_fluxo: boolean; encerrado_em: string | null; concluida: boolean;
  diagnostico: string | null; servico: string | null; assinatura_cliente: boolean; assinatura_tecnico: boolean;
  fotos_antes: number; fotos_depois: number; fotos_obrigatorias: boolean;
};
const preenchido = (v: string | null | undefined) => !!v && v.trim().length > 0;

// Critério de cada etapa e se ela é obrigatória.
export function criterios(e: EntradaFluxo): { ok: boolean; obrig: boolean; motivo: string }[] {
  return [
    { ok: true, obrig: false, motivo: '' },
    { ok: e.usa_fluxo, obrig: true, motivo: (e.modo_horas ?? 'automatico') === 'automatico' ? 'Inicie o atendimento.' : 'Informe as horas ou escolha “Sem controle de horas”.' },
    { ok: e.fotos_antes > 0 || (!e.fotos_obrigatorias && e.etapa > 3), obrig: e.fotos_obrigatorias, motivo: 'Adicione ao menos uma foto antes do serviço.' },
    { ok: preenchido(e.diagnostico) && preenchido(e.servico), obrig: true, motivo: 'Preencha o diagnóstico técnico e os serviços realizados.' },
    { ok: e.fotos_depois > 0 || (!e.fotos_obrigatorias && e.etapa > 5), obrig: e.fotos_obrigatorias, motivo: 'Adicione ao menos uma foto depois do serviço.' },
    { ok: !!e.encerrado_em || e.modo_horas === 'sem' || e.modo_horas === 'manual_total', obrig: true, motivo: 'Encerre o atendimento.' },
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

// ===== Horas efetivas e cobrança (regras puras; o banco aplica as mesmas em core.horas_seg) =====
export type DadosHoras = { modo_horas?: ModoHoras | null; horas_manual_seg?: number | null; iniciado_em: string | null; encerrado_em: string | null; pausado_em: string | null; pausa_total_seg: number; horas_anteriores_seg?: number | null };

// Horas efetivamente trabalhadas = decorrido - pausas. Retorna null quando não há controle/registro (nunca "zero" falso).
export function horasEfetivasSeg(o: DadosHoras, agora: number): number | null {
  const modo = o.modo_horas ?? 'automatico';
  if (modo === 'sem') return null;
  if (modo === 'manual_total') return o.horas_manual_seg ?? null;
  const ant = o.horas_anteriores_seg ?? 0; // apontamentos anteriores já encerrados e guardados
  if (!o.iniciado_em) return ant > 0 ? ant : null;
  return ant + tempoTrabalhadoSeg({ iniciado_em: o.iniciado_em, encerrado_em: o.encerrado_em, pausado_em: o.pausado_em, pausa_total_seg: o.pausa_total_seg }, agora);
}
export const decorridoSeg = (o: DadosHoras, agora: number): number | null => !o.iniciado_em ? null : Math.max(0, Math.floor(((o.encerrado_em ? new Date(o.encerrado_em).getTime() : agora) - new Date(o.iniciado_em).getTime()) / 1000));
// 7h30min -> 7,5 h (duas casas)
export const horasDecimais = (seg: number) => Math.round((seg * 10000) / 3600) / 10000; // 1h20 = 1,3333 h (4 casas; o total em R$ é arredondado em 2 casas)
// Quantidade de horas SEM arredondar para fins de cobrança (8 casas): 00:02:03 × R$ 500/h = R$ 17,08. O arredondamento a 2 casas é só do valor final da linha.
export const horasPrecisas = (seg: number) => Math.round((seg * 1e8) / 3600) / 1e8;
// Regra única de cobrança automática: Hora e KM cobram horas e km por padrão; só deixa de cobrar se a O.S. foi marcada assim ou veio de orçamento.
export const cobrarAutoEfetivo = (os: { cobrar_hora?: boolean | null; cobrar_km?: boolean | null; orcamento_id?: string | null }) => ({ hora: os.cobrar_hora ?? !os.orcamento_id, km: os.cobrar_km ?? !os.orcamento_id });
export const arred2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export const valorMaoObra = (seg: number, valorHora: number) => arred2((seg / 3600) * valorHora);

export type Desloc = { km_ini: number | null; km_fim: number | null; km_total: number };
export function kmPercurso(ini: number, fim: number): number | null { return Number.isFinite(ini) && Number.isFinite(fim) && ini >= 0 && fim >= ini ? Math.round((fim - ini) * 10) / 10 : null; }
export const kmTotal = (rows: Desloc[]) => Math.round(rows.reduce((a, r) => a + Number(r.km_total), 0) * 10) / 10;
export const valorDeslocamento = (km: number, valorKm: number) => arred2(km * valorKm);

export const ROTULO_MAO_OBRA = 'Mão de obra (horas trabalhadas)';
export const ROTULO_DESLOC = 'Deslocamento (km percorridos)';
type ItemAuto = { tipo: string; descricao: string; qtd: number; valor_unit: number; custo_unit?: number; produto_id?: string | null };
// Cada técnico adicional da equipe tem a sua própria linha de mão de obra: "Mão de obra (horas trabalhadas) · Nome".
export const rotuloMaoObraTec = (nome: string) => `${ROTULO_MAO_OBRA} · ${nome}`;
export const ehMaoObra = (d: string) => d === ROTULO_MAO_OBRA || d.startsWith(ROTULO_MAO_OBRA + ' · ');
export const ehDesloc = (d: string) => d === ROTULO_DESLOC || d.startsWith(ROTULO_DESLOC + ' · ');
export const ehLinhaAuto = (d: string) => ehMaoObra(d) || ehDesloc(d);
export type TempoEquipe = { nome: string; seg: number; valorHora: number | null };
export type RegistroHora = { seg: number; valor: number | null };
export type RegistroKm = { km: number; valor: number | null };
const brlTxt = (n: number) => n.toFixed(2).replace('.', ',');
// Agrupa registros pelo valor unitário (um apontamento negociado a outro valor vira outra linha, sem alterar os demais).
function porValor<R extends { valor: number | null }>(regs: R[], padrao: number | null, qtd: (r: R) => number): { valor: number; qtd: number }[] {
  const g = new Map<number, number>();
  for (const r of regs) { const v = r.valor ?? padrao; const q = qtd(r); if (v && q > 0) g.set(v, (g.get(v) ?? 0) + q); }
  return [...g.entries()].map(([valor, q]) => ({ valor, qtd: q }));
}
// Substitui/remove as linhas automáticas de mão de obra e deslocamento mantendo as demais intactas.
export function aplicarCobrancaAuto<T extends ItemAuto>(itens: T[], o: { horas: RegistroHora[]; valorHora: number | null; cobrarHora: boolean; kms: RegistroKm[]; valorKm: number | null; cobrarKm: boolean; equipe?: TempoEquipe[] }, novo: (i: ItemAuto) => T): T[] {
  const base = itens.filter((i) => !ehLinhaAuto(i.descricao));
  const extra: T[] = [];
  if (o.cobrarHora) porValor(o.horas, o.valorHora, (r) => r.seg).forEach((g, i) => extra.push(novo({ tipo: 'servico', descricao: i === 0 ? ROTULO_MAO_OBRA : `${ROTULO_MAO_OBRA} · R$ ${brlTxt(g.valor)}/h`, qtd: horasPrecisas(g.qtd), valor_unit: g.valor, custo_unit: 0 })));
  if (o.cobrarHora) for (const e of o.equipe ?? []) { const vh = e.valorHora ?? o.valorHora; if (e.seg > 0 && vh) extra.push(novo({ tipo: 'servico', descricao: rotuloMaoObraTec(e.nome), qtd: horasPrecisas(e.seg), valor_unit: vh, custo_unit: 0 })); }
  if (o.cobrarKm) porValor(o.kms, o.valorKm, (r) => r.km).forEach((g, i) => extra.push(novo({ tipo: 'deslocamento', descricao: i === 0 ? ROTULO_DESLOC : `${ROTULO_DESLOC} · R$ ${brlTxt(g.valor)}/km`, qtd: Math.round(g.qtd * 10) / 10, valor_unit: g.valor, custo_unit: 0 })));
  return [...base, ...extra];
}

// Tempo trabalhado de um técnico adicional (mesmo cálculo do cronômetro principal: horários gravados menos pausas).
export const segTempoTec = (t: { iniciado_em: string; pausado_em: string | null; pausa_total_seg: number; encerrado_em: string | null; trabalhado_seg?: number | null }, agora: number): number =>
  t.encerrado_em && t.trabalhado_seg != null ? t.trabalhado_seg : tempoTrabalhadoSeg({ iniciado_em: t.iniciado_em, encerrado_em: t.encerrado_em, pausado_em: t.pausado_em, pausa_total_seg: t.pausa_total_seg }, agora);

// ---- Apontamentos (KM e mão de obra): cálculos puros ----
// 3 h 30 min = 3,5 h (nunca 3,30). Retorna null se a entrada for inválida.
export function segDeHoraMinuto(h: string | number, m: string | number): number | null {
  const hh = Number(String(h).trim() || 0), mm = Number(String(m).trim() || 0);
  if (!Number.isInteger(hh) || !Number.isInteger(mm) || hh < 0 || mm < 0 || mm > 59 || hh * 60 + mm <= 0) return null;
  return hh * 3600 + mm * 60;
}
export const valorKmRegistro = (km: number, valorKm: number) => arred2(km * valorKm);
// Aceita "2,5", "2.5", "1.234,56".
export function numeroBR(v: string): number | null {
  const x = v.trim(); if (!x) return null;
  const n = Number(/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(x) ? x.replace(/\./g, '').replace(',', '.') : x.replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : null;
}
