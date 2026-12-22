export type Palette = {
  bg: string; fg: string; muted: string; primary: string; onPrimary: string;
  card: string; border: string; danger: string;
};

export const theme: { light: Palette; dark: Palette } = {
  light: {
    bg: '#FFFFFF', fg: '#0A0A0A', muted: '#525252', primary: '#166534', onPrimary: '#FFFFFF',
    card: '#F4F4F5', border: '#D4D4D8', danger: '#B91C1C',
  },
  dark: {
    bg: '#0A0A0A', fg: '#FAFAFA', muted: '#A3A3A3', primary: '#22C55E', onPrimary: '#052E16',
    card: '#171717', border: '#2E2E2E', danger: '#F87171',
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
