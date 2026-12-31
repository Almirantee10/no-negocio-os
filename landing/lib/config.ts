// Único ponto de configuração da página: troque aqui (ou pelas variáveis NEXT_PUBLIC_*) e todos os botões acompanham.
export const SITE = {
  nome: 'NO NEGÓCIO O.S.',
  url: process.env.NEXT_PUBLIC_SITE_URL ?? 'https://nonegocioos.com.br',
  // URL oficial do sistema: TODOS os botões de contratação apontam para cá.
  sistemaUrl: process.env.NEXT_PUBLIC_SYSTEM_URL ?? 'https://app.nonegocioos.com.br',
  crmUrl: process.env.NEXT_PUBLIC_CRM_URL ?? 'https://crm.nonegocioos.com.br',
  whatsapp: (process.env.NEXT_PUBLIC_WHATSAPP ?? '5563992966374').replace(/\D/g, ''),
  whatsappMensagem: 'Olá! Conheci o NO NEGÓCIO O.S. pelo site e gostaria de saber mais sobre a ferramenta.',
  whatsappPlano: { pro: 'Olá! Tenho interesse no plano PRO do NO NEGÓCIO O.S. e gostaria de tirar algumas dúvidas.', master: 'Olá! Tenho interesse no plano MASTER do NO NEGÓCIO O.S. e gostaria de saber mais sobre a contratação.' },
  whatsappVip: 'Olá! Tenho interesse no Plano VIP do NO NEGÓCIO O.S. e gostaria de conversar sobre a contratação.',
  videoUrl: process.env.NEXT_PUBLIC_VIDEO_URL ?? '', // YouTube/Vimeo (embed) ou arquivo .mp4; vazio = seção não aparece
  // Capturas reais do sistema: coloque os arquivos em /public/telas e liste aqui. Vazio = seção não aparece.
  telas: [] as { src: string; alt: string; legenda: string; w: number; h: number }[],
  contato: { email: '', termosUrl: '', privacidadeUrl: '' },
  ids: { gtm: process.env.NEXT_PUBLIC_GTM_ID ?? '', ga: process.env.NEXT_PUBLIC_GA_ID ?? '', pixel: process.env.NEXT_PUBLIC_META_PIXEL_ID ?? '' },
} as const;

export type Plano = { id: 'pro' | 'master'; nome: string; normal: number; usuarios: number; fotos: number };
export const PLANOS: Plano[] = [
  { id: 'pro', nome: 'PRO', normal: 99.99, usuarios: 4, fotos: 10 },
  { id: 'master', nome: 'MASTER', normal: 189.99, usuarios: 11, fotos: 20 },
];
export const brl = (n: number) => 'R$ ' + n.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export const whatsappUrl = (msg: string = SITE.whatsappMensagem) => (SITE.whatsapp ? `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(msg)}` : '');
