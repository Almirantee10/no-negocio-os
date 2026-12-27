// Lógica pura da lista de itens (orçamento e O.S.): filtros por categoria, subtotais e controle de cartões abertos.
import type { Item } from './money';
export type Tipo = Item['tipo'];
export const NOME_TIPO: Record<Tipo, string> = { servico: 'Serviço', peca: 'Peça', material: 'Material', deslocamento: 'Deslocamento', despesa: 'Despesa' };
export const PLURAL_TIPO: Record<Tipo, string> = { servico: 'Serviços', peca: 'Peças', material: 'Materiais', deslocamento: 'Deslocamento', despesa: 'Despesas' };
export const ORDEM_TIPOS: Tipo[] = ['servico', 'peca', 'material', 'deslocamento', 'despesa'];
export const ICONE_TIPO: Record<Tipo, string> = { servico: 'construct-outline', peca: 'cog-outline', material: 'layers-outline', deslocamento: 'car-outline', despesa: 'receipt-outline' };
export type Filtro = 'todos' | Tipo;
const c = (n: number) => Math.round(n * 100);
export const subtotalItem = (i: Pick<Item, 'qtd' | 'valor_unit'>) => c(i.qtd * i.valor_unit) / 100;
export const somaItens = (itens: Item[]) => itens.reduce((a, i) => a + c(i.qtd * i.valor_unit), 0) / 100;
// Índices (no array completo) dos itens visíveis para o filtro, entre os "elegíveis" (ex.: sem linhas automáticas).
export const indicesDoFiltro = (itens: Item[], filtro: Filtro, elegivel: (i: Item) => boolean = () => true) => itens.map((it, k) => [it, k] as const).filter(([it]) => elegivel(it) && (filtro === 'todos' || it.tipo === filtro)).map(([, k]) => k);
export const contagens = (itens: Item[], tipos: Tipo[], elegivel: (i: Item) => boolean = () => true): Record<Filtro, number> => {
  const r: Record<string, number> = { todos: 0 }; for (const t of tipos) r[t] = 0;
  for (const it of itens) if (elegivel(it) && tipos.includes(it.tipo)) { r.todos++; r[it.tipo]++; }
  return r as Record<Filtro, number>;
};
export const totais = (itens: Item[], filtro: Filtro, desconto = 0, elegivel: (i: Item) => boolean = () => true) => {
  const idx = indicesDoFiltro(itens, filtro, elegivel); const cat = somaItens(idx.map((k) => itens[k])); const geral = somaItens(itens);
  const desc = Math.min(Math.max(desconto, 0), geral); return { categoria: cat, geral, desconto: desc, total: Math.round((geral - desc) * 100) / 100 };
};
// Cartões abertos guardados por índice: ao remover um item, os índices seguintes recuam.
export const abertosAposRemover = (abertos: number[], removido: number) => abertos.filter((k) => k !== removido).map((k) => (k > removido ? k - 1 : k));
export const primeiroIncompleto = (itens: Item[], elegivel: (i: Item) => boolean = () => true) => itens.findIndex((i) => elegivel(i) && !i.descricao.trim());

// Posição onde entra um item novo: antes das linhas automáticas (mão de obra e KM), que ficam sempre no fim da lista.
export const posicaoNovoItem = <T extends { descricao: string }>(itens: T[], ehAuto: (i: T) => boolean): number => { const fa = itens.findIndex(ehAuto); return fa < 0 ? itens.length : fa; };
