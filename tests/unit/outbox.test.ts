import { describe, it, expect, vi, beforeEach } from 'vitest';
const apagou: string[] = [];
vi.mock('../../src/lib/blobStore', () => ({ apagarBlob: async (id: string) => { apagou.push(id); } }));
let arq: string | null = null;
vi.mock('../../src/lib/offlineCache', () => ({ lerArquivo: async () => arq, gravarArquivo: async (_n: string, t: string) => { arq = t; } }));
import { carregarFila, enfileirar, processarFila, lerFila, ehErroRede } from '../../src/lib/outbox';

describe('fila de envio off-line', () => {
  beforeEach(async () => { arq = null; await carregarFila('u1'); });
  it('envia em ordem e esvazia a fila', async () => {
    await enfileirar('os.criar', 'a', { n: 1 }, 'x'); await enfileirar('os.status', 'a', { n: 2 }, 'y');
    const ordem: number[] = []; const n = await processarFila(async (i) => { ordem.push(i.payload.n); });
    expect(n).toBe(2); expect(ordem).toEqual([1, 2]); expect(lerFila()).toHaveLength(0);
  });
  it('sem conexão mantém tudo na fila, sem perder nem marcar erro', async () => {
    await enfileirar('os.criar', 'a', {}, 'x');
    await processarFila(async () => { const e: any = new Error('x'); e.rede = true; throw e; });
    expect(lerFila()).toHaveLength(1); expect(lerFila()[0].estado).toBe('pendente');
  });
  it('erro de regra marca o item e segura os seguintes da mesma O.S., mas não de outras', async () => {
    await enfileirar('os.criar', 'a', { n: 1 }, 'x'); await enfileirar('os.status', 'a', { n: 2 }, 'y'); await enfileirar('os.criar', 'b', { n: 3 }, 'z');
    const vistos: number[] = []; await processarFila(async (i) => { vistos.push(i.payload.n); if (i.payload.n === 1) throw Object.assign(new Error('recusada'), { code: '42501' }); });
    expect(vistos).toEqual([1, 3]); expect(lerFila().map((x) => x.estado)).toEqual(['erro', 'pendente']);
  });
  it('a fila sobrevive a reabrir o app e é só do mesmo usuário', async () => {
    await enfileirar('os.criar', 'a', {}, 'x'); await carregarFila('u1'); expect(lerFila()).toHaveLength(1);
    await carregarFila('u2'); expect(lerFila()).toHaveLength(0);
  });
  it('classifica erro de rede x erro do servidor', () => {
    expect(ehErroRede({ message: 'TypeError: Failed to fetch' })).toBe(true);
    expect(ehErroRede({ code: '23505', message: 'duplicate' })).toBe(false);
  });
});

describe('arquivos pendentes', () => {
  it('descartar um anexo apaga o arquivo guardado no aparelho', async () => {
    await carregarFila('u1'); await enfileirar('os.midia', 'a', { blobId: 'b1' }, 'foto');
    const { descartar } = await import('../../src/lib/outbox'); await descartar(lerFila()[0].id);
    expect(apagou).toContain('b1'); expect(lerFila()).toHaveLength(0);
  });
});

describe('conflitos', () => {
  it('conflito segura o item e as alterações seguintes da mesma O.S.; "enviar mesmo assim" libera', async () => {
    await carregarFila('u1'); await enfileirar('os.atualizar', 'a', { n: 1 }, 'x', '2026-01-01T00:00:00Z'); await enfileirar('os.status', 'a', { n: 2 }, 'y', '2026-01-01T00:00:00Z');
    await processarFila(async (i) => { if (i.payload.n === 1) throw Object.assign(new Error('mudou'), { code: 'conflito' }); });
    expect(lerFila().map((x) => x.estado)).toEqual(['conflito', 'pendente']);
    const { enviarMesmoAssim } = await import('../../src/lib/outbox'); await enviarMesmoAssim(lerFila()[0].id);
    const vistos: number[] = []; await processarFila(async (i) => { vistos.push(i.payload.n); });
    expect(vistos).toEqual([1, 2]); expect(lerFila()).toHaveLength(0);
  });
  it('após enviar um item, a base dos seguintes é atualizada (não gera falso conflito)', async () => {
    await carregarFila('u1'); await enfileirar('os.atualizar', 'a', { n: 1 }, 'x', 'T0'); await enfileirar('os.itens', 'a', { n: 2 }, 'y', 'T0');
    const bases: (string | null | undefined)[] = []; await processarFila(async (i) => { bases.push(i.base); return 'T1'; });
    expect(bases).toEqual(['T0', 'T1']);
  });
});
