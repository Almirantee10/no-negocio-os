// Faixas responsivas (largura da janela em px).
export type Faixa = 'mobile' | 'tablet' | 'desktop' | 'wide';
export const faixaDe = (w: number): Faixa => (w < 768 ? 'mobile' : w < 1024 ? 'tablet' : w < 1440 ? 'desktop' : 'wide');
export const ehDesktop = (w: number) => w >= 1024;
// Largura máxima do conteúdo por faixa (mobile preserva os 720 de antes).
export const larguraMaxima = (f: Faixa) => ({ mobile: 720, tablet: 960, desktop: 1320, wide: 1720 })[f];
// Quantidade de colunas de grade por faixa, para telas que opt-in.
export const colunasDe = (f: Faixa) => ({ mobile: 1, tablet: 2, desktop: 3, wide: 4 })[f];
