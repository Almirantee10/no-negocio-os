import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { TURNSTILE_SITE_KEY } from '../lib/captcha';

const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let carregando: Promise<void> | null = null;
function carregarScript(): Promise<void> {
  if (typeof window !== 'undefined' && (window as any).turnstile) return Promise.resolve();
  if (carregando) return carregando;
  carregando = new Promise<void>((ok, falha) => {
    const s = document.createElement('script'); s.src = SCRIPT; s.async = true; s.defer = true;
    s.onload = () => ok(); s.onerror = () => { carregando = null; falha(new Error('captcha')); };
    document.head.appendChild(s);
  });
  return carregando;
}

// Estado do CAPTCHA de uma tela. Só existe na versão web. Se o widget não carregar, a tela não trava: quem decide é o Supabase.
export function useCaptcha() {
  const [token, setToken] = useState<string | null>(null);
  const [indisponivel, setIndisponivel] = useState(false);
  const [versao, setVersao] = useState(0);
  const ativo = Platform.OS === 'web' && typeof document !== 'undefined' && !!TURNSTILE_SITE_KEY && !indisponivel;
  // O código do CAPTCHA vale uma única vez: depois de cada tentativa pede-se um novo.
  const reiniciar = useCallback(() => { setToken(null); setVersao((v) => v + 1); }, []);
  const onIndisponivel = useCallback(() => setIndisponivel(true), []);
  return { ativo, token, reiniciar, props: { onToken: setToken, onIndisponivel, versao } };
}

export function Captcha({ onToken, onIndisponivel, versao }: { onToken: (t: string | null) => void; onIndisponivel: () => void; versao: number }) {
  const ref = useRef<any>(null);
  useEffect(() => {
    if (Platform.OS !== 'web' || !ref.current) return;
    let id: string | undefined; let cancelado = false;
    carregarScript().then(() => {
      if (cancelado || !ref.current) return;
      id = (window as any).turnstile.render(ref.current, {
        sitekey: TURNSTILE_SITE_KEY, language: 'pt-br', theme: 'auto',
        callback: (t: string) => onToken(t),
        'expired-callback': () => onToken(null),
        'timeout-callback': () => onToken(null),
        'error-callback': () => { onToken(null); onIndisponivel(); },
      });
    }).catch(() => { onToken(null); onIndisponivel(); });
    return () => { cancelado = true; try { if (id) (window as any).turnstile?.remove(id); } catch { /* já removido */ } };
  }, [versao, onToken, onIndisponivel]);
  if (Platform.OS !== 'web') return null;
  return (
    <View style={{ alignItems: 'center', marginVertical: 8, minHeight: 65 }} testID="captcha">
      {React.createElement('div', { ref })}
    </View>
  );
}
