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
