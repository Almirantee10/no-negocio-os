import { describe, it, expect } from 'vitest';
import { produtoDaEmpresa, redirecionarProduto } from '../../src/lib/produtos';
describe('produtos', () => {
  it('empresa sem produto é O.S.', () => { expect(produtoDaEmpresa(null)).toBe('os'); expect(produtoDaEmpresa({ produto: 'x' })).toBe('os'); expect(produtoDaEmpresa({ produto: 'automotivo' })).toBe('automotivo'); });
  it('O.S. não entra em /auto e Automotivo não entra em rotas do O.S.', () => {
    expect(redirecionarProduto('os', 'auto')).toBe('/(tabs)');
    expect(redirecionarProduto('os', '(tabs)')).toBeNull();
    expect(redirecionarProduto('os', 'os')).toBeNull(); expect(redirecionarProduto('os', 'clientes')).toBeNull();
    expect(redirecionarProduto('automotivo', '(tabs)')).toBe('/auto');
    expect(redirecionarProduto('automotivo', 'os')).toBe('/auto');
    expect(redirecionarProduto('automotivo', 'auto')).toBeNull();
  });
  it('rotas comuns ficam livres para qualquer produto', () => { expect(redirecionarProduto('automotivo', 'assinatura')).toBeNull(); expect(redirecionarProduto('os', 'perfil')).toBeNull(); });
});
import { filtrarLinhas } from '../../src/lib/admin';
describe('admin: filtro por produto', () => {
  const l = (produto?: string) => ({ id: produto ?? 'x', nome: 'A', status: 'ativa', produto }) as any;
  it('filtra por produto; linha sem produto conta como O.S.', () => {
    const rows = [l('os'), l(undefined), l('automotivo')];
    expect(filtrarLinhas(rows, { produto: 'os' }).length).toBe(2);
    expect(filtrarLinhas(rows, { produto: 'automotivo' }).length).toBe(1);
    expect(filtrarLinhas(rows, {}).length).toBe(3);
  });
});
