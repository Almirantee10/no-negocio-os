import { z } from 'zod';
import { contatosSchema } from './contatos';

export const soDigitos = (s: string) => s.replace(/\D/g, '');

export function cpfValido(v: string): boolean {
  const c = soDigitos(v);
  if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
  const dig = (n: number) => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(c[i]) * (n + 1 - i);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dig(9) === Number(c[9]) && dig(10) === Number(c[10]);
}

export function cnpjValido(v: string): boolean {
  const c = soDigitos(v);
  if (c.length !== 14 || /^(\d)\1+$/.test(c)) return false;
  const dig = (n: number) => {
    const pesos = n === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const soma = pesos.reduce((acc, p, i) => acc + p * Number(c[i]), 0);
    const r = soma % 11;
    return r < 2 ? 0 : 11 - r;
  };
  return dig(12) === Number(c[12]) && dig(13) === Number(c[13]);
}

const texto = z.string().trim();
const opcional = texto.optional().transform((v) => (v ? v : undefined));

export const empresaSchema = z
  .object({
    nome: texto.min(1, 'Informe o nome da empresa'),
    responsavel: texto.min(1, 'Informe o nome do responsável'),
    doc: opcional,
    whatsapp: opcional.transform((v) => (v ? soDigitos(v) : v)),
    email: opcional,
    segmento: opcional,
    qtd_funcionarios: z.coerce.number().int().min(0).optional(),
    chave_pix: opcional,
    contatos: contatosSchema.optional().transform((v) => v ?? []),
    garantia_padrao: opcional,
  })
  .superRefine((v, ctx) => {
    if (v.doc && !cpfValido(v.doc) && !cnpjValido(v.doc)) ctx.addIssue({ code: 'custom', path: ['doc'], message: 'CPF ou CNPJ inválido' });
    if (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) ctx.addIssue({ code: 'custom', path: ['email'], message: 'E-mail inválido' });
  })
  .transform((v) => {
    const doc = v.doc ? soDigitos(v.doc) : undefined;
    return { ...v, doc, doc_tipo: !doc ? 'nenhum' : doc.length === 11 ? 'cpf' : 'cnpj' } as typeof v & { doc_tipo: 'cpf' | 'cnpj' | 'nenhum' };
  });

export type EmpresaInput = z.input<typeof empresaSchema>;
export type EmpresaData = z.output<typeof empresaSchema>;
