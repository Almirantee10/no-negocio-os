import { describe, expect, it } from 'vitest';
import { fotosDoKm, juntarFotos } from '../../src/lib/fotosKm';
const d = { id: 'd1', criado_em: '2026-12-25T23:00:00Z', foto_ini_path: 'a/ini.jpg', foto_ini_em: '2026-12-25T23:01:00Z', foto_fim_path: 'a/fim.jpg', foto_fim_em: '2026-12-25T23:09:00Z' };
describe('fotos do KM', () => {
  it('inicial vai para Antes e final para Depois, com descrição e data originais', () => {
    const f = fotosDoKm([d]);
    expect(f.map((x) => [x.fase, x.legenda, x.criado_em])).toEqual([['antes', 'Odômetro inicial', d.foto_ini_em], ['depois', 'Odômetro final', d.foto_fim_em]]);
  });
  it('sem foto não cria entrada; sem data da foto usa a do registro', () => {
    expect(fotosDoKm([{ id: 'x', criado_em: 'c' }])).toEqual([]);
    expect(fotosDoKm([{ id: 'x', criado_em: '2026-01-01T00:00:00Z', foto_ini_path: 'p' }])[0].criado_em).toBe('2026-01-01T00:00:00Z');
  });
  it('não duplica caminho já existente nas mídias e ordena por data', () => {
    const m = [{ id: '1', path: 'a/ini.jpg', fase: 'antes', tipo: 'foto', legenda: null, criado_em: d.foto_ini_em }, { id: '2', path: 'z.jpg', fase: 'outro', tipo: 'foto', legenda: null, criado_em: '2026-12-25T23:05:00Z' }];
    expect(juntarFotos(m, [d]).map((x) => x.path)).toEqual(['a/ini.jpg', 'z.jpg', 'a/fim.jpg']);
  });
});
