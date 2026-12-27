// Regras de senha em português (espelham as exigências do Supabase Auth: 8+ caracteres, com letras e números).
export const DICA_SENHA = 'Use no mínimo 8 caracteres, com letras e números.';

export const MSG_SENHAS_DIFERENTES = 'As senhas devem ser iguais.';

export function validarSenha(s: string): string | null {
  const falta: string[] = [];
  if (s.length < 8) falta.push('pelo menos 8 caracteres');
  if (!/[A-Za-z]/.test(s)) falta.push('letras');
  if (!/\d/.test(s)) falta.push('números');
  if (!falta.length) return null;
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
