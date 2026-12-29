import { describe, expect, it } from 'vitest';
import { colunasDesempenho, csvDesempenho, totalDesempenho, type LinhaDesempenho } from '../../src/lib/desempenho';

const L = (o: Partial<LinhaDesempenho>): LinhaDesempenho => ({ user_id: 'a', nome: 'Ana', ativo: true, abertas_por: 0, responsavel: 0, em_andamento: 0, aguardando_aprovacao: 0, atrasadas: 0, finalizadas: 0, horas: 0, km: 0, mao_obra: 0, pecas_materiais: 0, deslocamento: 0, valor_total: 0, recebido: 0, pendente: 0, ticket_medio: 0, tempo_medio_h: 0, ...o });
describe('desempenho por técnico', () => {
  it('assistência interna: sem horas nem KM', () => { const ids = colunasDesempenho({ financeiro: true, horas: false, km: false }).map((c) => c.id); expect(ids).not.toContain('km'); expect(ids).not.toContain('horas'); expect(ids).toContain('valor_total'); });
  it('sem permissão financeira: sem valores', () => { const ids = colunasDesempenho({ financeiro: false, horas: true, km: true }).map((c) => c.id); expect(ids).not.toContain('valor_total'); expect(ids).toContain('km'); });
  it('total soma cada técnico sem duplicar e pondera o ticket', () => {
    const t = totalDesempenho([L({ finalizadas: 1, valor_total: 100, horas: 2 }), L({ user_id: 'b', nome: 'Beto', finalizadas: 3, valor_total: 500, horas: 6 })]);
    expect(t.valor_total).toBe(600); expect(t.finalizadas).toBe(4); expect(t.ticket_medio).toBe(150); expect(t.tempo_medio_h).toBe(2);
  });
  it('CSV traz técnico desativado e linha de total', () => {
    const c = csvDesempenho([L({ nome: 'Ana' }), L({ user_id: 'b', nome: 'Beto', ativo: false })], { financeiro: false, horas: true, km: true });
    expect(c).toContain('Desativado'); expect(c).toContain('Total da equipe');
  });
});
