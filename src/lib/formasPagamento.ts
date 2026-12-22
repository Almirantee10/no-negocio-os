// Formas de pagamento aceitas pela empresa (null = todas). Mantém a forma já usada mesmo que tenha sido desativada depois.
export function formasAtivas(todas: [string, string][], escolhidas: string[] | null | undefined, atual?: string | null): [string, string][] {
  if (!escolhidas || escolhidas.length === 0) return todas;
  return todas.filter(([id]) => escolhidas.includes(id) || id === atual);
}
export function alternarForma(todas: string[], atuais: string[] | null | undefined, id: string): string[] | { erro: string } {
  const base = atuais && atuais.length ? atuais : todas;
  const nova = base.includes(id) ? base.filter((x) => x !== id) : [...base, id];
  return nova.length ? todas.filter((x) => nova.includes(x)) : { erro: 'Mantenha pelo menos uma forma de pagamento.' };
}
