import { z } from 'zod';

export type ContatoExtra = { rotulo: string; numero: string };

const digitos = (s: string) => s.replace(/\D/g, '');

// Linhas totalmente vazias são descartadas; linha preenchida precisa de número válido (10–13 dígitos).
export const contatosSchema = z
  .array(z.object({ rotulo: z.string().optional(), numero: z.string().optional() }))
  .max(10, 'No máximo 10 contatos')
  .transform((l) => l.filter((c) => (c.rotulo ?? '').trim() || (c.numero ?? '').trim()))
  .superRefine((l, ctx) => {
    l.forEach((c, i) => {
      const n = digitos(c.numero ?? '');
      if (n.length < 10 || n.length > 13) ctx.addIssue({ code: 'custom', path: [i, 'numero'], message: n ? 'Telefone inválido' : 'Informe o número' });
      if ((c.rotulo ?? '').trim().length > 40) ctx.addIssue({ code: 'custom', path: [i, 'rotulo'], message: 'Nome muito longo (máx. 40)' });
    });
  })
  .transform((l): ContatoExtra[] => l.map((c) => ({ rotulo: (c.rotulo ?? '').trim(), numero: digitos(c.numero ?? '') })));
