import { describe, it, expect } from 'vitest';
import { proximosStatus, ROTULO_STATUS, STATUS, camposFaltantes, svgDoTraco } from '../../src/lib/os';

describe('proximosStatus (espelha core.transicao_ok do banco)', () => {
  it('estados finais não têm saída', () => { expect(proximosStatus('concluida')).toEqual([]); expect(proximosStatus('cancelada')).toEqual([]); });
  it('aberta não vai direto para concluída nem aguardando pagamento', () => {
    const p = proximosStatus('aberta');
    expect(p).not.toContain('concluida'); expect(p).not.toContain('aguardando_pagamento'); expect(p).toContain('cancelada');
  });
  it('em execução pode ir para aguardando pagamento e concluída', () => {
    const p = proximosStatus('em_execucao'); expect(p).toContain('aguardando_pagamento'); expect(p).toContain('concluida');
  });
  it('nunca inclui o próprio status', () => { for (const s of STATUS) expect(proximosStatus(s)).not.toContain(s); });
  it('todo status tem rótulo em português', () => { for (const s of STATUS) expect(ROTULO_STATUS[s]).toBeTruthy(); expect(ROTULO_STATUS.em_deslocamento).toBe('Em deslocamento'); });
});

describe('camposFaltantes', () => {
  it('lista os obrigatórios vazios', () => {
    expect(camposFaltantes({ relatorio: '', diagnostico: 'ok', assinatura_cliente_path: null }, ['relatorio', 'diagnostico', 'assinatura_cliente_path'])).toEqual(['relatorio', 'assinatura_cliente_path']);
  });
  it('sem obrigatórios não falta nada', () => { expect(camposFaltantes({}, [])).toEqual([]); });
});

describe('svgDoTraco', () => {
  it('gera svg com path a partir dos pontos', () => {
    const svg = svgDoTraco([[[0, 0], [10, 10]], [[5, 5], [6, 6]]], 200, 100);
    expect(svg).toContain('<svg'); expect(svg).toContain('M0 0 L10 10'); expect(svg).toContain('M5 5 L6 6'); expect(svg).toContain('viewBox="0 0 200 100"');
  });
  it('traço vazio devolve null', () => { expect(svgDoTraco([], 200, 100)).toBeNull(); });
});
