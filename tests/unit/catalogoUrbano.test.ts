import { describe, expect, it } from 'vitest';
import { CATEGORIAS_URBANAS } from '../../src/lib/catalogoUrbano';
import { montarSementeV2 } from '../../src/lib/catalogoV2';

const low = (s: string) => s.trim().toLowerCase();
describe('catálogo urbano: vínculos reais', () => {
  it('tem as 10 categorias principais, com ícone, cor e descrição', () => {
    expect(CATEGORIAS_URBANAS.map((c) => c.nome)).toEqual(['Eletricista', 'Técnico de ar-condicionado', 'Serviços gerais', 'Encanador', 'Energia solar', 'Segurança eletrônica', 'Refrigeração comercial', 'Manutenção predial', 'Automação residencial', 'Pintura e acabamento']);
    for (const c of CATEGORIAS_URBANAS) { expect(c.icone).toMatch(/-outline$/); expect(c.cor).toMatch(/^#[0-9A-F]{6}$/i); expect(c.descricao.length).toBeGreaterThan(10); expect(c.checklist.length).toBeGreaterThanOrEqual(4); }
  });
  it('equipamentos/instalações têm nome único entre TODAS as categorias (urbanas e internas): nome único por empresa no banco', () => {
    const interna = (montarSementeV2() as any).categorias.flatMap((c: any) => c.tipos as string[]);
    const todos = [...CATEGORIAS_URBANAS.flatMap((c) => c.tipos), ...interna].map(low);
    expect(todos.length - new Set(todos).size).toBe(0);
  });
  it('marcas só apontam para equipamentos da própria categoria e não se repetem na categoria', () => {
    for (const c of CATEGORIAS_URBANAS) {
      expect(new Set(c.marcas.map((x) => low(x.nome))).size).toBe(c.marcas.length);
      for (const mc of c.marcas) for (const t of mc.tipos ?? []) expect(c.tipos, `${c.nome}/${mc.nome}/${t}`).toContain(t);
    }
  });
  it('serviços apontam para atendimentos e equipamentos da própria categoria', () => {
    for (const c of CATEGORIAS_URBANAS) {
      expect(new Set(c.servicos.map((x) => low(x.nome))).size).toBe(c.servicos.length);
      for (const sv of c.servicos) { expect(sv.atend.length).toBeGreaterThan(0); for (const a of sv.atend) expect(c.atendimentos, `${c.nome}/${sv.nome}/${a}`).toContain(a); for (const t of sv.tipos ?? []) expect(c.tipos, `${c.nome}/${sv.nome}/${t}`).toContain(t); }
    }
  });
  it('todo atendimento tem ao menos um serviço e todo equipamento é coberto por ao menos um serviço', () => {
    const falta: string[] = [];
    for (const c of CATEGORIAS_URBANAS) {
      for (const a of c.atendimentos) if (!c.servicos.some((sv) => sv.atend.includes(a))) falta.push(`${c.nome}/atendimento ${a}`);
      for (const t of c.tipos) if (!c.servicos.some((sv) => !sv.tipos || sv.tipos.includes(t))) falta.push(`${c.nome}/equipamento ${t}`);
    }
    expect(falta).toEqual([]);
  });
  it('serviços urbanos não colidem com nomes de serviços da assistência interna (evita vazar entre segmentos)', () => {
    const internos = new Set((montarSementeV2() as any).categorias.flatMap((c: any) => c.servicos.map((s: any) => low(s.nome))));
    const colidem = CATEGORIAS_URBANAS.flatMap((c) => c.servicos.map((s) => s.nome)).filter((n) => internos.has(low(n)));
    expect(colidem).toEqual([]);
  });
  it('não define preços, custos, estoque nem garantias', () => { expect(JSON.stringify(CATEGORIAS_URBANAS)).not.toMatch(/valor_padrao|custo|garantia_dias|estoque/); });
});
