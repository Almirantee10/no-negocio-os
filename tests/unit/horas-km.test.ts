import { describe, expect, it } from 'vitest';
import { horasDecimais, horasEfetivasSeg, kmPercurso, kmTotal, valorDeslocamento, valorMaoObra } from '../../src/lib/fluxo';

describe('horas e km', () => {
  it('7h30 = 7,5 h financeiramente', () => expect(horasDecimais(27000)).toBe(7.5));
  it('exemplo 08:00–17:00 com pausas de 30min e 1h = 7h30', () => {
    const o: any = { modo_horas: 'automatico', iniciado_em: '2026-01-05T08:00:00', encerrado_em: '2026-01-05T17:00:00', pausa_total_seg: 5400, pausado_em: null, horas_manual_seg: null };
    expect(horasEfetivasSeg(o, Date.now())).toBe(27000);
  });
  it('manual por total prevalece e "sem controle" retorna null', () => {
    expect(horasEfetivasSeg({ modo_horas: 'manual_total', horas_manual_seg: 27000 } as any, 0)).toBe(27000);
    expect(horasEfetivasSeg({ modo_horas: 'sem' } as any, 0)).toBeNull();
  });
  it('mão de obra = horas × valor/hora', () => expect(valorMaoObra(27000, 80)).toBe(600));
  it('km 45.250 → 45.430 = 180 km × R$ 2,50 = R$ 450', () => {
    const km = kmPercurso(45250, 45430); expect(km).toBe(180); expect(valorDeslocamento(km!, 2.5)).toBe(450);
  });
  it('km final menor que inicial é inválido', () => expect(kmPercurso(100, 90)).toBeNull());
  it('soma vários deslocamentos', () => expect(kmTotal([{ km_ini: null, km_fim: null, km_total: 10.5 }, { km_ini: 0, km_fim: 20, km_total: 20 }])).toBe(30.5));
});
