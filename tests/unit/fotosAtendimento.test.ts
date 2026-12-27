import { describe, expect, it } from 'vitest';
import { cartoesKm, fotosDoAtendimento, grupoFinalidade, totalKm, rotuloFinalidade } from '../../src/lib/fotosAtendimento';

const m = (id: string, fase: string, finalidade?: string | null, extra: object = {}) => ({ id, fase, tipo: 'foto', finalidade, ...extra });
describe('fotos do atendimento', () => {
  it('não mistura as fotos do odômetro com as do atendimento', () => {
    const l = fotosDoAtendimento([m('1', 'antes'), m('km', 'antes', null, { origem: 'km_inicial' }), { id: 'a', fase: 'antes', tipo: 'audio' }]);
    expect(l.map((x) => x.id)).toEqual(['1']);
  });
  it('separa por finalidade e mantém as antigas sem finalidade', () => {
    const l = [m('1', 'antes', 'diagnostico'), m('2', 'depois', 'servico'), m('3', 'outro')];
    expect(grupoFinalidade(l, 'diagnostico').map((x) => x.id)).toEqual(['1']);
    expect(grupoFinalidade(l, 'servico').map((x) => x.id)).toEqual(['2']);
    expect(grupoFinalidade(l, null).map((x) => x.id)).toEqual(['3']);
    expect(rotuloFinalidade('servico')).toBe('Serviço realizado'); expect(rotuloFinalidade(null)).toBeNull();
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
