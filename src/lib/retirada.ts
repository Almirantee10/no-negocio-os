// Textos da entrega/retirada da assistência (funções puras).
export function mensagemPronto(p: { cliente: string; empresa?: string | null; numero: number; saldo?: number; valorFmt?: string }): string {
  const nome = p.cliente.trim().split(/\s+/)[0] || 'tudo bem';
  const base = `Olá, ${nome}! Seu aparelho (O.S. #${p.numero}) está pronto para retirada${p.empresa ? ` na ${p.empresa}` : ''}.`;
  return p.saldo && p.saldo > 0 && p.valorFmt ? `${base} Valor a pagar na retirada: ${p.valorFmt}.` : base;
}
export function validarRetirada(f: { nome: string; conferido: boolean }): string | null {
  if (f.nome.trim().length < 2) return 'Informe quem está retirando o aparelho.';
  if (!f.conferido) return 'Confirme que o cliente conferiu o aparelho.';
  return null;
}
