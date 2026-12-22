import { describe, expect, it } from 'vitest';
import { SUGESTOES, categoriasSugeridas, montaPlano, unidadesPermitidas, vale } from '../../src/lib/sugestoes';
describe('sugestões por segmento', () => {
  it('quantidades pedidas', () => {
    expect(SUGESTOES.agro.tipos).toHaveLength(11); expect(SUGESTOES.agro.categorias).toHaveLength(14);
    expect(SUGESTOES.urbano.tipos).toHaveLength(11); expect(SUGESTOES.urbano.categorias).toHaveLength(14);
    expect(SUGESTOES.interna.tipos).toHaveLength(10); expect(SUGESTOES.interna.categorias).toHaveLength(11);
  });
  it('não mistura categorias de segmentos diferentes', () => { const p = montaPlano(['urbano']); expect(p.categorias.map((c) => c.nome)).not.toContain('Celulares'); expect(p.categorias.map((c) => c.nome)).toContain('Ar-condicionado'); });
  it('mesmo nome em dois segmentos vira um cadastro só, vinculado aos dois', () => {
    const p = montaPlano(['agro', 'urbano', 'interna']); const nomes = p.tipos.map((t) => t.nome.toLowerCase()); expect(new Set(nomes).size).toBe(nomes.length);
    expect(p.tipos.find((t) => t.nome === 'Diagnóstico')!.segmentos.sort()).toEqual(['agro', 'interna', 'urbano']);
    const ks = p.servicos.map((x) => x.nome.toLowerCase() + '|' + x.categoria.toLowerCase()); expect(new Set(ks).size).toBe(ks.length);
  });
  it('seleção de categorias limita categorias e serviços (urbano só ar-condicionado e refrigeração)', () => {
    const p = montaPlano(['urbano'], ['Ar-condicionado', 'Refrigeração']); expect(p.categorias.map((c) => c.nome)).toEqual(['Ar-condicionado', 'Refrigeração']);
    expect(p.servicos.every((x) => ['Ar-condicionado', 'Refrigeração'].includes(x.categoria))).toBe(true); expect(p.servicos.some((x) => x.nome === 'Instalação de ar-condicionado')).toBe(true); expect(p.tipos.length).toBe(11);
  });
  it('assistência interna nunca cobra por hora', () => { const p = montaPlano(['interna']); expect(p.servicos.every((x) => x.unidade === 'servico')).toBe(true); expect(unidadesPermitidas(['interna'])).toEqual(['servico']); expect(unidadesPermitidas(['agro'])).toEqual(['servico', 'hora']); expect(unidadesPermitidas([])).toEqual(['servico', 'hora']); });
  it('categorias sugeridas e vale()', () => { expect(categoriasSugeridas(['interna'])).toContain('Videogames'); expect(vale([], 'agro')).toBe(true); expect(vale(['urbano'], 'agro')).toBe(false); expect(vale(['agro', 'urbano'], 'agro')).toBe(true); });
  it('exemplos pedidos existem', () => { const t = (seg: any) => montaPlano([seg]).servicos.map((x) => x.nome); expect(t('agro')).toEqual(expect.arrayContaining(['Diagnóstico elétrico', 'Substituição de mangueira hidráulica', 'Calibração de pulverizador'])); expect(t('urbano')).toEqual(expect.arrayContaining(['Troca de disjuntor', 'Instalação de tomadas', 'Reparo de vazamento'])); expect(t('interna')).toEqual(expect.arrayContaining(['Troca de tela', 'Troca de bateria', 'Reparo de placa', 'Formatação de computador', 'Substituição de conector de carga', 'Troca de compressor'])); });
});
