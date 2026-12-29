export type Palette = {
  bg: string; fg: string; muted: string; primary: string; onPrimary: string;
  card: string; border: string; danger: string;
  /** true no tema claro. Use no lugar de comparar `bg` com uma cor fixa. */
  claro: boolean;
  /** Fundo de campos de preenchimento (neutro, um tom acima/abaixo do cartão). */
  campo: string;
  /** Borda de campos de formulário (contraste ≥ 3:1 com o fundo do campo). */
  bordaCampo: string;
  /** Verde Premium: botões principais e áreas de destaque. */
  premium: string;
};

export const theme: { light: Palette; dark: Palette } = {
  light: {
    bg: '#F5F6F5', fg: '#18251D', muted: '#65736B', primary: '#166534', onPrimary: '#FFFFFF',
    card: '#FFFFFF', border: '#E0E5E1', danger: '#B91C1C', claro: true, campo: '#FFFFFF', bordaCampo: '#7A8A80', premium: '#143D2C',
  },
  dark: {
    bg: '#14251C', fg: '#EEF3EF', muted: '#A4B5AA', primary: '#4ADE80', onPrimary: '#052E16',
    card: '#1B3024', border: '#2C4636', danger: '#F87171', claro: false, campo: '#20372A', bordaCampo: '#6F8F7C', premium: '#143D2C',
  },
};

export const MARCA = { nome: 'NO NEGÓCIO O.S.', slogan: 'Seu serviço organizado, seu negócio no controle.' };

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function matiz(hex: string): number {
  const [r, g, b] = rgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  if (d === 0) return 0;
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  return h < 0 ? h + 360 : h;
}

function luminancia(hex: string): number {
  const [r, g, b] = rgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contraste(a: string, b: string): number {
  const [l1, l2] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}
