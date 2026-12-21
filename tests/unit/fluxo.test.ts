import { describe, it, expect } from 'vitest';
import { bloqueioAvanco, formatDuracao, formatDuracaoCurta, situacaoEtapas, tempoTrabalhadoSeg, type EntradaFluxo } from '../../src/lib/fluxo';

const base: EntradaFluxo = { etapa: 1, usa_fluxo: false, encerrado_em: null, concluida: false, diagnostico: null, servico: null, assinatura_cliente: false, assinatura_tecnico: false, fotos_antes: 0, fotos_depois: 0, fotos_obrigatorias: false };

describe('situacaoEtapas', () => {
  it('etapa atual é azul e as demais pendentes (cinza)', () => {
    const s = situacaoEtapas(base);
    expect(s[0]).toBe('andamento'); expect(s.slice(1).every((x) => x === 'pendente')).toBe(true);
  });
  it('etapa concluída fica verde; obrigatória pulada fica vermelha', () => {
    const s = situacaoEtapas({ ...base, etapa: 5, usa_fluxo: true, fotos_antes: 1 });
    expect(s[1]).toBe('concluida'); expect(s[2]).toBe('concluida'); expect(s[3]).toBe('erro'); expect(s[4]).toBe('andamento');
  });
  it('fotos opcionais não ficam vermelhas; viram verdes ao passar', () => {
    const s = situacaoEtapas({ ...base, etapa: 4, usa_fluxo: true });
    expect(s[2]).toBe('concluida');
    const o = situacaoEtapas({ ...base, etapa: 4, usa_fluxo: true, fotos_obrigatorias: true });
    expect(o[2]).toBe('erro');
  });
  it('finalizada: tudo verde', () => {
    const s = situacaoEtapas({ ...base, etapa: 9, usa_fluxo: true, concluida: true, encerrado_em: 'x', diagnostico: 'a', servico: 'b', assinatura_cliente: true, assinatura_tecnico: true, fotos_antes: 1, fotos_depois: 1 });
    expect(s.every((x) => x === 'concluida')).toBe(true);
  });
});

describe('bloqueioAvanco', () => {
  it('não passa da etapa 2 sem iniciar', () => { expect(bloqueioAvanco(base, 3)).toMatch(/Inicie/); });
  it('voltar nunca é bloqueado', () => { expect(bloqueioAvanco({ ...base, etapa: 6 }, 2)).toBeNull(); });
  it('exige diagnóstico e serviço para sair da etapa 4', () => {
    const e = { ...base, etapa: 4, usa_fluxo: true };
    expect(bloqueioAvanco(e, 5)).toMatch(/diagnóstico/);
    expect(bloqueioAvanco({ ...e, diagnostico: 'x', servico: 'y' }, 5)).toBeNull();
  });
  it('fotos só bloqueiam quando a empresa exige', () => {
    const e = { ...base, etapa: 3, usa_fluxo: true };
    expect(bloqueioAvanco(e, 4)).toBeNull();
    expect(bloqueioAvanco({ ...e, fotos_obrigatorias: true }, 4)).toMatch(/foto/);
  });
  it('assinaturas obrigatórias antes da finalização', () => {
    const e = { ...base, etapa: 8, usa_fluxo: true, encerrado_em: 'x', diagnostico: 'a', servico: 'b' };
    expect(bloqueioAvanco(e, 9)).toMatch(/assinaturas/);
  });
});

describe('tempo trabalhado', () => {
  const t0 = new Date('2026-01-01T10:00:00Z').getTime();
  it('conta desde o início e desconta pausas', () => {
    const o = { iniciado_em: '2026-01-01T10:00:00Z', encerrado_em: null, pausado_em: null, pausa_total_seg: 600 };
    expect(tempoTrabalhadoSeg(o, t0 + 3600_000)).toBe(3000);
  });
  it('durante pausa o contador não anda', () => {
    const o = { iniciado_em: '2026-01-01T10:00:00Z', encerrado_em: null, pausado_em: '2026-01-01T10:30:00Z', pausa_total_seg: 0 };
    expect(tempoTrabalhadoSeg(o, t0 + 1800_000)).toBe(1800);
    expect(tempoTrabalhadoSeg(o, t0 + 3600_000)).toBe(1800);
  });
  it('encerrado usa o término e ignora o relógio atual', () => {
    const o = { iniciado_em: '2026-01-01T10:00:00Z', encerrado_em: '2026-01-01T11:30:00Z', pausado_em: null, pausa_total_seg: 1800 };
    expect(tempoTrabalhadoSeg(o, t0 + 99999999)).toBe(3600);
  });
  it('sem início = 0', () => { expect(tempoTrabalhadoSeg({ iniciado_em: null, encerrado_em: null, pausado_em: null, pausa_total_seg: 0 }, t0)).toBe(0); });
  it('formata', () => { expect(formatDuracao(3725)).toBe('01:02:05'); expect(formatDuracaoCurta(3725)).toBe('1 h 2 min'); expect(formatDuracaoCurta(540)).toBe('9 min'); });
});
