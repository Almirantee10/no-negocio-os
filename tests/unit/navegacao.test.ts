import { describe, expect, it } from 'vitest';
import { ITENS_NAV, itemAtivo, menuVisivel } from '../../src/lib/navegacao';
const TODAS = ['financeiro.ver', 'equipe.gerenciar', 'relatorios.ver', 'config.editar', 'os.ver_todas', 'os.editar'];
const nomes = (c: Parameters<typeof menuVisivel>[0]) => menuVisivel(c).flatMap((g) => g.itens.map((i) => i.id));
describe('navegação central', () => {
  it('proprietário (tudo) vê Financeiro, Equipe, Relatórios e Meu negócio', () => {
    const n = nomes({ pode: (k) => TODAS.includes(k), tipos: ['urbano'] });
    for (const id of ['financeiro', 'equipe', 'relatorios', 'negocio', 'tipos', 'seguranca', 'sair']) expect(n).toContain(id);
  });
  it('técnico (os.editar) vê Tipos de atendimento só para consulta, sem Meu negócio', () => {
    const n = nomes({ pode: (k) => k === 'os.editar', tipos: ['urbano'] }); expect(n).toContain('tipos'); expect(n).not.toContain('negocio');
  });
  it('técnico sem permissões não vê gestão nem configurações da empresa, mas vê o básico', () => {
    const n = nomes({ pode: () => false, tipos: ['urbano'] });
    expect(n).not.toContain('financeiro'); expect(n).not.toContain('negocio'); expect(n).not.toContain('equipe');
    for (const id of ['dashboard', 'os', 'agenda', 'clientes', 'seguranca', 'sair']) expect(n).toContain(id);
  });
  it('segmentos: checklist só na assistência interna; horas/km só fora dela', () => {
    const urb = nomes({ pode: () => true, tipos: ['urbano'] }); const int = nomes({ pode: () => true, tipos: ['interna'] }); const ambos = nomes({ pode: () => true, tipos: ['interna', 'agro'] });
    expect(urb).not.toContain('checklists'); expect(urb).toContain('atendimento');
    expect(int).toContain('checklists'); expect(int).not.toContain('atendimento');
    expect(ambos).toContain('checklists'); expect(ambos).toContain('atendimento');
  });
  it('não há ids nem rotas repetidos', () => { const ids = ITENS_NAV.map((i) => i.id); expect(new Set(ids).size).toBe(ids.length); const r = ITENS_NAV.filter((i) => i.rota).map((i) => i.rota); expect(new Set(r).size).toBe(r.length); });
  it('item ativo considera a aba', () => {
    const g = (id: string) => ITENS_NAV.find((i) => i.id === id)!;
    expect(itemAtivo(g('negocio'), '/negocio', {})).toBe(true); expect(itemAtivo(g('negocio'), '/negocio', { aba: 'visual' })).toBe(false);
    expect(itemAtivo(g('visual'), '/negocio', { aba: 'visual' })).toBe(true); expect(itemAtivo(g('pagamento'), '/negocio', { aba: 'visual' })).toBe(false);
    expect(itemAtivo(g('dashboard'), '/', {})).toBe(true); expect(itemAtivo(g('os'), '/os/123', {})).toBe(true); expect(itemAtivo(g('atendimento'), '/negocio/atendimento', {})).toBe(true); expect(itemAtivo(g('negocio'), '/negocio/atendimento', {})).toBe(false);
  });
  it('plano restringe quando o item declara planos', () => {
    const it = [{ id: 'x', nome: 'X', icone: 'a', rota: '/x', categoria: 'Gestão' as const, planos: ['empresa'] }];
    expect(menuVisivel({ pode: () => true, tipos: ['urbano'], plano: 'gratuito' }, it)).toEqual([]);
    expect(menuVisivel({ pode: () => true, tipos: ['urbano'], plano: 'empresa' }, it)).toHaveLength(1);
  });
});

describe('cadastros do agro', () => {
  it('empresa só agro vê Equipamentos e Marcas e modelos nos cadastros; urbano não vê Marcas e modelos', () => {
    const ag = nomes({ pode: (k) => TODAS.includes(k), tipos: ['agro'] }); expect(ag).toContain('tipos-equip'); expect(ag).toContain('marcas-modelos');
    expect(nomes({ pode: (k) => TODAS.includes(k), tipos: ['urbano'] })).not.toContain('marcas-modelos');
  });
});
