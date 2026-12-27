import { describe, expect, it } from 'vitest';
import { posicaoNovoItem } from '../../src/lib/itensLista';
import { ehLinhaAuto, ROTULO_MAO_OBRA } from '../../src/lib/fluxo';

const auto = (i: { descricao: string }) => ehLinhaAuto(i.descricao);
describe('posicaoNovoItem', () => {
  it('sem linhas automáticas entra no fim', () => { expect(posicaoNovoItem([{ descricao: 'Cilindro' }], auto)).toBe(1); expect(posicaoNovoItem([], auto)).toBe(0); });
  it('entra antes da mão de obra automática, que fica no fim', () => {
    expect(posicaoNovoItem([{ descricao: 'Cilindro' }, { descricao: ROTULO_MAO_OBRA }], auto)).toBe(1);
  });
});
