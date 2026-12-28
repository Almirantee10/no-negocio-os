import { describe, expect, it } from 'vitest';
import { catsVisiveis, segmentosVisiveis, usaCategorias } from '../../src/lib/categoriasSeg';
import { filtrarPorCategoria } from '../../src/lib/categoriasSeg';

const cats = [{ id: 'a', nome: 'Agrícola', segmento: 'interna', ativo: true }, { id: 'e', nome: 'Eletricista', segmento: 'urbano', ativo: true }, { id: 'x', nome: 'Encanador', segmento: 'urbano', ativo: false }];
describe('categorias por segmento', () => {
  it('urbano vê só as urbanas; interna e agro só as internas; multi-atividade vê as duas', () => {
    expect(catsVisiveis(cats, { tipos_negocio: ['urbano'] }).map((c) => c.id)).toEqual(['e', 'x']);
    expect(catsVisiveis(cats, { tipos_negocio: ['interna'] }).map((c) => c.id)).toEqual(['a']);
    expect(catsVisiveis(cats, { tipos_negocio: ['agro'] }).map((c) => c.id)).toEqual(['a']);
    expect(segmentosVisiveis({ tipos_negocio: ['urbano', 'interna'] })).toEqual(['urbano', 'interna']);
    expect(catsVisiveis(cats, { tipos_negocio: ['urbano', 'agro'] }).length).toBe(3);
  });
  it('usaCategorias', () => { expect(usaCategorias({ tipos_negocio: ['agro'] })).toBe(false); expect(usaCategorias({ tipos_negocio: ['urbano'] })).toBe(true); });
});
describe('itens por categoria', () => {
  const p = [{ id: '1', categorias_ids: [] }, { id: '2', categorias_ids: ['e'] }, { id: '3', categorias_ids: ['e', 'x'] }, { id: '4', categorias_ids: ['x'] }];
  it('compatíveis primeiro, sem categoria sempre visíveis, de outras categorias ocultos, vários vínculos = um registro', () => {
    expect(filtrarPorCategoria(p, 'e').map((i) => i.id)).toEqual(['2', '3', '1']);
    expect(filtrarPorCategoria(p, 'x').map((i) => i.id)).toEqual(['3', '4', '1']);
    expect(filtrarPorCategoria(p, null).map((i) => i.id)).toEqual(['1']);
  });
});
