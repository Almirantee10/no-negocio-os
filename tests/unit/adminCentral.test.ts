import { describe, expect, it } from 'vitest';
import { bytes, classificarSaude, eventoRotulo, pctImplantacao } from '../../src/lib/adminCentral';

const dias = (n: number) => new Date(Date.now() - n * 86400000).toISOString();
const L = (o: any) => ({ id: 'a', nome: 'X', status: 'ativa', acesso: 'total', criado_em: dias(200), ...o });
const ET = [true, true, true, true, true, true, true, true, true, true];
describe('central administrativa', () => {
  it('percentual de implantação', () => { expect(pctImplantacao([true, true, true, true, true, false, false, false, false, false])).toBe(50); expect(pctImplantacao(ET)).toBe(100); });
  it('classifica a saúde do cliente com motivos', () => {
    expect(classificarSaude(L({ criado_em: dias(3) }) as any, [true, true, true, true, true, true, false, false, false, false]).saude).toBe('Em implantação');
    expect(classificarSaude(L({ ultimo_acesso: null }) as any, ET).saude).toBe('Inativo');
    expect(classificarSaude(L({ ultimo_acesso: dias(45), acoes_30d: 0 }) as any, ET).saude).toBe('Inativo');
    expect(classificarSaude(L({ ultimo_acesso: dias(20), acoes_30d: 40 }) as any, ET).saude).toBe('Em risco');
    expect(classificarSaude(L({ ultimo_acesso: dias(1), acoes_30d: 3 }) as any, ET).saude).toBe('Baixa utilização');
    const a = classificarSaude(L({ ultimo_acesso: dias(1), acoes_30d: 80 }) as any, ET); expect(a.saude).toBe('Ativo'); expect(a.motivos.length).toBe(1);
  });
  it('rótulos', () => { expect(eventoRotulo('ordens_servico', 'INSERT')).toBe('Ordem de serviço criado(a)'); expect(bytes(46364812)).toBe('44,2 MB'); });
});
