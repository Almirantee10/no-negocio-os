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

import { statusFinDaConta } from '../../src/lib/kanban';
describe('status financeiro independente do operacional', () => {
  const p = (valor: number, pago: number, vencimento = '2099-01-01', status = 'aberta', pagamentos: any[] = []) => ({ valor, pago, vencimento, status, pagamentos });
  it('finalizada sem conta = sem cobrança; em andamento = pendente', () => { expect(statusFinDaConta(null, 'concluida')).toBe('sem_cobranca'); expect(statusFinDaConta(null, 'em_atendimento')).toBe('pendente'); });
  it('finalizada operacionalmente continua a receber', () => expect(statusFinDaConta({ parcelas: [p(100, 0)] }, 'concluida')).toBe('a_receber'));
  it('parcial, vencido e recebido', () => {
    expect(statusFinDaConta({ parcelas: [p(100, 40)] }, 'concluida')).toBe('parcial');
    expect(statusFinDaConta({ parcelas: [p(100, 0, '2020-01-01')] }, 'concluida', '2026-01-01')).toBe('vencido');
    expect(statusFinDaConta({ parcelas: [p(100, 100, '2020-01-01', 'paga')] }, 'concluida')).toBe('recebido');
  });
  it('parcela cancelada (parcelamento) não conta; estorno total = estornado', () => {
    expect(statusFinDaConta({ parcelas: [p(100, 0, '2020-01-01', 'cancelada'), p(50, 50, '2099-01-01', 'paga'), p(50, 0)] }, 'concluida')).toBe('parcial');
    expect(statusFinDaConta({ parcelas: [p(100, 0, '2099-01-01', 'aberta', [{ estorno_de: 'x' }])] }, 'concluida')).toBe('estornado');
  });
});
