import { describe, expect, it } from 'vitest';
import { MSG_CAPTCHA_AGUARDE, MSG_CAPTCHA_FALHOU, erroCaptcha } from '../../src/lib/captcha';

describe('erroCaptcha', () => {
  it('reconhece o erro de captcha do Supabase', () => {
    expect(erroCaptcha({ code: 'captcha_failed', message: 'captcha protection: request disallowed' })).toBe(MSG_CAPTCHA_FALHOU);
    expect(erroCaptcha({ message: 'captcha verification process failed' })).toBe(MSG_CAPTCHA_FALHOU);
  });
  it('pede para aguardar quando o cliente tentou sem concluir a verificação', () => {
    expect(erroCaptcha({ code: 'captcha_failed' }, true)).toBe(MSG_CAPTCHA_AGUARDE);
  });
  it('ignora outros erros', () => {
    expect(erroCaptcha({ message: 'Invalid login credentials' })).toBeNull();
    expect(erroCaptcha(null)).toBeNull();
  });
});
