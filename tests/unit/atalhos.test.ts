import { describe, expect, it } from 'vitest';
import { resolverAtalho } from '../../src/lib/atalhos';
const t = (key: string, o: any = {}) => ({ key, digitando: false, ...o });
describe('atalhos de teclado', () => {
  it('/, Ctrl+K e N abrem pesquisa e criação', () => {
    expect(resolverAtalho(t('/'), false).acao).toEqual({ tipo: 'buscar' }); expect(resolverAtalho(t('k', { ctrl: true }), false).acao).toEqual({ tipo: 'buscar' }); expect(resolverAtalho(t('N'), false).acao).toEqual({ tipo: 'criar' });
  });
  it('digitando em campo ignora teclas simples, mas Ctrl+K e Esc funcionam', () => {
    expect(resolverAtalho(t('n', { digitando: true }), false).acao).toBeNull(); expect(resolverAtalho(t('/', { digitando: true }), false).acao).toBeNull();
    expect(resolverAtalho(t('k', { meta: true, digitando: true }), false).acao).toEqual({ tipo: 'buscar' }); expect(resolverAtalho(t('Escape', { digitando: true }), false).acao).toEqual({ tipo: 'fechar' });
  });
  it('sequência G + letra navega e reinicia', () => {
    const a = resolverAtalho(t('g'), false); expect(a).toEqual({ acao: null, aguardandoG: true });
    expect(resolverAtalho(t('o'), true)).toEqual({ acao: { tipo: 'ir', destino: '/os' }, aguardandoG: false });
    expect(resolverAtalho(t('z'), true)).toEqual({ acao: null, aguardandoG: false });
    expect(resolverAtalho(t('n'), true).acao).toBeNull();
  });
  it('Ctrl+B recolhe; ? mostra ajuda; Alt cancela', () => {
    expect(resolverAtalho(t('b', { ctrl: true }), false).acao).toEqual({ tipo: 'recolher' }); expect(resolverAtalho(t('?', { shift: true }), false).acao).toEqual({ tipo: 'ajuda' }); expect(resolverAtalho(t('n', { alt: true }), false).acao).toBeNull();
  });
});
