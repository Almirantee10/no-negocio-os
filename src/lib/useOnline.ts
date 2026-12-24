import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

/** Está com internet? Na web usa o navegador; no celular assume que sim (sem biblioteca de rede instalada). */
export function useOnline(): boolean {
  const [on, setOn] = useState(() => (Platform.OS === 'web' && typeof navigator !== 'undefined' ? navigator.onLine : true));
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const a = () => setOn(true), b = () => setOn(false);
    window.addEventListener('online', a); window.addEventListener('offline', b);
    return () => { window.removeEventListener('online', a); window.removeEventListener('offline', b); };
  }, []);
  return on;
}
