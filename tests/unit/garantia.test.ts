import { describe, expect, it } from 'vitest';
import { prazoRestante, ROTULO_REEMBOLSO, MSG_REEMBOLSO } from '../../src/lib/garantia';

describe('garantia de 7 dias', () => {
  it('formata o prazo restante a partir dos segundos do servidor', () => {
    expect(prazoRestante(5 * 86400 - 10)).toBe('Restam 5 dias para solicitar o reembolso integral');
    expect(prazoRestante(86400)).toBe('Hoje é o último dia para solicitar o reembolso');
    expect(prazoRestante(3600)).toBe('Hoje é o último dia para solicitar o reembolso');
    expect(prazoRestante(0)).toBe('Prazo encerrado');
  });
  it('todos os status têm rótulo e mensagem, sem prometer conclusão antes da confirmação', () => {
    for (const s of ['recebida', 'assinatura_cancelada', 'reembolso_solicitado', 'reembolso_processando', 'reembolso_concluido', 'falha']) { expect(ROTULO_REEMBOLSO[s]).toBeTruthy(); expect(MSG_REEMBOLSO[s]).toBeTruthy(); }
    expect(MSG_REEMBOLSO.reembolso_processando).not.toMatch(/conclu[ií]do/i);
  });
});
