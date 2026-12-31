import { describe, expect, it } from 'vitest';
import { avisoTeste, ehBloqueio, mostrarTelaExpirada, somenteLeitura, textoExpirado, type EstadoAssin } from '../../src/lib/assinatura';
const e = (o: Partial<EstadoAssin>): EstadoAssin => ({ status: 'em_teste', acesso: 'total', ...o });
describe('assinatura (apresentação)', () => {
  it('aviso do teste mostra os dias e só vale em teste vigente', () => {
    expect(avisoTeste(e({ dias_restantes: 5 }))).toBe('Você está no período de teste grátis. Restam 5 dias para aproveitar todas as funcionalidades.');
    expect(avisoTeste(e({ dias_restantes: 1 }))).toBe('Seu teste grátis termina hoje ou amanhã. Escolha seu plano para continuar.');
    expect(avisoTeste(e({ status: 'ativa' }))).toBeNull(); expect(avisoTeste(e({ status: 'teste_expirado', acesso: 'leitura' }))).toBeNull(); expect(avisoTeste(null)).toBeNull(); expect(avisoTeste(e({ status: 'aguardando_pagamento', teste_ativo: true, dias_restantes: 3 }))).toContain('Restam 3 dias');
  });
  it('somente leitura e tela de acesso expirado', () => {
    expect(somenteLeitura(e({ acesso: 'leitura' }))).toBe(true); expect(somenteLeitura(e({}))).toBe(false);
    expect(mostrarTelaExpirada(e({ status: 'teste_expirado', acesso: 'leitura' }))).toBe(true);
    expect(mostrarTelaExpirada(e({ status: 'suspensa', acesso: 'leitura' }))).toBe(false); expect(mostrarTelaExpirada(e({ status: 'ativa' }))).toBe(false);
  });
  it('textos e detecção do erro de bloqueio', () => {
    expect(textoExpirado(e({ status: 'teste_expirado', acesso: 'leitura' })).titulo).toBe('Seu período de teste grátis terminou.');
    expect(ehBloqueio('LOS80: Sua assinatura não está ativa.')).toBe(true); expect(ehBloqueio('outro erro')).toBe(false);
  });
});
