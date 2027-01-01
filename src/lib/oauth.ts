import { Platform } from 'react-native';
import { supabase } from './supabase';

/** Login social (Google). No celular o aplicativo usa o navegador; o botão só aparece na versão web. */
export const loginSocialDisponivel = () => Platform.OS === 'web' && typeof window !== 'undefined';
const CHAVE_ACEITE = 'nn_aceite_termos_em';
export const guardarAceiteLocal = () => { try { window.localStorage?.setItem(CHAVE_ACEITE, new Date().toISOString()); } catch { /* sem armazenamento */ } };
export const aceiteLocal = (): string | null => { try { return window.localStorage?.getItem(CHAVE_ACEITE) ?? null; } catch { return null; } };
export const limparAceiteLocal = () => { try { window.localStorage?.removeItem(CHAVE_ACEITE); } catch { /* ok */ } };

export async function entrarComGoogle(): Promise<string | null> {
  const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}/`, queryParams: { prompt: 'select_account' } } });
  return error ? 'Não foi possível abrir o login com Google. Tente novamente.' : null;
}
