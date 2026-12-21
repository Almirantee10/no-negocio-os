import { describe, expect, it } from 'vitest';
import { atrasada, colunaDoStatus, filtrar, mensagemMover } from '../../src/lib/kanban';

describe('kanban', () => {
  it('mapeia status para colunas', () => {
    expect(colunaDoStatus('aberta')).toBe('abertas'); expect(colunaDoStatus('agendada')).toBe('agendadas'); expect(colunaDoStatus('em_execucao')).toBe('em_atendimento');
    expect(colunaDoStatus('pausada')).toBe('pausadas'); expect(colunaDoStatus('aguardando_finalizacao')).toBe('aguardando_assinatura'); expect(colunaDoStatus('concluida')).toBe('finalizadas'); expect(colunaDoStatus('cancelada')).toBe('canceladas');
  });
  it('atraso só vale para O.S. em andamento', () => {
    const agora = Date.parse('2026-05-20T12:00:00Z');
    expect(atrasada('2026-05-19T10:00:00Z', 'aberta', agora)).toBe(true); expect(atrasada('2026-05-19T10:00:00Z', 'concluida', agora)).toBe(false); expect(atrasada(null, 'aberta', agora)).toBe(false);
  });
  it('mover para Finalizadas orienta a concluir as etapas', () => expect(mensagemMover({ ok: false, finalizar: true }).tipo).toBe('finalizar'));
  it('filtros: busca por número/cliente, minhas e modalidade', () => {
    const base = { previsto_em: null, prioridade: 'normal', clientes: { nome: 'Maria' } };
    const l: any[] = [{ ...base, id: '1', numero: 10, status: 'aberta', modalidade: 'hora_corrida', tecnico_id: 'u1' }, { ...base, id: '2', numero: 11, status: 'aberta', modalidade: 'valor_fechado', tecnico_id: 'u2', clientes: { nome: 'João' } }];
    const f = { busca: '', prioridade: null, modalidade: null, tipo: null, atrasadas: false, minhas: false, periodo: 'tudo' as const };
    expect(filtrar(l, { ...f, busca: '#11' }, 'u1').map((o) => o.id)).toEqual(['2']); expect(filtrar(l, { ...f, busca: 'mar' }, 'u1').map((o) => o.id)).toEqual(['1']);
    expect(filtrar(l, { ...f, minhas: true }, 'u2').map((o) => o.id)).toEqual(['2']); expect(filtrar(l, { ...f, modalidade: 'hora_corrida' }, 'u1').map((o) => o.id)).toEqual(['1']);
  });
});
