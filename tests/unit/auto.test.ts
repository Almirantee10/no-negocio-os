import { describe, it, expect } from 'vitest';
import { lerNumero, mensagemErroAuto, montarPayload, normalizarPlaca, placaValida, validarCampos, type CampoAuto } from '../../src/lib/auto';
const campos: CampoAuto[] = [
  { id: 'nome', rotulo: 'Nome', tipo: 'texto', obrigatorio: true, max: 10 }, { id: 'doc', rotulo: 'Doc', tipo: 'cpfcnpj' },
  { id: 'placa', rotulo: 'Placa', tipo: 'placa' }, { id: 'valor', rotulo: 'Valor', tipo: 'numero', obrigatorio: true }, { id: 'km', rotulo: 'KM', tipo: 'inteiro' },
  { id: 'custo', rotulo: 'Custo', tipo: 'numero', extra: true },
];
describe('auto: validação', () => {
  it('placa antiga e Mercosul', () => { expect(placaValida('abc-1234')).toBe(true); expect(placaValida('ABC1D23')).toBe(true); expect(placaValida('AB12')).toBe(false); expect(normalizarPlaca('abc-1d23')).toBe('ABC1D23'); });
  it('números em formato brasileiro', () => { expect(lerNumero('1.234,50')).toBe(1234.5); expect(lerNumero('12,5')).toBe(12.5); expect(lerNumero('')).toBeNull(); expect(lerNumero('abc')).toBeNull(); });
  it('obrigatórios e formatos', () => {
    const e = validarCampos(campos, { nome: '', doc: '123', placa: 'xx', valor: '-1', km: '1,5' });
    expect(Object.keys(e).sort()).toEqual(['doc', 'km', 'nome', 'placa', 'valor']);
    expect(validarCampos(campos, { nome: 'Ana', doc: '529.982.247-25', placa: 'ABC1D23', valor: '10,00', km: '100' })).toEqual({});
  });
  it('limite de tamanho', () => { expect(validarCampos(campos, { nome: 'x'.repeat(11), valor: '1' }).nome).toMatch(/Máximo/); });
});
describe('auto: payload', () => {
  it('vazio vira null, número vira number, extra fica fora', () => {
    const p = montarPayload(campos, { nome: ' Ana ', doc: '', placa: 'abc-1d23', valor: '10,5', km: '', custo: '5' });
    expect(p).toEqual({ nome: 'Ana', doc: null, placa: 'ABC1D23', valor: 10.5, km: null });
  });
});
describe('auto: mensagens de erro', () => {
  it('traduz erros do banco', () => {
    expect(mensagemErroAuto({ code: '23505', message: 'duplicate key ... auto_veiculos_placa_uq' })).toMatch(/placa/);
    expect(mensagemErroAuto({ message: 'LOS80: x' })).toMatch(/assinatura/);
    expect(mensagemErroAuto({ code: '42501', message: 'new row violates row-level security' })).toMatch(/permissão/);
    expect(mensagemErroAuto(null)).toMatch(/Tente novamente/);
  });
});
