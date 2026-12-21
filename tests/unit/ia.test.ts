import { describe, it, expect } from 'vitest';
import { resolverRascunho } from '../../supabase/functions/ia-os-audio/resolver';
const ctx = {
  agora: new Date('2026-12-21T15:00:00Z'), // 12:00 em Sao Paulo
  clientes: [{ id: 'c1', nome: 'João Silva' }, { id: 'c2', nome: 'Maria Souza' }, { id: 'c3', nome: 'João Pereira' }],
  tecnicos: [{ id: 't1', nome: 'Carlos Lima' }, { id: 't2', nome: 'Ana Costa' }],
  tipos: [{ id: 'k1', nome: 'Instalação' }, { id: 'k2', nome: 'Manutenção corretiva' }],
};
describe('resolverRascunho', () => {
  it('exemplo do briefing: cliente, tecnico e amanha 08:00 no fuso da empresa', () => {
    const r = resolverRascunho({ cliente_nome: 'João Silva', tecnico_nome: 'Carlos', tipo: 'instalação', equipamento: 'ar-condicionado split', data: 'amanha', hora: '08:00', descricao: 'Instalar ar-condicionado' }, ctx);
    expect(r.rascunho.cliente_id).toBe('c1'); expect(r.rascunho.tecnico_id).toBe('t1'); expect(r.rascunho.tipo_id).toBe('k1');
    expect(r.rascunho.data_hora).toBe('2026-12-22T11:00:00.000Z'); // 08:00 -03:00
    expect(r.perguntas).toEqual([]);
  });
  it('cliente ambiguo gera pergunta e nao escolhe', () => {
    const r = resolverRascunho({ cliente_nome: 'João', descricao: 'x' }, ctx);
    expect(r.rascunho.cliente_id).toBeUndefined(); expect(r.perguntas.join(' ')).toMatch(/João Silva.*João Pereira|João Pereira.*João Silva/);
  });
  it('cliente inexistente pergunta se deve cadastrar, sem inventar id', () => {
    const r = resolverRascunho({ cliente_nome: 'Zé Ninguém', descricao: 'x' }, ctx);
    expect(r.rascunho.cliente_id).toBeUndefined(); expect(r.rascunho.cliente_nome).toBe('Zé Ninguém'); expect(r.perguntas[0]).toMatch(/Zé Ninguém/);
  });
  it('sem data/hora: nao inventa, pergunta', () => {
    const r = resolverRascunho({ cliente_nome: 'Maria Souza', descricao: 'x' }, ctx);
    expect(r.rascunho.data_hora).toBeNull(); expect(r.perguntas.join(' ')).toMatch(/quando|data|hor/i);
  });
  it('hora invalida e ignorada com pergunta', () => {
    const r = resolverRascunho({ cliente_nome: 'Maria Souza', data: 'hoje', hora: '25:99', descricao: 'x' }, ctx);
    expect(r.rascunho.data_hora).toBeNull();
  });
  it('data ISO explicita', () => {
    const r = resolverRascunho({ cliente_nome: 'Maria Souza', data: '2026-12-30', hora: '14:30', descricao: 'x' }, ctx);
    expect(r.rascunho.data_hora).toBe('2026-12-30T17:30:00.000Z');
  });
});
