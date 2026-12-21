export type LinhaCsv = Record<string, string>;

export function parseCsv(texto: string): LinhaCsv[] {
  const t = texto.replace(/^\uFEFF/, '');
  const primeira = t.split(/\r?\n/)[0] ?? '';
  const sep = (primeira.match(/;/g)?.length ?? 0) >= (primeira.match(/,/g)?.length ?? 0) && primeira.includes(';') ? ';' : ',';
  const linhas: string[][] = [];
  let campo = '', linha: string[] = [], aspas = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (aspas) {
      if (c === '"' && t[i + 1] === '"') { campo += '"'; i++; } else if (c === '"') aspas = false; else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === sep) { linha.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; linha.push(campo); campo = ''; linhas.push(linha); linha = []; }
    else campo += c;
  }
  if (campo.length || linha.length) { linha.push(campo); linhas.push(linha); }
  const uteis = linhas.filter((l) => l.some((c) => c.trim() !== ''));
  if (!uteis.length) return [];
  const cab = uteis[0].map((c) => c.trim().toLowerCase());
  return uteis.slice(1).map((l) => Object.fromEntries(cab.map((k, i) => [k, (l[i] ?? '').trim()])));
}

export type ProdutoImport = { codigo: string | null; descricao: string; tipo: 'produto' | 'servico'; categoria: string | null; unidade: string; custo: number; venda: number; fornecedor: string | null; estoque_minimo: number };

function numero(v: string | undefined): number | null {
  if (v === undefined || v.trim() === '') return 0;
  const n = Number(v.trim().replace(/\./g, (m, off, s) => (s.includes(',') ? '' : m)).replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export function validarLinhasProduto(linhas: LinhaCsv[]) {
  const validos: ProdutoImport[] = []; const erros: { linha: number; motivo: string }[] = []; const vistos = new Set<string>();
  linhas.forEach((l, idx) => {
    const n = idx + 2; // linha 1 = cabecalho
    const descricao = (l.descricao ?? l['descrição'] ?? '').trim();
    if (!descricao) return void erros.push({ linha: n, motivo: 'Descrição obrigatória' });
    const venda = numero(l.venda ?? l['preço de venda'] ?? l.preco);
    if (venda === null) return void erros.push({ linha: n, motivo: 'Preço de venda inválido' });
    const custo = numero(l.custo);
    if (custo === null) return void erros.push({ linha: n, motivo: 'Preço de custo inválido' });
    const codigo = (l.codigo ?? l['código'] ?? '').trim() || null;
    if (codigo) { if (vistos.has(codigo)) return void erros.push({ linha: n, motivo: 'Código repetido no arquivo' }); vistos.add(codigo); }
    const tipoBruto = (l.tipo ?? '').toLowerCase();
    validos.push({ codigo, descricao, tipo: tipoBruto.startsWith('serv') ? 'servico' : 'produto', categoria: l.categoria?.trim() || null,
      unidade: l.unidade?.trim() || 'un', custo, venda, fornecedor: l.fornecedor?.trim() || null, estoque_minimo: numero(l.estoque_minimo) ?? 0 });
  });
  return { validos, erros };
}

export function margem(custo: number, venda: number): number {
  if (!venda) return 0;
  return Math.round(((venda - custo) / venda) * 10000) / 100;
}
