import { describe, it, expect } from 'vitest';
import { theme, contraste, matiz } from '../../src/lib/theme';

describe('tema NO NEGÓCIO O.S.', () => {
  for (const modo of ['light', 'dark'] as const) {
    it(`cor primária é verde no modo ${modo}`, () => {
      const h = matiz(theme[modo].primary);
      expect(h).toBeGreaterThanOrEqual(100);
      expect(h).toBeLessThanOrEqual(160);
    });
    it(`contraste texto/fundo >= 4.5 no modo ${modo}`, () => {
      expect(contraste(theme[modo].fg, theme[modo].bg)).toBeGreaterThanOrEqual(4.5);
    });
    it(`texto sobre botão primário legível no modo ${modo}`, () => {
      expect(contraste(theme[modo].onPrimary, theme[modo].primary)).toBeGreaterThanOrEqual(4.5);
    });
  }
});
