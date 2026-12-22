// Definições dos relatórios do painel: cada um filtra/monta linhas e colunas; a exportação é CSV (abre no Excel) ou página para imprimir/salvar em PDF.
import { COLUNAS, PRESETS, diasCalendario, rotuloStatus, textoCelula, type ColunaDef, type Linha } from './admin';
export type Dados = { cabecalho: string[]; linhas: (string | number | null)[][] };
export type Periodo = { de?: string; ate?: string }; // AAAA-MM-DD
const dentro = (iso: string | null | undefined, p: Periodo) => { if (!iso) return false; const d = iso.slice(0, 10); return (!p.de || d >= p.de) && (!p.ate || d <= p.ate); };
const col = (...ids: string[]): ColunaDef[] => ids.map((i) => COLUNAS.find((c) => c.id === i)!);
const deLinhas = (rows: Linha[], cols: ColunaDef[]): Dados => ({ cabecalho: cols.map((c) => c.titulo), linhas: rows.map((l) => cols.map((c) => textoCelula(c, l))) });
const base = col('codigo', 'nome', 'proprietario', 'doc', 'email', 'whatsapp', 'cidade', 'uf', 'segmento', 'criado', 'status', 'mensalidade', 'venc');

export type Relatorio = { id: string; titulo: string; financeiro?: boolean; usaPeriodo?: boolean; montar: (rows: Linha[], p: Periodo) => Dados };
export const RELATORIOS: Relatorio[] = [
  { id: 'base', titulo: 'Base de clientes', montar: (r) => deLinhas(r, base) },
  { id: 'cadastros', titulo: 'Cadastros por período', usaPeriodo: true, montar: (r, p) => deLinhas(r.filter((l) => dentro(l.criado_em, p)), col('codigo', 'nome', 'proprietario', 'whatsapp', 'segmento', 'criado', 'origem', 'status')) },
  { id: 'segmento', titulo: 'Clientes por segmento', montar: (r) => { const m = new Map<string, number>(); r.forEach((l) => (l.segmento ?? ['(sem segmento)']).forEach((s) => m.set(s, (m.get(s) ?? 0) + 1))); return { cabecalho: ['Segmento', 'Clientes'], linhas: [...m.entries()].sort((a, b) => b[1] - a[1]) }; } },
  { id: 'cidade', titulo: 'Clientes por cidade e estado', montar: (r) => { const m = new Map<string, number>(); r.forEach((l) => { const k = `${l.cidade ?? '(sem cidade)'} / ${l.uf ?? '—'}`; m.set(k, (m.get(k) ?? 0) + 1); }); return { cabecalho: ['Cidade / UF', 'Clientes'], linhas: [...m.entries()].sort((a, b) => b[1] - a[1]) }; } },
  { id: 'testes', titulo: 'Testes gratuitos', montar: (r) => deLinhas(r.filter((l) => ['em_teste', 'teste_expirado'].includes(l.status)), col('nome', 'proprietario', 'whatsapp', 'criado', 'trial_fim', 'dias', 'status', 'ult_acesso', 'resp')) },
  { id: 'conversao', titulo: 'Conversão de testes', montar: (r) => { const total = r.length, conv = r.filter((l) => l.contratada_em).length, exp = r.filter((l) => l.status === 'teste_expirado').length, teste = r.filter((l) => l.status === 'em_teste').length;
    return { cabecalho: ['Indicador', 'Valor'], linhas: [['Empresas cadastradas', total], ['Em teste agora', teste], ['Testes expirados sem contratar', exp], ['Já contrataram', conv], ['Conversão (%)', total - teste ? Math.round((1000 * conv) / (total - teste)) / 10 : 0]] }; } },
  { id: 'ativas', titulo: 'Assinaturas ativas', financeiro: true, montar: (r) => deLinhas(r.filter((l) => l.status === 'ativa'), col('nome', 'proprietario', 'whatsapp', 'plano', 'mensalidade', 'venc', 'ult_pag')) },
  { id: 'inadimplencia', titulo: 'Inadimplência', financeiro: true, montar: (r) => deLinhas(r.filter((l) => l.status === 'vencida'), col('nome', 'proprietario', 'whatsapp', 'mensalidade', 'venc', 'atraso')) },
  { id: 'vencimentos', titulo: 'Vencimentos (próximos 30 dias)', financeiro: true, montar: (r) => deLinhas(r.filter((l) => l.status === 'ativa' && (diasCalendario(l.proximo_vencimento) ?? -1) >= 0 && (diasCalendario(l.proximo_vencimento) ?? 99) <= 30), col('nome', 'proprietario', 'whatsapp', 'mensalidade', 'venc')) },
  { id: 'cancelamentos', titulo: 'Cancelamentos', montar: (r) => ({ cabecalho: ['Empresa', 'Proprietário', 'Situação', 'Acesso até', 'Motivo'], linhas: r.filter((l) => l.status_gravado === 'cancelada' || l.motivo_cancelamento).map((l) => [l.nome, l.proprietario ?? '', rotuloStatus(l.status), l.periodo_fim ? new Date(l.periodo_fim).toLocaleDateString('pt-BR') : '', l.motivo_cancelamento ?? '']) }) },
  { id: 'liberacoes', titulo: 'Cortesias e liberações', montar: (r) => deLinhas(r.filter((l) => ['cortesia', 'liberada_manual'].includes(l.status)), col('nome', 'proprietario', 'whatsapp', 'status', 'venc')) },
  { id: 'descontos', titulo: 'Descontos concedidos', financeiro: true, montar: (r) => ({ cabecalho: ['Empresa', 'Desconto (%)', 'Cupom', 'Valor do plano', 'Valor efetivo'], linhas: r.filter((l) => (l.desconto_pct ?? 0) > 0).map((l) => [l.nome, l.desconto_pct ?? 0, l.cupom ?? '', l.valor_mensal ?? '', l.valor_efetivo ?? '']) }) },
  { id: 'comercial', titulo: 'Histórico comercial', montar: (r) => ({ cabecalho: ['Empresa', 'Etapa', 'Responsável', 'Último contato', 'Próximo contato', 'Interesse', 'Dificuldades', 'Motivo de não contratar'], linhas: r.filter((l) => l.etapa || l.ultimo_contato || l.interesse).map((l) => [l.nome, l.etapa ?? '', l.responsavel_comercial ?? '', l.ultimo_contato ? new Date(l.ultimo_contato).toLocaleDateString('pt-BR') : '', l.proximo_contato ?? '', l.interesse ?? '', l.dificuldades ?? '', l.motivo_nao_contratacao ?? '']) }) },
];
export function htmlRelatorio(titulo: string, d: Dados, filtro: string): string {
  const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(titulo)}</title><style>body{font-family:Arial,sans-serif;margin:24px;color:#111}h1{font-size:20px;margin:0}p{color:#555;font-size:12px}table{border-collapse:collapse;width:100%;font-size:12px;margin-top:12px}th,td{border:1px solid #ccc;padding:5px 7px;text-align:left}th{background:#eee}</style></head><body><h1>NO NEGÓCIO O.S. — ${esc(titulo)}</h1><p>${esc(filtro)} · gerado em ${new Date().toLocaleString('pt-BR')} · ${d.linhas.length} registro(s)</p><table><thead><tr>${d.cabecalho.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${d.linhas.map((l) => `<tr>${l.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></body></html>`;
}
void PRESETS;
