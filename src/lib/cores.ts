export const hexValido = (v: string | null | undefined): v is string => !!v && /^#[0-9A-Fa-f]{6}$/.test(v);
const lin = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
export function luminanciaDe(hex: string): number { const c = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
// Razão de contraste WCAG entre duas cores #RRGGBB (1 a 21).
export function razaoContraste(a: string, b: string): number { const [x, y] = [luminanciaDe(a), luminanciaDe(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); }
// Texto sobre uma cor de fundo: o de MAIOR contraste entre branco e quase-preto (nunca fica abaixo de ~4,6:1).
export function corSobre(hex: string): string { return razaoContraste(hex, '#FFFFFF') >= razaoContraste(hex, '#000000') ? '#FFFFFF' : '#000000'; }
const mistura = (hex: string, alvo: number, t: number) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - t) + alvo * t).toString(16).padStart(2, '0')).join('').toUpperCase();
// Ajusta `cor` (clareando ou escurecendo, conforme o fundo) até atingir o contraste mínimo contra `fundo`. Mantém a matiz da marca.
export function corLegivel(cor: string, fundo: string, minimo = 4.5): string {
  if (razaoContraste(cor, fundo) >= minimo) return cor;
  const alvo = luminanciaDe(fundo) > 0.18 ? 0 : 255; // fundo claro -> escurece; fundo escuro -> clareia
  for (let t = 0.05; t <= 1.0001; t += 0.05) { const c = mistura(cor, alvo, t); if (razaoContraste(c, fundo) >= minimo) return c; }
  return alvo === 0 ? '#000000' : '#FFFFFF';
}
export const PALETA_MARCA = ['#15803D', '#2563EB', '#DC2626', '#EA580C', '#7C3AED', '#0891B2', '#DB2777', '#111827'];

