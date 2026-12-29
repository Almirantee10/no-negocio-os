import { describe, expect, it } from 'vitest';
import { erroSenhaSupabase, validarSenha, MSG_SENHA_COMUM, senhaVazada, validarSenhaCompleta, MSG_SENHA_VAZADA } from '../../src/lib/senha';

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
  it('consulta vazamentos enviando só 5 caracteres do hash e não bloqueia se a consulta falhar', async () => {
    // SHA-1 de "Cafe7Lua93" não é conhecido; simulamos a resposta com o sufixo certo para validar o casamento.
    const h = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-1', new TextEncoder().encode('Cafe7Lua93')))).map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase();
    let url = '';
    const vaza = (async (u: string) => { url = u; return { ok: true, text: async () => `AAAAA:1\n${h.slice(5)}:42\n` }; }) as any;
    expect(await senhaVazada('Cafe7Lua93', vaza)).toBe(true); expect(url).toBe(`https://api.pwnedpasswords.com/range/${h.slice(0, 5)}`); expect(url).not.toContain('Cafe7');
    expect(await validarSenhaCompleta('Cafe7Lua93', vaza)).toBe(MSG_SENHA_VAZADA);
    const limpo = (async () => ({ ok: true, text: async () => 'AAAAA:1\n' })) as any; expect(await senhaVazada('Cafe7Lua93', limpo)).toBe(false);
    const cai = (async () => { throw new Error('rede'); }) as any; expect(await senhaVazada('Cafe7Lua93', cai)).toBe(false); expect(await validarSenhaCompleta('Cafe7Lua93', cai)).toBeNull();
    expect(await validarSenhaCompleta('abc', cai)).toBe('A senha precisa ter pelo menos 8 caracteres e números.');
  });
});
