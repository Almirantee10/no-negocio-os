import type { Palette } from './theme';
import { corLegivel, corSobre } from './cores';
// Marca = {primaria, secundaria, tema}; módulo puro (sem React Native) para ser testável.
export type MarcaCor = { primaria: string | null; secundaria: string | null; tema: 'claro' | 'escuro' | null };
export function paletaComMarca(base: Palette, m: MarcaCor, escuro: boolean): Palette {
  if (!m.primaria) return base;
  // A cor da marca também é usada como texto/borda sobre o fundo: se não for legível (4,5:1 sobre o fundo e sobre os cartões), é ajustada mantendo a matiz.
  // O texto dos botões é sempre a cor de maior contraste sobre a cor final (>= 4,5:1).
  const primary = corLegivel(corLegivel(m.primaria, base.bg, 4.5), base.card, 4.5); void escuro;
  return { ...base, primary, onPrimary: corSobre(primary) };
}
