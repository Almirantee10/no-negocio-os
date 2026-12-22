// Estilo central de botões: única fonte das cores de fundo, texto e borda. Pura (testável) e sempre calculada contra a paleta ativa.
import type { Palette } from './theme';
import { corSobre } from './cores';
export type VarianteBotao = 'primario' | 'secundario' | 'perigo' | 'perigoSec';
export type EstiloBotao = { bg: string; fg: string; borda: string; larguraBorda: number };
export function estiloBotao(v: VarianteBotao, p: Palette, estado: { desabilitado?: boolean; pressionado?: boolean } = {}): EstiloBotao {
  if (estado.desabilitado) return { bg: p.card, fg: p.muted, borda: p.border, larguraBorda: 1.5 }; // cinza legível, sem depender de opacidade
  const sombra = (c: string) => c; // o feedback de clique é dado por opacidade/escala no componente
  switch (v) {
    case 'primario': return { bg: sombra(p.primary), fg: p.onPrimary, borda: 'transparent', larguraBorda: 0 };
    case 'perigo': return { bg: p.danger, fg: corSobre(p.danger), borda: 'transparent', larguraBorda: 0 };
    case 'perigoSec': return { bg: 'transparent', fg: p.danger, borda: p.danger, larguraBorda: 1.5 };
    default: return { bg: 'transparent', fg: p.fg, borda: p.border, larguraBorda: 1.5 };
  }
}
