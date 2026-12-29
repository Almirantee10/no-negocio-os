import { paraCsv } from './csv';

export type LinhaDesempenho = {
  user_id: string; nome: string; ativo: boolean; abertas_por: number; responsavel: number; em_andamento: number; aguardando_aprovacao: number; atrasadas: number; finalizadas: number;
  horas: number; km: number; mao_obra: number | null; pecas_materiais: number | null; deslocamento: number | null; valor_total: number | null; recebido: number | null; pendente: number | null; ticket_medio: number | null; tempo_medio_h: number;
};
export type OpcoesDesempenho = { financeiro: boolean; horas: boolean; km: boolean };
export type ColunaDesempenho = { id: keyof LinhaDesempenho; rotulo: string; tipo: 'int' | 'h' | 'km' | 'brl' };

const brl = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dec = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',');
export const fmtDesempenho = (c: ColunaDesempenho, v: unknown) => { const n = Number(v ?? 0); return c.tipo === 'brl' ? brl(n) : c.tipo === 'h' ? `${dec(n)} h` : c.tipo === 'km' ? `${dec(n)} km` : String(Math.round(n)); };

// Só entram os indicadores que fazem sentido para a empresa (sem KM/horas na assistência interna; sem valores para quem não vê o financeiro).
export function colunasDesempenho(o: OpcoesDesempenho): ColunaDesempenho[] {
  const c: ColunaDesempenho[] = [
    { id: 'abertas_por', rotulo: 'O.S. abertas por ele', tipo: 'int' }, { id: 'responsavel', rotulo: 'Sob responsabilidade', tipo: 'int' }, { id: 'em_andamento', rotulo: 'Em andamento', tipo: 'int' },
    { id: 'aguardando_aprovacao', rotulo: 'Aguardando aprovação', tipo: 'int' }, { id: 'atrasadas', rotulo: 'Atrasadas', tipo: 'int' }, { id: 'finalizadas', rotulo: 'Finalizadas', tipo: 'int' },
  ];
  if (o.horas) c.push({ id: 'horas', rotulo: 'Horas trabalhadas', tipo: 'h' }, { id: 'tempo_medio_h', rotulo: 'Tempo médio por O.S.', tipo: 'h' });
  if (o.km) c.push({ id: 'km', rotulo: 'KM percorridos', tipo: 'km' });
  if (o.financeiro) c.push({ id: 'mao_obra', rotulo: 'Mão de obra', tipo: 'brl' }, { id: 'pecas_materiais', rotulo: 'Peças e materiais', tipo: 'brl' },
    ...(o.km ? [{ id: 'deslocamento', rotulo: 'Deslocamento', tipo: 'brl' } as ColunaDesempenho] : []),
    { id: 'valor_total', rotulo: 'Valor total', tipo: 'brl' }, { id: 'recebido', rotulo: 'Recebido', tipo: 'brl' }, { id: 'pendente', rotulo: 'Pendente de recebimento', tipo: 'brl' }, { id: 'ticket_medio', rotulo: 'Ticket médio', tipo: 'brl' });
  return c;
}

// Linha de total da equipe: soma de cada técnico (o valor da O.S. fica só com o responsável, então não há contagem dupla). Ticket e tempo médio são ponderados.
export function totalDesempenho(l: LinhaDesempenho[]): LinhaDesempenho {
  const s = (k: keyof LinhaDesempenho) => l.reduce((a, x) => a + Number(x[k] ?? 0), 0); const fin = s('finalizadas');
  return { user_id: 'total', nome: 'Total da equipe', ativo: true, abertas_por: s('abertas_por'), responsavel: s('responsavel'), em_andamento: s('em_andamento'), aguardando_aprovacao: s('aguardando_aprovacao'),
    atrasadas: s('atrasadas'), finalizadas: fin, horas: s('horas'), km: s('km'), mao_obra: s('mao_obra'), pecas_materiais: s('pecas_materiais'), deslocamento: s('deslocamento'), valor_total: s('valor_total'),
    recebido: s('recebido'), pendente: s('pendente'), ticket_medio: fin ? s('valor_total') / fin : 0, tempo_medio_h: fin ? s('horas') / fin : 0 };
}

export function csvDesempenho(l: LinhaDesempenho[], o: OpcoesDesempenho): string {
  const cols = colunasDesempenho(o);
  return paraCsv(['Técnico', 'Situação', ...cols.map((c) => c.rotulo)], [...l, ...(l.length > 1 ? [totalDesempenho(l)] : [])].map((x) => [x.nome, x.user_id === 'total' ? '' : x.ativo ? 'Ativo' : 'Desativado', ...cols.map((c) => fmtDesempenho(c, x[c.id]))]));
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export function htmlDesempenho(l: LinhaDesempenho[], o: OpcoesDesempenho, titulo: string, periodo: string): string {
  const cols = colunasDesempenho(o); const linhas = [...l, ...(l.length > 1 ? [totalDesempenho(l)] : [])];
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(titulo)}</title><style>body{font-family:Arial,sans-serif;color:#18251D;margin:24px}h1{font-size:20px;margin:0 0 4px}p{margin:0 0 16px;color:#65736B;font-size:13px}table{border-collapse:collapse;width:100%;font-size:12px}th,td{border:1px solid #D5DBD7;padding:6px 8px;text-align:right}th:first-child,td:first-child{text-align:left}th{background:#F0F6F2}tr:last-child td{font-weight:700}@page{size:landscape;margin:12mm}</style></head><body><h1>${esc(titulo)}</h1><p>${esc(periodo)}</p><table><thead><tr><th>Técnico</th>${cols.map((c) => `<th>${esc(c.rotulo)}</th>`).join('')}</tr></thead><tbody>${linhas.map((x) => `<tr><td>${esc(x.nome)}${x.user_id !== 'total' && !x.ativo ? ' (desativado)' : ''}</td>${cols.map((c) => `<td>${esc(fmtDesempenho(c, x[c.id]))}</td>`).join('')}</tr>`).join('')}</tbody></table></body></html>`;
}

// Indicador → grupo da lista de O.S. (toque no número abre as O.S. daquele técnico).
export const GRUPO_OS: Record<string, string> = { responsavel: 'abertas', em_andamento: 'andamento', aguardando_aprovacao: 'aprovacao', atrasadas: 'atrasadas', finalizadas: 'concluidas' };
