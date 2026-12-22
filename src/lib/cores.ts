export const hexValido = (v: string | null | undefined): v is string => !!v && /^#[0-9A-Fa-f]{6}$/.test(v);
// Texto sobre a cor da marca: branco ou quase-preto, conforme a luminância (WCAG).
export function corSobre(hex: string): string {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const L = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  return L > 0.4 ? '#0A0A0A' : '#FFFFFF';
}
export const PALETA_MARCA = ['#15803D', '#2563EB', '#DC2626', '#EA580C', '#7C3AED', '#0891B2', '#DB2777', '#111827'];

