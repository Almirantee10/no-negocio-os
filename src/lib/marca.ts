import { useSyncExternalStore } from 'react';
import { useColorScheme } from 'react-native';
import { theme, type Palette } from './theme';

import { hexValido, corSobre } from './cores';
export { hexValido, corSobre, PALETA_MARCA } from './cores';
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

export function paletaComMarca(base: Palette, m: Marca, escuro: boolean): Palette {
  if (!m.primaria) return base;
  // No tema escuro, cores muito escuras perdem contraste sobre o fundo: usa a versão da marca só se for legível.
  return { ...base, primary: m.primaria, onPrimary: corSobre(m.primaria), ...(escuro && corSobre(m.primaria) === '#FFFFFF' && m.primaria === '#111827' ? { primary: base.primary, onPrimary: base.onPrimary } : {}) };
}
// Preferência local de tema (alternância no cabeçalho do computador); vale só neste aparelho/navegador.
let temaLocal: 'claro' | 'escuro' | null = (() => { try { const v = (globalThis as any).localStorage?.getItem('tema_local'); return v === 'claro' || v === 'escuro' ? v : null; } catch { return null; } })();
const ouvT = new Set<() => void>();
export function definirTemaLocal(t: 'claro' | 'escuro') { temaLocal = t; try { (globalThis as any).localStorage?.setItem('tema_local', t); } catch { /* sem armazenamento */ } ouvT.forEach((f) => f()); }
export function useTemaLocal() { return useSyncExternalStore((f) => { ouvT.add(f); return () => { ouvT.delete(f); }; }, () => temaLocal, () => temaLocal); }
export function usePaleta(): Palette {
  const sys = useColorScheme(); const m = useMarca(); const tl = useTemaLocal(); const escuro = tl ? tl === 'escuro' : m.tema ? m.tema === 'escuro' : sys === 'dark';
  return paletaComMarca(escuro ? theme.dark : theme.light, m, escuro);
}
