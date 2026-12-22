import { describe, expect, it } from 'vitest';
import { SOLUCOES, rotaCadastro, segmentoInicial } from '../../src/lib/solucoes';
describe('soluções da página inicial', () => {
  it('3 disponíveis e transportadoras em breve', () => { expect(SOLUCOES.filter((s) => s.disponivel).map((s) => s.tipo)).toEqual(['agro', 'urbano', 'interna']); const t = SOLUCOES.find((s) => s.id === 'transporte')!; expect(t.disponivel).toBe(false); expect(t.tipo).toBeNull(); });
  it('rota de cadastro leva o segmento', () => { expect(rotaCadastro(SOLUCOES[0])).toBe('/cadastro?segmento=agro'); expect(rotaCadastro(SOLUCOES[2])).toBe('/cadastro?segmento=interna'); });
  it('segmento inicial só aceita valores válidos', () => { expect(segmentoInicial('agro')).toBe('agro'); expect(segmentoInicial('transporte')).toBeNull(); expect(segmentoInicial(undefined)).toBeNull(); expect(segmentoInicial("'; drop")).toBeNull(); });
});
