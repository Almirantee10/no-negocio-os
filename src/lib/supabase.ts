import { createClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { emitirBloqueio } from './bloqueio';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const anon = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

const nativeStorage = {
  getItem: (k: string) => SecureStore.getItemAsync(k),
  setItem: (k: string, v: string) => SecureStore.setItemAsync(k, v),
  removeItem: (k: string) => SecureStore.deleteItemAsync(k),
};

// Se o servidor recusar uma gravação por assinatura inativa, avisa a tela (mensagem padrão), seja qual for o formulário.
const fetchComAviso: typeof fetch = async (input, init) => {
  const r = await fetch(input, init);
  if (!r.ok && r.status >= 400 && r.status < 500) {
    try { const t = await r.clone().text(); const u = String(typeof input === 'string' ? input : (input as any).url ?? input); if (t.includes('LOS80') || (u.includes('/storage/v1/object') && t.includes('row-level security'))) emitirBloqueio(); } catch { /* ignora */ }
  }
  return r;
};
export const supabase = createClient(url, anon, {
  global: { fetch: fetchComAviso },
  auth: {
    storage: Platform.OS === 'web' ? undefined : nativeStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: Platform.OS === 'web',
  },
});
