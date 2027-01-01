import { describe, expect, it } from 'vitest';
import { idsCartao, perfilPainel, segmentoDe } from '../../src/lib/painelSegmento';

const ids = (op: any) => { const r = idsCartao({ oficina: !!op.oficina, horas: op.horas, km: op.km }); return { p: r.principais.filter((i) => i !== 'valor_total' || op.financeiro), e: r.extras.filter((i) => i !== 'recebido' || op.financeiro) }; };

describe('painel por segmento', () => {
  it('segmento', () => { expect(segmentoDe(['interna'])).toBe('interna'); expect(segmentoDe(['agro', 'urbano'])).toBe('misto'); });
  it('agro: horas e KM', () => {
    const p = perfilPainel(['agro']); expect(p.rec.horas && p.rec.km).toBe(true); expect(p.agenda).toBe(true); expect(p.oficina).toBe(false);
    expect(ids({ financeiro: true, horas: true, km: true })).toEqual({ p: ['finalizadas', 'horas', 'valor_total'], e: ['responsavel', 'atrasadas', 'km', 'recebido'] });
  });
  it('agro nunca esconde horas/KM por falta de dados', () => { const p = perfilPainel(['agro'], { horasKmComDados: false }); expect(p.rec.horas && p.rec.km).toBe(true); });
  it('urbano só valor fechado (sem horas/KM no período): esconde horas e KM', () => {
    const p = perfilPainel(['urbano'], { horasKmComDados: false }); expect(p.rec.horas).toBe(false); expect(p.rec.km).toBe(false); expect(p.cartaoPrincipais).toEqual(['finalizadas', 'em_andamento', 'valor_total']);
  });
  it('urbano com horas registradas mostra horas e KM', () => { const p = perfilPainel(['urbano'], { horasKmComDados: true }); expect(p.rec.horas && p.rec.km).toBe(true); });
  it('assistência: nada de horas/KM/deslocamento; cartão com equipamentos em atendimento', () => {
    const p = perfilPainel(['interna'], { horasKmComDados: true }); expect(p.rec.horas || p.rec.km || p.rec.deslocamento).toBe(false); expect(p.agenda).toBe(false); expect(p.oficina).toBe(true);
    expect(p.cartaoPrincipais).toEqual(['finalizadas', 'em_andamento', 'valor_total']); expect(p.cartaoExtras).not.toContain('km'); expect(p.cartaoExtras).toContain('aguardando_aprovacao');
    expect(ids({ financeiro: true, horas: false, km: false, oficina: true }).p).toEqual(['finalizadas', 'em_andamento', 'valor_total']);
    expect(p.comparativos).toEqual(['em_andamento']); expect(p.rotulos.recebidasXEntregues).toEqual(['Recebidos', 'Entregues']);
  });
  it('sem permissão financeira: cartão sem valores', () => { expect(ids({ financeiro: false, horas: false, km: false, oficina: true })).toEqual({ p: ['finalizadas', 'em_andamento'], e: ['responsavel', 'atrasadas', 'aguardando_aprovacao'] }); });
  it('empresa mista vê horas e KM do segmento externo', () => { const p = perfilPainel(['interna', 'agro']); expect(p.rec.horas && p.rec.km).toBe(true); expect(p.oficina).toBe(false); });
  it('idsCartao é a fonte única', () => { expect(idsCartao({ oficina: false, horas: true, km: false }).principais).toContain('horas'); });
  it('análises por segmento', () => {
    expect(perfilPainel(['interna']).analise).toEqual({ tempos: true, orcamentos: true, servicos: true, equipamentos: true, porTipo: false });
    expect(perfilPainel(['agro']).analise).toEqual({ tempos: false, orcamentos: false, servicos: false, equipamentos: true, porTipo: true });
    expect(perfilPainel(['urbano']).analise).toMatchObject({ tempos: false, orcamentos: true, servicos: true, equipamentos: false, porTipo: true });
  });
});

import { htmlDeCsv, lerCsv, paraCsv } from '../../src/lib/csv';
describe('exportação PDF a partir do CSV', () => {
  it('o PDF usa exatamente os mesmos valores do Excel (ida e volta)', () => {
    const csv = paraCsv(['O.S.', 'Cliente', 'Total'], [[1, 'Ana; "Lda"', 12.5], [2, 'João', 0]]);
    expect(lerCsv(csv)).toEqual([['O.S.', 'Cliente', 'Total'], ['1', 'Ana; "Lda"', '12,5'], ['2', 'João', '0']]);
    const h = htmlDeCsv('Teste', csv, 'Período: mês', 'Empresa'); expect(h).toContain('12,5'); expect(h).toContain('2 registro(s)'); expect(h).not.toContain('KM');
  });
});
