import { describe, expect, it } from 'vitest';
import { abertosAposRemover, contagens, indicesDoFiltro, primeiroIncompleto, totais } from '../../src/lib/itensLista';
const mk = (tipo: any, descricao: string, qtd: number, valor_unit: number) => ({ tipo, descricao, qtd, valor_unit, custo_unit: 0 });
const cen = [mk('servico', 'Reparo do pistão', 1, 14000), mk('peca', 'A', 1, 350), mk('peca', 'B', 1, 350), mk('material', 'Óleo', 5, 80)];
const TIPOS: any = ['servico', 'peca', 'material', 'deslocamento', 'despesa'];
describe('lista de itens', () => {
  it('CA-01/02/11: contadores e filtro', () => {
    expect(contagens(cen as any, TIPOS)).toEqual({ todos: 4, servico: 1, peca: 2, material: 1, deslocamento: 0, despesa: 0 });
    expect(indicesDoFiltro(cen as any, 'peca')).toEqual([1, 2]);
  });
  it('CA-12/13/14: totais independem do filtro', () => {
    expect(totais(cen as any, 'todos').total).toBe(14000 + 700 + 400);
    expect(totais(cen as any, 'peca')).toMatchObject({ categoria: 700, geral: 15100, total: 15100 });
    expect(totais(cen as any, 'peca', 100).total).toBe(15000);
    expect(totais(cen as any, 'servico', 100).total).toBe(15000);
  });
  it('CA-23: excluir atualiza tudo', () => { const sem = cen.filter((_, k) => k !== 1); expect(contagens(sem as any, TIPOS).peca).toBe(1); expect(totais(sem as any, 'peca')).toMatchObject({ categoria: 350, geral: 14750 }); });
  it('elegível exclui linhas automáticas dos contadores mas não do total geral', () => {
    const auto = [...cen, mk('servico', 'Mão de obra (horas trabalhadas)', 1, 17.08)]; const nao = (i: any) => !i.descricao.startsWith('Mão de obra');
    expect(contagens(auto as any, TIPOS, nao).servico).toBe(1); expect(totais(auto as any, 'servico', 0, nao)).toMatchObject({ categoria: 14000, geral: 15117.08 });
  });
  it('abertos recuam ao remover e incompleto é detectado', () => { expect(abertosAposRemover([0, 3, 5], 3)).toEqual([0, 4]); expect(primeiroIncompleto([mk('peca', '', 1, 1)] as any)).toBe(0); });
});
