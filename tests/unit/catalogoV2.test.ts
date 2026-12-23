import { describe, expect, it } from 'vitest';
import { CATALOGO_V2 } from '../../src/lib/catalogoV2';

describe('catálogo padrão v2 (3 categorias principais)', () => {
  it('tem exatamente Agrícola, Celulares e Eletrodomésticos', () => expect(CATALOGO_V2.map((c) => c.nome)).toEqual(['Agrícola', 'Celulares', 'Eletrodomésticos']));
  for (const c of CATALOGO_V2) {
    it(`${c.nome}: todo vínculo aponta para um registro existente da própria categoria`, () => {
      const tipos = new Set(c.tipos); const at = new Set(c.atendimentos.map((a) => a.nome));
      const ruins: string[] = [];
      for (const m of c.marcas) for (const t of m.tipos ?? []) if (!tipos.has(t)) ruins.push(`marca ${m.nome}→${t}`);
      for (const a of c.atendimentos) for (const t of a.tipos ?? []) if (!tipos.has(t)) ruins.push(`atend ${a.nome}→${t}`);
      for (const s of c.servicos) { for (const t of s.tipos) if (!tipos.has(t)) ruins.push(`serv ${s.nome}→${t}`); for (const a of s.atend) if (!at.has(a)) ruins.push(`serv ${s.nome}⇒${a}`); }
      for (const a of c.acessorios) for (const t of a.tipos ?? []) if (!tipos.has(t)) ruins.push(`acess ${a.nome}→${t}`);
      for (const t of Object.keys(c.checklists)) if (!tipos.has(t)) ruins.push(`checklist ${t}`);
      expect(ruins).toEqual([]);
    });
    it(`${c.nome}: cada tipo tem marca, atendimento, serviço, acessório e checklist de entrada`, () => {
      const faltas: string[] = [];
      for (const t of c.tipos) {
        if (!c.marcas.some((m) => !m.tipos || m.tipos.includes(t))) faltas.push(`${t}: marca`);
        if (!c.atendimentos.some((a) => !a.tipos || a.tipos.includes(t))) faltas.push(`${t}: atendimento`);
        if (!c.servicos.some((s) => s.tipos.includes(t))) faltas.push(`${t}: serviço`);
        if (!c.acessorios.some((a) => !a.tipos || a.tipos.includes(t))) faltas.push(`${t}: acessório`);
        if (!c.checklists[t]?.entrada?.length || !c.checklists[t]?.diagnostico?.length || !c.checklists[t]?.qualidade?.length) faltas.push(`${t}: checklist`);
      }
      expect(faltas).toEqual([]);
    });
    it(`${c.nome}: serviço só aparece para equipamento que tem o atendimento correspondente`, () => {
      const ruins: string[] = [];
      for (const s of c.servicos) for (const t of s.tipos) if (!s.atend.some((n) => { const a = c.atendimentos.find((x) => x.nome === n); return a && (!a.tipos || a.tipos.includes(t)); })) ruins.push(`${s.nome}/${t}`);
      expect(ruins).toEqual([]);
    });
  }
});
