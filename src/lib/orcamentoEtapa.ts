// Regras puras da etapa de Orçamento da assistência técnica interna (testadas em tests/unit/orcamentoEtapa.test.ts).
export type SituacaoOrc = 'nao_gerado' | 'elaboracao' | 'aguardando' | 'aprovado' | 'reprovado' | 'dispensado';
export const ROTULO_SITUACAO: Record<SituacaoOrc, string> = {
  nao_gerado: 'Orçamento não gerado', elaboracao: 'Orçamento em elaboração', aguardando: 'Aguardando aprovação',
  aprovado: 'Orçamento aprovado', reprovado: 'Orçamento reprovado', dispensado: 'Serviço previamente autorizado',
};
export function situacaoOrcamento(orc: { status: string } | null | undefined, dispensado: boolean): SituacaoOrc {
  if (!orc) return dispensado ? 'dispensado' : 'nao_gerado';
  if (dispensado && !['aprovado', 'convertido'].includes(orc.status)) return 'dispensado';
  if (orc.status === 'aprovado' || orc.status === 'convertido') return 'aprovado';
  if (orc.status === 'enviado' || orc.status === 'visualizado') return 'aguardando';
  if (orc.status === 'recusado') return 'reprovado';
  return 'elaboracao';
}
// A execução só fica bloqueada enquanto o orçamento enviado aguarda a decisão do cliente (e não foi dispensado).
export const bloqueiaExecucao = (s: SituacaoOrc) => s === 'aguardando';
type It = { tipo: string; descricao: string; qtd: number | string; valor_unit: number | string };
export const totalItens = (l: It[], desconto = 0) => Math.max(0, Math.round((l.reduce((a, i) => a + Number(i.qtd) * Number(i.valor_unit), 0) - Number(desconto || 0)) * 100) / 100);
export const assinaturaItens = (l: It[]) => l.map((i) => `${i.tipo}|${i.descricao.trim()}|${Number(i.qtd)}|${Number(i.valor_unit)}`).sort().join('~');
// Diferença entre a versão aprovada e a atual: itens novos, removidos e variação do total.
export function diferencaRevisao(aprovados: It[], atuais: It[], descAprov = 0, descAtual = 0) {
  const chave = (i: It) => `${i.tipo}|${i.descricao.trim()}|${Number(i.qtd)}|${Number(i.valor_unit)}`;
  const a = new Set(aprovados.map(chave)); const b = new Set(atuais.map(chave));
  const novos = atuais.filter((i) => !a.has(chave(i))); const removidos = aprovados.filter((i) => !b.has(chave(i)));
  const anterior = totalItens(aprovados, descAprov); const novo = totalItens(atuais, descAtual);
  return { novos, removidos, anterior, novo, diferenca: Math.round((novo - anterior) * 100) / 100 };
}
