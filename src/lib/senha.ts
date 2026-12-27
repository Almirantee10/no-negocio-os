// Regras de senha em português (espelham as exigências do Supabase Auth: 8+ caracteres, maiúscula, minúscula e número).
export const DICA_SENHA = 'Use no mínimo 8 caracteres, com letra maiúscula, letra minúscula e número.';

export function validarSenha(s: string): string | null {
  const falta: string[] = [];
  if (s.length < 8) falta.push('pelo menos 8 caracteres');
  if (!/[a-z]/.test(s)) falta.push('uma letra minúscula');
  if (!/[A-Z]/.test(s)) falta.push('uma letra maiúscula');
  if (!/\d/.test(s)) falta.push('um número');
  if (!falta.length) return null;
  const lista = falta.length === 1 ? falta[0] : `${falta.slice(0, -1).join(', ')} e ${falta[falta.length - 1]}`;
  return `A senha precisa ter ${lista}.`;
}

// Traduz o erro devolvido pelo Supabase ao criar/alterar senha, dizendo exatamente o que falta.
export function erroSenhaSupabase(e: { message?: string; code?: string; reasons?: string[] } | null | undefined, padrao = 'Não foi possível salvar a senha. Tente novamente.'): string {
  if (!e) return padrao;
  const msg = String(e.message ?? ''); const razoes = (e as any).reasons as string[] | undefined;
  if (e.code === 'same_password' || /different from the old password|same_password/i.test(msg)) return 'A nova senha precisa ser diferente da senha atual.';
  if (e.code === 'weak_password' || /weak|password should|password is known|pwned|should contain/i.test(msg) || razoes?.length) {
    if (razoes?.includes('pwned') || /pwned|known/i.test(msg)) return 'Essa senha é muito comum e já apareceu em vazamentos. Escolha outra.';
    return `A senha não atende às exigências. ${DICA_SENHA}`;
  }
  if (/rate limit|too many/i.test(msg)) return 'Muitas tentativas. Aguarde um instante e tente novamente.';
  if (/session|jwt|expired|not authenticated|missing/i.test(msg)) return 'O link expirou ou a sessão terminou. Peça um novo link e tente de novo.';
  return padrao;
}
