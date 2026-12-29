import { describe, expect, it } from 'vitest';
import { erroSenhaSupabase, validarSenha, MSG_SENHA_COMUM } from '../../src/lib/senha';

describe('senha', () => {
  it('aceita letras e números, sem exigir maiúscula', () => { expect(validarSenha('abcdefg1')).toBeNull(); expect(validarSenha('Abcdef12')).toBeNull(); });
  it('diz o que falta', () => {
    expect(validarSenha('abc')).toBe('A senha precisa ter pelo menos 8 caracteres e números.');
    expect(validarSenha('abcdefgh')).toBe('A senha precisa ter números.');
    expect(validarSenha('12345678')).toBe('A senha precisa ter letras.');
  });
  it('traduz erros do Supabase', () => {
    expect(erroSenhaSupabase({ code: 'current_password_mismatch', message: 'x' })).toBe('A senha atual está incorreta.');
    expect(erroSenhaSupabase({ code: 'current_password_required', message: 'x' })).toMatch(/senha atual/);
    expect(erroSenhaSupabase({ code: 'weak_password', message: 'Password should contain at least one character of each' })).toMatch(/letras e números/);
    expect(erroSenhaSupabase({ code: 'same_password', message: 'x' })).toMatch(/diferente/);
    expect(erroSenhaSupabase({ code: 'weak_password', message: 'x', reasons: ['pwned'] } as any)).toMatch(/vazamentos/);
    expect(erroSenhaSupabase({ message: 'algo estranho' })).toBe('Não foi possível salvar a senha. Tente novamente.');
  });
  it('recusa senhas muito comuns, mas aceita senhas normais', () => {
    expect(validarSenha('senha123')).toBe(MSG_SENHA_COMUM); expect(validarSenha('Password123')).toBe(MSG_SENHA_COMUM); expect(validarSenha('abc12345')).toBe(MSG_SENHA_COMUM);
    expect(validarSenha('aaaaaaa1')).toBe(MSG_SENHA_COMUM);
    expect(validarSenha('Cafe7Lua93')).toBeNull(); expect(validarSenha('Abcdef12')).toBeNull();
  });
});
