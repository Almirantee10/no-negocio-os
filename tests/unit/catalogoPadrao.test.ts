import { describe, expect, it } from 'vitest';
import { CATALOGO, montarSemente } from '../../src/lib/catalogoPadrao';
describe('catálogo padrão', () => {
  it('tem as 11 categorias pedidas', () => { expect(CATALOGO.map((c) => c.nome)).toEqual(['Agrícola', 'Celulares', 'Tablets', 'Notebooks', 'Computadores', 'Televisores', 'Eletrodomésticos', 'Ferramentas elétricas', 'Equipamentos industriais', 'Eletrônicos em geral', 'Outros']); });
  it('nomes de tipos não se repetem entre categorias (checklist é ligado ao nome)', () => { const t = CATALOGO.flatMap((c) => c.tipos.map((x) => x.toLowerCase())); expect(new Set(t).size).toBe(t.length); });
  it('toda categoria tem checklist de entrada e testes, e os específicos apontam para tipos existentes', () => {
    for (const c of CATALOGO) { expect(c.base.entrada?.length).toBeGreaterThan(2); expect(c.base.qualidade?.length).toBeGreaterThan(1); for (const k of Object.keys(c.checklists ?? {})) expect(c.tipos).toContain(k); for (const [tp, l] of Object.entries(c.vinculos ?? {})) { expect(c.tipos).toContain(tp); for (const n of l) expect(c.acessorios.map((a) => a.nome)).toContain(n); } }
  });
  it('agrícola traz os 19 tipos e o receptor GPS tem checklist próprio', () => { const a = CATALOGO[0]; expect(a.tipos.length).toBe(19); expect(a.checklists!['Receptor GPS'].entrada).toContain('Estado do suporte de fixação'); expect(JSON.stringify(montarSemente()).length).toBeLessThan(120000); });
});
