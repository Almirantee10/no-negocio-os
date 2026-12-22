import { useSyncExternalStore } from 'react';
import { Platform, useColorScheme } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { theme, type Palette } from './theme';
import { paletaComMarca } from './paleta';

import { hexValido } from './cores';
export { hexValido, corSobre, corLegivel, PALETA_MARCA } from './cores';
// Identidade visual da empresa logada (somente dela; outras contas continuam com o visual padrão).
export type Marca = { primaria: string | null; secundaria: string | null; tema: 'claro' | 'escuro' | null };
let marca: Marca = { primaria: null, secundaria: null, tema: null };
const ouvintes = new Set<() => void>();
export function definirMarca(m: Partial<Marca> & { primaria?: string | null }) {
  const n: Marca = { primaria: hexValido(m.primaria) ? m.primaria : null, secundaria: hexValido(m.secundaria) ? m.secundaria : null, tema: m.tema === 'claro' || m.tema === 'escuro' ? m.tema : null };
  if (n.primaria === marca.primaria && n.secundaria === marca.secundaria && n.tema === marca.tema) return;
  marca = n; ouvintes.forEach((f) => f());
}
export function useMarca(): Marca { return useSyncExternalStore((f) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; }, () => marca, () => marca); }

export { paletaComMarca };
// Preferência de tema deste aparelho/navegador: 'claro', 'escuro', 'sistema' (segue o aparelho) ou null = padrão (claro, ou o tema da identidade da empresa).
type TemaLocal = 'claro' | 'escuro' | 'sistema' | null;
const CHAVE_TEMA = 'tema_local';
const valido = (v: unknown): TemaLocal => (v === 'claro' || v === 'escuro' || v === 'sistema' ? v : null);
let temaLocal: TemaLocal = (() => { try { return valido((globalThis as any).localStorage?.getItem(CHAVE_TEMA)); } catch { return null; } })();
const ouvT = new Set<() => void>();
const avisar = () => ouvT.forEach((f) => f());
if (Platform.OS !== 'web') SecureStore.getItemAsync(CHAVE_TEMA).then((v) => { const t = valido(v); if (t !== temaLocal) { temaLocal = t; avisar(); } }).catch(() => {});
export function definirTemaLocal(t: TemaLocal) {
  temaLocal = t;
  try { if (Platform.OS === 'web') { if (t) (globalThis as any).localStorage?.setItem(CHAVE_TEMA, t); else (globalThis as any).localStorage?.removeItem(CHAVE_TEMA); } else if (t) SecureStore.setItemAsync(CHAVE_TEMA, t).catch(() => {}); else SecureStore.deleteItemAsync(CHAVE_TEMA).catch(() => {}); } catch { /* sem armazenamento */ }
  avisar();
}
export function useTemaLocal() { return useSyncExternalStore((f) => { ouvT.add(f); return () => { ouvT.delete(f); }; }, () => temaLocal, () => temaLocal); }
export function usePaleta(): Palette {
  const sys = useColorScheme(); const m = useMarca(); const tl = useTemaLocal(); const escuro = tl === 'sistema' ? sys === 'dark' : tl ? tl === 'escuro' : m.tema ? m.tema === 'escuro' : false; // padrão: claro
  return paletaComMarca(escuro ? theme.dark : theme.light, m, escuro);
}
