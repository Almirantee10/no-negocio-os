import { describe, expect, it } from 'vitest';
import { descreverEtapa, mensagemAcompanhamento, ETAPAS_ACOMP } from '../../src/lib/acompanhamento';
describe('acompanhamento do aparelho', () => {
  it('descreve cada etapa em ordem', () => { expect(descreverEtapa('recebido').indice).toBe(0); expect(descreverEtapa('entregue').indice).toBe(ETAPAS_ACOMP.length - 1); expect(descreverEtapa('pronto').rotulo).toBe('Pronto para retirada'); });
  it('sem reparo e cancelada não entram na linha do tempo', () => { expect(descreverEtapa('sem_reparo').indice).toBe(-1); expect(descreverEtapa('sem_reparo').rotulo).toMatch(/sem reparo/); expect(descreverEtapa('cancelada').indice).toBe(-1); });
  it('etapa desconhecida não quebra', () => expect(descreverEtapa('xyz').rotulo).toBe('Em andamento'));
  it('mensagem usa só o primeiro nome e o link', () => { const m = mensagemAcompanhamento({ cliente: 'Maria da Silva', empresa: 'Fix Cel', numero: 12, link: 'https://x/a/abc' }); expect(m).toContain('Olá, Maria!'); expect(m).toContain('#12'); expect(m).toContain('https://x/a/abc'); expect(m).not.toContain('Silva'); });
});
