import { describe, expect, it } from 'vitest';
import { ETAPAS, PERIODOS_RAPIDOS, alertasDe, contar, dataParaFim, diasCalendario, etapaAuto, etapaDe, filtrarLinhas, kpisComerciais, linkWhatsapp, ordenar, paginar, paraCsv, relativo, statusAcesso, statusCobranca, totalPaginas, validadeEm, COLUNAS, type Linha } from '../../src/lib/admin';
const AGORA = new Date('2026-12-22T15:00:00-03:00');
const dia = (n: number) => new Date(AGORA.getTime() + n * 86400000).toISOString();
const L = (o: Partial<Linha>): Linha => ({ id: 'x', codigo: 1, nome: 'Empresa', criado_em: dia(-20), status: 'em_teste', acesso: 'total', segmento: ['urbano'], ...o });
describe('painel admin: filtros e indicadores', () => {
  const rows = [
    L({ id: 'a', codigo: 1, nome: 'Frio Bom', proprietario: 'Carlos Silva', whatsapp: '(63) 99900-0001', status: 'em_teste', trial_fim: dia(2), criado_em: dia(-5), uf: 'TO', valor_efetivo: 99.99 }),
    L({ id: 'b', codigo: 2, nome: 'MS Refrigeração', status: 'ativa', contratada_em: dia(-40), proximo_vencimento: dia(5), uf: 'GO', segmento: ['urbano', 'agro'] }),
    L({ id: 'c', codigo: 3, nome: 'RS Assistência', status: 'teste_expirado', trial_fim: dia(-3), acesso: 'leitura', segmento: ['interna'] }),
    L({ id: 'd', codigo: 4, nome: 'JO Serviços', status: 'em_teste', trial_fim: AGORA.toISOString(), criado_em: dia(0) }),
    L({ id: 'e', codigo: 5, nome: 'PL Mecânica', status: 'vencida', contratada_em: dia(-90), proximo_vencimento: dia(-5), acesso: 'leitura', segmento: ['agro'] }),
    L({ id: 'f', codigo: 6, nome: 'Parceiro', status: 'cortesia', acesso_ate: dia(4) }),
  ];
  it('busca por nome, proprietário, telefone e código; ignora acentos', () => {
    expect(filtrarLinhas(rows, { busca: 'carlos' }, AGORA).map((l) => l.id)).toEqual(['a']); expect(filtrarLinhas(rows, { busca: 'refrigeracao' }, AGORA).map((l) => l.id)).toEqual(['b']);
    expect(filtrarLinhas(rows, { busca: '63 99900-0001' }, AGORA).map((l) => l.id)).toEqual(['a']); expect(filtrarLinhas(rows, { busca: '3' }, AGORA).map((l) => l.id)).toEqual(['c']);
  });
  it('presets de teste e assinatura', () => {
    const ids = (p: string) => filtrarLinhas(rows, { preset: p }, AGORA).map((l) => l.id);
    expect(ids('em_teste')).toEqual(['a', 'd']); expect(ids('teste_3d')).toEqual(['a', 'd']); expect(ids('teste_hoje')).toEqual(['d']); expect(ids('expirados')).toEqual(['c']);
    expect(ids('ativos')).toEqual(['b']); expect(ids('vence_7')).toEqual(['b']); expect(ids('vencidas')).toEqual(['e']); expect(ids('cortesias')).toEqual(['f']); expect(ids('cortesia_fim')).toEqual(['f']); expect(ids('convertidos')).toEqual(['b', 'e']);
  });
  it('filtros por segmento, estado e acesso', () => {
    expect(filtrarLinhas(rows, { segmento: 'agro' }, AGORA).map((l) => l.id)).toEqual(['b', 'e']); expect(filtrarLinhas(rows, { uf: 'GO' }, AGORA).map((l) => l.id)).toEqual(['b']); expect(filtrarLinhas(rows, { acesso: 'leitura' }, AGORA).map((l) => l.id)).toEqual(['c', 'e']);
  });
  it('indicadores comerciais', () => {
    const k = kpisComerciais(rows, AGORA);
    expect(k).toMatchObject({ total: 6, em_teste: 2, teste_hoje: 1, teste_3d: 2, expirados: 1, ativos: 1, vencendo: 1, inadimplentes: 1, cortesias: 1, hoje: 1 });
    expect(k.conversao_pct).toBe(50); expect(k.cancelamento_pct).toBe(0);
  });
  it('alertas apontam para as listas certas', () => {
    const a = Object.fromEntries(alertasDe(rows, AGORA).map((x) => [x.id, x.n])); expect(a.teste_hoje).toBe(1); expect(a.vencidas).toBe(1); expect(a.aguardando_contato).toBe(3); expect(a.cortesia_fim).toBe(1);
  });
  it('vencimento relativo e status separados (cobrança x acesso)', () => {
    expect(relativo(rows[0], AGORA)).toEqual({ texto: '2 dias', tom: 'aviso' }); expect(relativo(rows[3], AGORA)).toEqual({ texto: 'Hoje', tom: 'aviso' }); expect(relativo(rows[2], AGORA)).toEqual({ texto: '3 dias atrás', tom: 'erro' });
    expect(statusCobranca(rows[5])).toBe('Sem cobrança (liberado)'); expect(statusAcesso(rows[5])).toBe('Liberado'); expect(statusAcesso(rows[4])).toBe('Somente leitura'); expect(diasCalendario(dia(1), AGORA)).toBe(1);
  });
  it('ordenação, paginação e contagens', () => {
    expect(ordenar(rows, (l) => l.nome).map((l) => l.id)[0]).toBe('a'); expect(ordenar(rows, (l) => l.codigo, true)[0].id).toBe('f');
    expect(paginar(rows, 2, 4).length).toBe(2); expect(totalPaginas(51, 25)).toBe(3); expect(contar(rows, (l) => l.segmento)[0]).toEqual(['urbano', 4]);
  });
  it('kanban comercial sugere etapa sem mexer no financeiro', () => {
    expect(etapaAuto(rows[3], AGORA)).toBe('novo_cadastro'); expect(etapaAuto(rows[1], AGORA)).toBe('proximo_vencimento'); expect(etapaAuto(rows[2], AGORA)).toBe('teste_expirado');
    expect(etapaDe(L({ etapa: 'recuperacao', status: 'teste_expirado' }), AGORA)).toBe('recuperacao'); expect(etapaDe(L({ etapa: 'invalida' }), AGORA)).toBeTruthy(); expect(ETAPAS).toHaveLength(10);
  });
  it('períodos rápidos, datas e exportação CSV', () => {
    expect(PERIODOS_RAPIDOS.map((p) => p.dias)).toEqual([7, 15, 30, 60, 90, 180, 365, null]); expect(validadeEm(null)).toBeNull(); expect(validadeEm(7, AGORA)!.slice(0, 10) >= AGORA.toISOString().slice(0, 10)).toBe(true);
    expect(dataParaFim('2027-01-31')).toContain('2027-02-01'); expect(dataParaFim('31/01/2027')).toBeNull();
    const csv = paraCsv([rows[0]], COLUNAS.filter((c) => ['nome', 'status', 'mensalidade'].includes(c.id))); expect(csv.startsWith('\uFEFFEmpresa;Mensalidade;Status')).toBe(true); expect(csv).toContain('Frio Bom;99,99;Em teste gratuito');
    expect(paraCsv([L({ nome: 'A;"B"' })], COLUNAS.filter((c) => c.id === 'nome'))).toContain('"A;""B"""'); expect(linkWhatsapp('(63) 99900-0001', 'Olá')).toBe('https://wa.me/5563999000001?text=Ol%C3%A1'); expect(linkWhatsapp('123')).toBeNull();
  });
});

import { serieCadastros } from '../../src/lib/admin';
describe('serieCadastros', () => {
  it('acumula por mês', () => {
    const s = serieCadastros([{ criado_em: '2026-10-05T10:00:00Z' }, { criado_em: '2026-12-01T10:00:00Z' }, { criado_em: '2026-12-20T10:00:00Z' }], new Date('2026-12-22T00:00:00Z'), 3);
    expect(s.map((x) => x.mes)).toEqual(['2026-10', '2026-11', '2026-12']); expect(s.map((x) => x.acumulado)).toEqual([1, 1, 3]);
  });
});
