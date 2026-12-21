import { describe, it, expect } from 'vitest';
import { parseCsv, validarLinhasProduto, margem } from '../../src/lib/catalogo';

describe('parseCsv', () => {
  it('detecta ; e remove aspas', () => {
    const r = parseCsv('codigo;descricao;venda\nA1;"Capacitor 35uF; 440V";45,50\n');
    expect(r).toEqual([{ codigo: 'A1', descricao: 'Capacitor 35uF; 440V', venda: '45,50' }]);
  });
  it('aceita vírgula e CRLF', () => {
    expect(parseCsv('codigo,descricao\r\nB2,Gás R410A\r\n')).toEqual([{ codigo: 'B2', descricao: 'Gás R410A' }]);
  });
  it('ignora linhas vazias', () => { expect(parseCsv('a;b\n\n1;2\n\n')).toEqual([{ a: '1', b: '2' }]); });
});

describe('validarLinhasProduto', () => {
  it('linha inválida não impede as válidas e informa a linha', () => {
    const r = validarLinhasProduto([
      { codigo: 'A1', descricao: 'Capacitor', venda: '45,50', custo: '20' },
      { codigo: 'A2', descricao: '', venda: '10' },
      { codigo: 'A3', descricao: 'Gás', venda: 'abc' },
    ]);
    expect(r.validos).toHaveLength(1);
    expect(r.validos[0]).toMatchObject({ codigo: 'A1', venda: 45.5, custo: 20 });
    expect(r.erros).toEqual([{ linha: 3, motivo: 'Descrição obrigatória' }, { linha: 4, motivo: 'Preço de venda inválido' }]);
  });
  it('código repetido no arquivo é reportado', () => {
    const r = validarLinhasProduto([{ codigo: 'X', descricao: 'a', venda: '1' }, { codigo: 'X', descricao: 'b', venda: '2' }]);
    expect(r.validos).toHaveLength(1);
    expect(r.erros[0]).toEqual({ linha: 3, motivo: 'Código repetido no arquivo' });
  });
  it('tipo padrão é produto e aceita serviço', () => {
    const r = validarLinhasProduto([{ descricao: 'Mão de obra', tipo: 'serviço', venda: '100' }]);
    expect(r.validos[0].tipo).toBe('servico');
  });
});

describe('margem', () => {
  it('calcula margem percentual sobre a venda', () => { expect(margem(60, 100)).toBe(40); });
  it('sem venda ou custo > venda não gera NaN', () => { expect(margem(10, 0)).toBe(0); expect(margem(150, 100)).toBe(-50); });
});
