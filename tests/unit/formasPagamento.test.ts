import { describe, expect, it } from 'vitest';
import { alternarForma, formasAtivas } from '../../src/lib/formasPagamento';
const T: [string, string][] = [['pix', 'Pix'], ['dinheiro', 'Dinheiro'], ['boleto', 'Boleto']];
describe('formas de pagamento', () => {
  it('null mostra todas', () => expect(formasAtivas(T, null)).toEqual(T));
  it('filtra pelas escolhidas e mantém a atual', () => { expect(formasAtivas(T, ['pix']).map((x) => x[0])).toEqual(['pix']); expect(formasAtivas(T, ['pix'], 'boleto').map((x) => x[0])).toEqual(['pix', 'boleto']); });
  it('alternar desmarca a partir de "todas"', () => expect(alternarForma(['pix', 'dinheiro', 'boleto'], null, 'dinheiro')).toEqual(['pix', 'boleto']));
  it('não deixa ficar sem nenhuma', () => expect(alternarForma(['pix', 'dinheiro'], ['pix'], 'pix')).toEqual({ erro: 'Mantenha pelo menos uma forma de pagamento.' }));
  it('reativa mantendo a ordem', () => expect(alternarForma(['pix', 'dinheiro', 'boleto'], ['boleto'], 'pix')).toEqual(['pix', 'boleto']));
});
