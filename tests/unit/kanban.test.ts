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

import { colunaDaOs, ordemColunas } from '../../src/lib/kanban';
describe('colunas da assistência técnica (derivadas do andamento)', () => {
  const a = (x: any = {}) => ({ diagnostico: false, resultado: null, orcamentoAprovado: false, testes: 'nenhum', pronto: false, retirado: false, ...x });
  const o = (status: string, x: any = {}) => ({ status, tipo_negocio: 'interna', andamento: a(x) });
  it('percorre a bancada do recebimento à entrega', () => {
    expect(colunaDaOs(o('aberta'))).toBe('abertas');
    expect(colunaDaOs(o('aberta', { diagnostico: true }))).toBe('em_diagnostico');
    expect(colunaDaOs(o('aguardando_orcamento'))).toBe('em_diagnostico');
    expect(colunaDaOs(o('aguardando_aprovacao', { diagnostico: true }))).toBe('aguardando_aprovacao');
    expect(colunaDaOs(o('aberta', { diagnostico: true, orcamentoAprovado: true }))).toBe('orcamento_aprovado');
    expect(colunaDaOs(o('em_execucao', { orcamentoAprovado: true }))).toBe('em_atendimento');
    expect(colunaDaOs(o('aguardando_pecas'))).toBe('aguardando_pecas');
    expect(colunaDaOs(o('aguardando_finalizacao', { testes: 'andamento' }))).toBe('em_testes');
    expect(colunaDaOs(o('concluida', { testes: 'aprovado' }))).toBe('em_testes');
    expect(colunaDaOs(o('concluida', { testes: 'aprovado', pronto: true }))).toBe('pronto_retirada');
    expect(colunaDaOs(o('concluida', { testes: 'aprovado', pronto: true, retirado: true }))).toBe('finalizadas');
    expect(colunaDaOs(o('em_atendimento', { testes: 'aprovado', pronto: true }))).toBe('pronto_retirada'); // pronta antes de finalizar
    expect(colunaDaOs(o('em_atendimento', { testes: 'aprovado', pronto: false }))).not.toBe('pronto_retirada');
  });
  it('sem reparo vai para Devolvido sem reparo; O.S. antiga concluída continua entregue; cancelada fica cancelada', () => {
    expect(colunaDaOs(o('concluida', { resultado: 'sem_reparo', pronto: true }))).toBe('devolvido_sem_reparo');
    expect(colunaDaOs(o('concluida'))).toBe('finalizadas');
    expect(colunaDaOs(o('cancelada', { testes: 'andamento' }))).toBe('canceladas');
  });
  it('O.S. de outros segmentos seguem o status de sempre', () => expect(colunaDaOs({ status: 'em_execucao', tipo_negocio: 'urbano' })).toBe('em_atendimento'));
  it('ordem do quadro por segmento', () => {
    expect(ordemColunas(true, true).map((c) => c.id)).toEqual(['abertas', 'em_diagnostico', 'aguardando_aprovacao', 'orcamento_aprovado', 'aguardando_pecas', 'em_atendimento', 'em_testes', 'pronto_retirada', 'devolvido_sem_reparo', 'finalizadas', 'canceladas']);
    expect(ordemColunas(false, false).map((c) => c.id)).not.toContain('em_testes'); expect(ordemColunas(false, true).map((c) => c.id)).toContain('em_testes');
  });
  it('busca ignora acentos e maiúsculas e olha equipamento, marca, série e técnico', () => {
    const f = { busca: '', prioridade: null, modalidade: null, tipo: null, atrasadas: false, minhas: false, periodo: 'tudo' as const };
    const l: any[] = [{ id: '1', numero: 1, status: 'aberta', prioridade: 'normal', modalidade: 'x', previsto_em: null, tecnico_id: 't1', clientes: { nome: 'João Silva' }, equipamentos: { nome: 'Pulverizador', marca: 'Jacto', modelo: 'Uniport', serie: 'AB123' } }];
    const ids = (busca: string) => filtrar(l, { ...f, busca }, 'u', Date.now(), (id) => (id === 't1' ? 'Maria Técnica' : null)).length;
    expect(ids('joao')).toBe(1); expect(ids('JACTO')).toBe(1); expect(ids('ab12')).toBe(1); expect(ids('tecnica')).toBe(1); expect(ids('zzz')).toBe(0);
  });
});
