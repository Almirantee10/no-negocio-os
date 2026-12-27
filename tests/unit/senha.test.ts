import { describe, expect, it } from 'vitest';
import { erroSenhaSupabase, validarSenha } from '../../src/lib/senha';

describe('senha', () => {
  it('aceita senha forte', () => expect(validarSenha('Abcdef12')).toBeNull());
  it('diz o que falta', () => {
    expect(validarSenha('abc')).toBe('A senha precisa ter pelo menos 8 caracteres, uma letra maiúscula e um número.');
    expect(validarSenha('abcdefgh1')).toBe('A senha precisa ter uma letra maiúscula.');
    expect(validarSenha('ABCDEFGH1')).toBe('A senha precisa ter uma letra minúscula.');
    expect(validarSenha('Abcdefgh')).toBe('A senha precisa ter um número.');
  });
  it('traduz erros do Supabase', () => {
    expect(erroSenhaSupabase({ code: 'weak_password', message: 'Password should contain at least one character of each' })).toMatch(/maiúscula/);
    expect(erroSenhaSupabase({ code: 'same_password', message: 'x' })).toMatch(/diferente/);
    expect(erroSenhaSupabase({ code: 'weak_password', message: 'x', reasons: ['pwned'] } as any)).toMatch(/vazamentos/);
    expect(erroSenhaSupabase({ message: 'algo estranho' })).toBe('Não foi possível salvar a senha. Tente novamente.');
  });
});
