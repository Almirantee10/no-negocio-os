// CAPTCHA (Cloudflare Turnstile) do login, cadastro e recuperação de senha. A chave do site é pública; a chave secreta fica só no painel do Supabase.
export const TURNSTILE_SITE_KEY: string = process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY ?? '0x4AAAAAAHEkEJx-L0ZQenx9';

export const MSG_CAPTCHA_FALHOU = 'Não foi possível confirmar que você não é um robô. Tente novamente.';
export const MSG_CAPTCHA_AGUARDE = 'Aguarde a verificação de segurança terminar (acima do botão) e tente de novo.';

// Reconhece o erro de CAPTCHA devolvido pelo Supabase Auth. `semToken`: o cliente tentou sem concluir a verificação.
export function erroCaptcha(e: { message?: string; code?: string } | null | undefined, semToken = false): string | null {
  if (!e) return null;
  if (e.code === 'captcha_failed' || /captcha/i.test(String(e.message ?? ''))) return semToken ? MSG_CAPTCHA_AGUARDE : MSG_CAPTCHA_FALHOU;
  return null;
}
