import { describe, expect, it } from 'vitest';
import { mover, validaServico, paraNumero } from '../../src/lib/servicosCatalogo';
const base = { nome: 'Troca de tela', categoria_id: 'c1', descricao: '', tipos_ids: [], unidade: 'servico' as const, valor: '150,50', custo: '', garantia: '90' };
describe('serviço do catálogo', () => {
  it('válido', () => { expect(validaServico(base, ['interna'], [])).toBeNull(); expect(paraNumero('150,50')).toBe(150.5); });
  it('nome, categoria, valor, garantia', () => {
    expect(validaServico({ ...base, nome: 'a' }, ['urbano'], [])).toMatch(/nome/); expect(validaServico({ ...base, categoria_id: '' }, ['urbano'], [])).toMatch(/categoria/);
    expect(validaServico({ ...base, valor: '-1' }, ['urbano'], [])).toMatch(/Valor/); expect(validaServico({ ...base, garantia: '9999' }, ['urbano'], [])).toMatch(/Garantia/);
  });
  it('duplicado só na mesma categoria; editar o próprio é ok', () => {
    expect(validaServico(base, ['urbano'], [{ id: 'x', nome: 'troca de TELA', categoria_id: 'c1' }])).toMatch(/Já existe/);
    expect(validaServico(base, ['urbano'], [{ id: 'x', nome: 'Troca de tela', categoria_id: 'c2' }])).toBeNull();
    expect(validaServico(base, ['urbano'], [{ id: 'x', nome: 'Troca de tela', categoria_id: 'c1' }], 'x')).toBeNull();
  });
  it('assistência pura não aceita hora', () => { expect(validaServico({ ...base, unidade: 'hora' }, ['interna'], [])).toMatch(/apenas por serviço/); expect(validaServico({ ...base, unidade: 'hora' }, ['interna', 'urbano'], [])).toBeNull(); });
  it('mover troca posições', () => { const l = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]; expect(mover(l, 'b', -1)).toEqual([{ id: 'b', ordem: 0 }, { id: 'a', ordem: 1 }]); expect(mover(l, 'a', -1)).toEqual([]); expect(mover(l, 'c', 1)).toEqual([]); });
});
