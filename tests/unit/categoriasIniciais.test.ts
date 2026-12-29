import { describe, it, expect } from 'vitest';
import { exigeCategoriaPrincipal, sugerirCategoriasIniciais, validaCategoriasPrincipais, filtrarCategoriasPrincipais } from '../../src/lib/categoriasIniciais';
describe('categorias principais iniciais', () => {
  it('agro sugere Agrícola; interna e urbano não sugerem nada', () => {
    expect(sugerirCategoriasIniciais(['agro'])).toEqual(['Agrícola']);
    expect(sugerirCategoriasIniciais(['interna'])).toEqual([]);
    expect(sugerirCategoriasIniciais(['urbano'])).toEqual([]);
  });
  it('só exige escolha para agro ou interna', () => {
    expect(exigeCategoriaPrincipal(['urbano'])).toBe(false);
    expect(exigeCategoriaPrincipal(['urbano', 'interna'])).toBe(true);
    expect(validaCategoriasPrincipais(['urbano'], [])).toBeNull();
    expect(validaCategoriasPrincipais(['interna'], [])).toBe('Escolha pelo menos uma categoria principal.');
    expect(validaCategoriasPrincipais(['interna'], ['Celulares'])).toBeNull();
  });
  it('filtra só as três principais, na ordem fixa', () => {
    expect(filtrarCategoriasPrincipais(['Eletrodomésticos', 'X', 'Agrícola'])).toEqual(['Agrícola', 'Eletrodomésticos']);
  });
});
