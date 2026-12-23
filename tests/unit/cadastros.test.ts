import { describe, expect, it } from 'vitest';
import { acessoriosDoTipo, filtrarCad, mover, textoAcessorios, mesmoNome, type CadItem } from '../../src/lib/cadastros';
const L: CadItem[] = [{ id: 'a', nome: 'Sensor', ordem: 0, ativo: true }, { id: 'b', nome: 'Antena GPS', ordem: 1, ativo: false }, { id: 'c', nome: 'Placa', ordem: 2, ativo: true }];
describe('cadastros', () => {
  it('filtra por busca e estado', () => { expect(filtrarCad(L, 'an', 'todos').map((x) => x.id)).toEqual(['b']); expect(filtrarCad(L, '', 'ativos').length).toBe(2); expect(filtrarCad(L, '', 'inativos')[0].id).toBe('b'); });
  it('move itens e ignora limites', () => { expect(mover(L, 'a', -1)).toEqual([]); expect(mover(L, 'a', 1)).toEqual([{ id: 'b', ordem: 0 }, { id: 'a', ordem: 1 }]); });
  it('acessórios por tipo: só ativos, sem vínculo valem para todos', () => {
    const A: CadItem[] = [{ id: '1', nome: 'Cabo', ordem: 0, ativo: true }, { id: '2', nome: 'Antena', ordem: 1, ativo: true, tipos_ids: ['t1'] }, { id: '3', nome: 'Velho', ordem: 2, ativo: false }];
    expect(acessoriosDoTipo(A, 't1').map((x) => x.id)).toEqual(['1', '2']); expect(acessoriosDoTipo(A, 't2').map((x) => x.id)).toEqual(['1']); expect(acessoriosDoTipo(A, null).map((x) => x.id)).toEqual(['1']);
  });
  it('texto dos acessórios', () => { expect(textoAcessorios([], '')).toBeNull(); expect(textoAcessorios([{ id: '1', nome: 'Cabo', qtd: 2, obs: 'curto' }], 'capa')).toBe('Cabo (2) — curto; capa'); });
  it('nome igual ignora caixa e espaços', () => { expect(mesmoNome(' Sensor  ', 'sensor')).toBe(true); });
});
