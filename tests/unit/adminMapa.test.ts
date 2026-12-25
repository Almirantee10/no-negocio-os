import { describe, expect, it } from 'vitest';
import { consultaGeo, contarPor, legenda, montarPontos, nivelUso, regiaoDe } from '../../src/lib/adminMapa';

const L = (o: any) => ({ id: 'a', nome: 'X', status: 'ativa', criado_em: '2026-01-01', acesso: 'total', ...o });
describe('mapa de clientes', () => {
  it('região por UF', () => { expect(regiaoDe('to')).toBe('Norte'); expect(regiaoDe('SP')).toBe('Sudeste'); expect(regiaoDe(null)).toBe('Não informada'); });
  it('nível de uso', () => { expect(nivelUso(0, false)).toBe('Em implantação'); expect(nivelUso(0, true)).toBe('Inativo'); expect(nivelUso(3, true)).toBe('Baixa utilização'); expect(nivelUso(50, true)).toBe('Ativo'); });
  it('só empresas com coordenadas viram pontos e a legenda conta de verdade', () => {
    const pts = montarPontos([L({ id: '1', cidade: 'Palmas', uf: 'TO', plano: 'PRO' }), L({ id: '2', uf: 'SP', plano: 'MASTER' }), L({ id: '3', plano: 'PRO' })] as any,
      [{ id: '1', lat: -10, lng: -48, precisao: 'cidade', os: 4, ultima_os: null }, { id: '2', lat: -23, lng: -46, precisao: 'cidade', os: 0, ultima_os: null }]);
    expect(pts).toHaveLength(2); expect(pts[0]!.regiao).toBe('Norte');
    expect(legenda(pts, 'plano').map((x) => x.n)).toEqual([1, 1]);
    expect(contarPor(pts, (p) => p.regiao, (p) => p.os)[0]).toEqual(['Norte', 4]);
  });
  it('geocodifica só cidade/UF', () => { expect(consultaGeo('Palmas', 'TO')).toBe('Palmas, TO, Brasil'); expect(consultaGeo('', 'TO')).toBe('TO, Brasil'); expect(consultaGeo('', '')).toBeNull(); });
});
