import { describe, expect, it } from 'vitest';
import { theme } from '../../src/lib/theme';
import { PALETA_MARCA, corLegivel, corSobre, razaoContraste } from '../../src/lib/cores';
import { paletaComMarca } from '../../src/lib/paleta';
import { estiloBotao, type VarianteBotao } from '../../src/lib/estiloBotao';
const CORES = [...PALETA_MARCA, '#000000', '#FFFFFF', '#777777', '#FFFF00', '#0A0A0A', '#808000', '#FF00FF', '#00FFFF', '#123456', '#EEEEEE', '#111827'];
const VARS: VarianteBotao[] = ['primario', 'secundario', 'perigo', 'perigoSec'];
describe('contraste', () => {
  it('razão conhecida', () => { expect(razaoContraste('#000000', '#FFFFFF')).toBeCloseTo(21, 0); expect(razaoContraste('#777777', '#777777')).toBe(1); });
  it('corSobre sempre atinge 4,5:1', () => { for (const c of CORES) expect(razaoContraste(c, corSobre(c))).toBeGreaterThanOrEqual(4.5); });
  it('corLegivel atinge o mínimo pedido mantendo cores já legíveis', () => { for (const c of CORES) for (const bg of ['#FFFFFF', '#0A0A0A']) expect(razaoContraste(corLegivel(c, bg, 3), bg)).toBeGreaterThanOrEqual(3); expect(corLegivel('#15803D', '#FFFFFF', 4.5)).toBe('#15803D'); });
  for (const modo of ['light', 'dark'] as const) {
    it(`botões legíveis no tema ${modo}, com e sem cor personalizada`, () => {
      for (const cor of [null, ...CORES]) {
        const base = theme[modo]; const p = cor ? paletaComMarca(base, { primaria: cor, secundaria: null, tema: null }, modo === 'dark') : base;
        for (const v of VARS) { const e = estiloBotao(v, p); const fundo = e.bg === 'transparent' ? base.bg : e.bg;
          expect(razaoContraste(e.fg, fundo), `${modo} ${cor} ${v}`).toBeGreaterThanOrEqual(4.5);
          if (v === 'primario') { expect(razaoContraste(p.primary, base.bg), `fill ${modo} ${cor}`).toBeGreaterThanOrEqual(4.5); expect(razaoContraste(p.primary, base.card), `fill-card ${modo} ${cor}`).toBeGreaterThanOrEqual(4.5); } }
        const d = estiloBotao('primario', p, { desabilitado: true }); expect(razaoContraste(d.fg, d.bg), `desab ${modo}`).toBeGreaterThanOrEqual(4.5);
        expect(razaoContraste(p.muted, p.bg)).toBeGreaterThanOrEqual(4.5); expect(razaoContraste(p.muted, p.card)).toBeGreaterThanOrEqual(4.5); expect(razaoContraste(p.fg, p.card)).toBeGreaterThanOrEqual(4.5);
      }
    });
  }
  it('superfície clara fixa (assinatura) é legível mesmo com o app em tema escuro', () => { for (const v of VARS) { const e = estiloBotao(v, theme.light); expect(razaoContraste(e.fg, e.bg === 'transparent' ? '#FFFFFF' : e.bg)).toBeGreaterThanOrEqual(4.5); } });
});
