// Regras de senha em português (espelham as exigências do Supabase Auth: 8+ caracteres, com letras e números).
export const DICA_SENHA = 'Use no mínimo 8 caracteres, com letras e números.';

export const MSG_SENHAS_DIFERENTES = 'As senhas devem ser iguais.';

export const MSG_SENHA_COMUM = 'Essa senha é muito comum e fácil de adivinhar. Escolha outra.';
// Senhas mais usadas no Brasil e no mundo (o bloqueio automático de senhas vazadas do Supabase é recurso de plano pago).
const COMUNS = new Set(['senha123', 'senha1234', 'senha12345', 'abc12345', 'abcd1234', 'qwerty123', 'qwerty12', 'qwer1234', 'asdf1234', 'asdfghj1', 'password1', 'password12', 'password123', 'passw0rd', 'p4ssw0rd', 'brasil123', 'brasil12', 'mudar123', 'mudar@123', 'admin123', 'admin1234', 'teste123', 'teste1234', 'welcome1', 'iloveyou1', 'flamengo1', 'corinthians1', 'palmeiras1', 'eduardo123', 'nonegocio1', 'nonegocio123', 'aaaaaaa1', 'a1234567', 'a12345678', '1q2w3e4r', '1qaz2wsx', 'q1w2e3r4', 'a1b2c3d4', 'abc123456', 'minhasenha1', 'minhasenha123']);
export function senhaComum(s: string): boolean {
  const k = s.toLowerCase(); if (COMUNS.has(k)) return true;
  if (/^(.)\1+\d?$/.test(k)) return true;                                   // repetições (aaaaaaaa1)
  return /^(?:[a-z]{1,4}|\d{1,4})\d{4,8}$/.test(k) && /(?:01234|12345|23456|34567|45678|56789|98765|87654)/.test(k);   // sequências (abc12345, user123456)
}

export function validarSenha(s: string): string | null {
  const falta: string[] = [];
  if (s.length < 8) falta.push('pelo menos 8 caracteres');
  if (!/[A-Za-z]/.test(s)) falta.push('letras');
  if (!/\d/.test(s)) falta.push('números');
  if (!falta.length) return senhaComum(s) ? MSG_SENHA_COMUM : null;
  const lista = falta.length === 1 ? falta[0] : `${falta.slice(0, -1).join(', ')} e ${falta[falta.length - 1]}`;
  return `A senha precisa ter ${lista}.`;
}

// Traduz o erro devolvido pelo Supabase ao criar/alterar senha, dizendo exatamente o que falta.
export function erroSenhaSupabase(e: { message?: string; code?: string; reasons?: string[] } | null | undefined, padrao = 'Não foi possível salvar a senha. Tente novamente.'): string {
  if (!e) return padrao;
  const msg = String(e.message ?? ''); const razoes = (e as any).reasons as string[] | undefined;
  if (e.code === 'current_password_mismatch' || /current password.*(incorrect|mismatch|invalid)|incorrect.*current/i.test(msg)) return 'A senha atual está incorreta.';
  if (e.code === 'current_password_required' || /current password.*required|current_password/i.test(msg)) return 'Informe a sua senha atual para alterar a senha.';
  if (e.code === 'same_password' || /different from the old password|same_password/i.test(msg)) return 'A nova senha precisa ser diferente da senha atual.';
  if (e.code === 'weak_password' || /weak|password should|password is known|pwned|should contain/i.test(msg) || razoes?.length) {
    if (razoes?.includes('pwned') || /pwned|known/i.test(msg)) return 'Essa senha é muito comum e já apareceu em vazamentos. Escolha outra.';
    return `A senha não atende às exigências. ${DICA_SENHA}`;
  }
  if (/rate limit|too many/i.test(msg)) return 'Muitas tentativas. Aguarde um instante e tente novamente.';
  if (/session|jwt|expired|not authenticated|missing/i.test(msg)) return 'O link expirou ou a sessão terminou. Peça um novo link e tente de novo.';
  return padrao;
}

export const MSG_SENHA_VAZADA = 'Essa senha já apareceu em vazamentos de dados na internet. Escolha outra.';
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase();

/** Consulta a base HaveIBeenPwned (k-anonymity): só os 5 primeiros caracteres do hash SHA-1 saem do aparelho; a senha nunca é enviada.
 *  Se a consulta falhar (sem internet, bloqueio, tempo esgotado), NÃO bloqueia o cadastro. */
export async function senhaVazada(s: string, buscar: typeof fetch = fetch): Promise<boolean> {
  try {
    const sub = (globalThis as any).crypto?.subtle; if (!sub) return false;
    const h = hex(await sub.digest('SHA-1', new TextEncoder().encode(s)));
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null; const to = ctl ? setTimeout(() => ctl.abort(), 4000) : null;
    const r = await buscar(`https://api.pwnedpasswords.com/range/${h.slice(0, 5)}`, { headers: { 'Add-Padding': 'true' }, signal: ctl?.signal }); if (to) clearTimeout(to);
    if (!r.ok) return false;
    const sufixo = h.slice(5);
    return (await r.text()).split('\n').some((l) => { const [x, n] = l.trim().split(':'); return x === sufixo && Number(n) > 0; });
  } catch { return false; }
}

/** Regras locais + consulta de vazamentos. Devolve a mensagem de erro ou null se a senha serve. */
export async function validarSenhaCompleta(s: string, buscar: typeof fetch = fetch): Promise<string | null> {
  const local = validarSenha(s); if (local) return local;
  return (await senhaVazada(s, buscar)) ? MSG_SENHA_VAZADA : null;
}
