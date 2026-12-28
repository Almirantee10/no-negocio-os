import { describe, it, expect } from 'vitest';
import { situacaoOrcamento, bloqueiaExecucao, totalItens, diferencaRevisao } from '../../src/lib/orcamentoEtapa';
import { topicosDisponiveis } from '../../src/lib/topicos';

describe('etapa de orçamento', () => {
  it('mapeia os status do orçamento para as 5 situações', () => {
    expect(situacaoOrcamento(null, false)).toBe('nao_gerado');
    expect(situacaoOrcamento({ status: 'rascunho' }, false)).toBe('elaboracao');
    expect(situacaoOrcamento({ status: 'enviado' }, false)).toBe('aguardando');
    expect(situacaoOrcamento({ status: 'visualizado' }, false)).toBe('aguardando');
    expect(situacaoOrcamento({ status: 'aprovado' }, false)).toBe('aprovado');
    expect(situacaoOrcamento({ status: 'recusado' }, false)).toBe('reprovado');
  });
  it('dispensa libera a execução, mas aprovado continua aprovado', () => {
    expect(situacaoOrcamento(null, true)).toBe('dispensado');
    expect(situacaoOrcamento({ status: 'enviado' }, true)).toBe('dispensado');
    expect(situacaoOrcamento({ status: 'aprovado' }, true)).toBe('aprovado');
  });
  it('só bloqueia a execução enquanto aguarda aprovação', () => {
    expect(bloqueiaExecucao('aguardando')).toBe(true);
    for (const s of ['nao_gerado', 'elaboracao', 'aprovado', 'reprovado', 'dispensado'] as const) expect(bloqueiaExecucao(s)).toBe(false);
  });
  it('total considera desconto e nunca fica negativo', () => {
    expect(totalItens([{ tipo: 'servico', descricao: 'a', qtd: 2, valor_unit: 50 }], 30)).toBe(70);
    expect(totalItens([{ tipo: 'servico', descricao: 'a', qtd: 1, valor_unit: 10 }], 30)).toBe(0);
  });
  it('revisão mostra itens novos, removidos e diferença', () => {
    const a = [{ tipo: 'servico', descricao: 'Troca de tela', qtd: 1, valor_unit: 200 }];
    const b = [...a, { tipo: 'peca', descricao: 'Bateria', qtd: 1, valor_unit: 80 }];
    const r = diferencaRevisao(a, b);
    expect(r.novos.map((i) => i.descricao)).toEqual(['Bateria']); expect(r.removidos).toEqual([]);
    expect(r.anterior).toBe(200); expect(r.novo).toBe(280); expect(r.diferenca).toBe(80);
  });
  it('assistência interna: orçamento depois de peças e antes de fotos; outras modalidades não mudam', () => {
    const ids = (c: any) => topicosDisponiveis(c).map((t) => t.id);
    const i = ids({ tipoNegocio: 'interna' });
    expect(i.indexOf('diagnostico')).toBeLessThan(i.indexOf('servicos')); expect(i.indexOf('servicos')).toBeLessThan(i.indexOf('pecas')); expect(i.indexOf('orcamento')).toBe(i.indexOf('pecas') + 1); expect(i.indexOf('fotos')).toBe(i.indexOf('orcamento') + 1);
    expect(ids({ tipoNegocio: 'agro', modalidade: 'valor_fechado' })).not.toContain('orcamento');
    expect(ids({ tipoNegocio: 'urbano', modalidade: 'valor_fechado' })).not.toContain('orcamento');
  });
});
