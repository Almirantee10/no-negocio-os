import { describe, expect, it } from 'vitest';
import { cartoesKm, fotosDoServico, porMomento, restantes, textoUso, proximoMomento, totalKm } from '../../src/lib/fotosAtendimento';

const m = (id: string, fase: string, criado_em: string, extra: object = {}) => ({ id, fase, tipo: 'foto', criado_em, ...extra });
describe('fotos do serviço', () => {
  it('não mistura as fotos do odômetro nem áudios e ordena Antes → Durante → Depois', () => {
    const l = fotosDoServico([m('d', 'depois', '2026-01-03'), m('km', 'antes', '2026-01-01', { origem: 'km_inicial' }), { id: 'a', fase: 'antes', tipo: 'audio' }, m('a2', 'antes', '2026-01-02'), m('a1', 'antes', '2026-01-01'), m('u', 'outro', '2026-01-02')]);
    expect(l.map((x) => x.id)).toEqual(['a1', 'a2', 'u', 'd']);
  });
  it('agrupa por momento e trata fase desconhecida como antes', () => {
    const l = [m('1', 'antes', 'x'), m('2', 'outro', 'x'), m('3', 'qualquer', 'x')];
    expect(porMomento(l, 'antes').map((x) => x.id)).toEqual(['1', '3']); expect(porMomento(l, 'outro').map((x) => x.id)).toEqual(['2']);
  });
  it('alterna o momento na ordem antes → durante → depois', () => { expect(proximoMomento('antes')).toBe('outro'); expect(proximoMomento('outro')).toBe('depois'); expect(proximoMomento('depois')).toBe('antes'); });
});
describe('limite de fotos', () => {
  it('conta as já salvas e as selecionadas ainda não salvas', () => {
    expect(restantes({ usadas: 8, limite: 10 }, 1)).toBe(1); expect(restantes({ usadas: 8, limite: 10 }, 5)).toBe(0); expect(restantes(null, 3)).toBe(99);
    expect(textoUso({ usadas: 8, limite: 10 }, 0)).toBe('8 de 10 fotos utilizadas'); expect(textoUso({ usadas: 5, limite: 10 }, 3)).toBe('8 de 10 fotos utilizadas');
  });
});
describe('cartões de KM', () => {
  const base = { criado_em: '2026-01-01T10:00:00Z' };
  it('foto registrada, apontamento manual sem foto e pendente são estados diferentes', () => {
    const [c] = cartoesKm([{ id: 'd', km_ini: 100, km_fim: null, km_total: 0, foto_ini_path: 'p/a.jpg', foto_ini_em: '2026-01-01T10:05:00Z', ...base }]);
    expect(c.ini.estado).toBe('registrada'); expect(c.ini.em).toBe('2026-01-01T10:05:00Z'); expect(c.fim.estado).toBe('pendente');
    const [m2] = cartoesKm([{ id: 'd', km_ini: 100, km_fim: 250, km_total: 150, ...base }]);
    expect(m2.ini.estado).toBe('sem_foto'); expect(m2.fim.estado).toBe('sem_foto');
  });
  it('só mostra o título quando há mais de um deslocamento e soma o total', () => {
    const um = cartoesKm([{ id: '1', km_ini: 1, km_fim: 2, km_total: 1, ...base }]); expect(um[0].titulo).toBe('');
    const dois = cartoesKm([{ id: '1', km_ini: 1, km_fim: 2, km_total: 1.5, ...base }, { id: '2', km_ini: 5, km_fim: 9, km_total: 4, ...base }]);
    expect(dois.map((x) => x.titulo)).toEqual(['Deslocamento 1', 'Deslocamento 2']); expect(totalKm(dois)).toBe(5.5);
  });
  it('ignora deslocamento sem nenhum KM', () => { expect(cartoesKm([{ id: '1', km_ini: null, km_fim: null, km_total: 0, ...base }])).toEqual([]); });
});
