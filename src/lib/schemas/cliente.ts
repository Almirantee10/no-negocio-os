import { z } from 'zod';
import { contatosSchema } from './contatos';
import { cnpjValido, cpfValido, soDigitos } from './empresa';

const t = z.string().trim();
const vazioNull = (s?: string) => (s && s.length ? s : null);
const fone = t.optional().transform((v) => vazioNull(v ? soDigitos(v) : undefined)).refine((v) => v === null || (v.length >= 10 && v.length <= 13), 'Telefone inválido');

export const clienteSchema = z.object({
  nome: t.min(1, 'Informe o nome do cliente'),
  doc: t.optional().transform((v) => vazioNull(v ? soDigitos(v) : undefined)).refine((v) => v === null || cpfValido(v) || cnpjValido(v), 'CPF ou CNPJ inválido'),
  whatsapp: fone,
  contatos: contatosSchema.optional().transform((v) => v ?? []),
  email: t.optional().transform((v) => vazioNull(v)).refine((v) => v === null || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'E-mail inválido'),
  contato: t.optional().transform((v) => vazioNull(v)),
  obs: t.optional().transform((v) => vazioNull(v)),
});
export type ClienteInput = z.input<typeof clienteSchema>;
export type ClienteData = z.output<typeof clienteSchema>;

export const equipamentoSchema = z.object({
  nome: t.min(1, 'Informe o nome do equipamento'),
  categoria: t.optional().transform((v) => vazioNull(v)),
  marca: t.optional().transform((v) => vazioNull(v)),
  modelo: t.optional().transform((v) => vazioNull(v)),
  serie: t.optional().transform((v) => vazioNull(v)),
  ano_fabricacao: z.union([z.literal(''), z.coerce.number().int().min(1950).max(new Date().getFullYear() + 1)]).optional().transform((v) => (v === '' || v === undefined ? null : v)),
  local_instalacao: t.optional().transform((v) => vazioNull(v)),
  obs: t.optional().transform((v) => vazioNull(v)),
});
export type EquipamentoInput = z.input<typeof equipamentoSchema>;

export function whatsappLink(numero: string, mensagem?: string): string {
  const d = soDigitos(numero);
  const n = d.startsWith('55') && d.length >= 12 ? d : '55' + d;
  return `https://wa.me/${n}` + (mensagem ? `?text=${encodeURIComponent(mensagem)}` : '');
}
