import { describe, expect, it } from 'vitest';
import { itensIniciais, podeAprovar, resumoQ } from '../../src/lib/qualidade';
describe('qualidade', () => {
  it('itens iniciais pendentes por tipo, com padrão "Outro"', () => { expect(itensIniciais('Celular').every((i) => i.estado === 'pendente')).toBe(true); expect(itensIniciais('Inexistente').length).toBeGreaterThan(0); });
  it('não aprova com pendente ou falha', () => {
    const it = itensIniciais('Outro'); expect(podeAprovar(it)).toMatch(/Faltam/);
    it[0].estado = 'falha'; expect(podeAprovar(it)).toMatch(/falharam/);
  });
  it('aprova quando tudo ok ou não se aplica', () => { const it = itensIniciais('Outro').map((i, k) => ({ ...i, estado: k ? ('nao_se_aplica' as const) : ('ok' as const) })); expect(podeAprovar(it)).toBeNull(); expect(resumoQ(it).ok).toBe(1); });
  it('lista vazia não aprova', () => expect(podeAprovar([])).toMatch(/vazio/));
});
