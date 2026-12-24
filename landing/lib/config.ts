// Único ponto de configuração da página: troque aqui (ou pelas variáveis NEXT_PUBLIC_*) e todos os botões acompanham.
export const SITE = {
  nome: 'NO NEGÓCIO O.S.',
  url: process.env.NEXT_PUBLIC_SITE_URL ?? 'https://nonegocioos.com.br',
  // URL oficial do sistema: TODOS os botões de contratação apontam para cá.
  sistemaUrl: process.env.NEXT_PUBLIC_SYSTEM_URL ?? 'https://app.nonegocioos.com.br',
  crmUrl: process.env.NEXT_PUBLIC_CRM_URL ?? 'https://crm.nonegocioos.com.br',
  whatsapp: (process.env.NEXT_PUBLIC_WHATSAPP ?? '5563992966374').replace(/\D/g, ''),
  whatsappMensagem: 'Olá! Conheci o NO NEGÓCIO O.S. e gostaria de saber mais sobre o sistema.',
  videoUrl: process.env.NEXT_PUBLIC_VIDEO_URL ?? '', // YouTube/Vimeo (embed) ou arquivo .mp4; vazio = seção não aparece
  // Capturas reais do sistema: coloque os arquivos em /public/telas e liste aqui. Vazio = seção não aparece.
  telas: [] as { src: string; alt: string; legenda: string; w: number; h: number }[],
  contato: { email: '', termosUrl: '', privacidadeUrl: '' },
  ids: { gtm: process.env.NEXT_PUBLIC_GTM_ID ?? '', ga: process.env.NEXT_PUBLIC_GA_ID ?? '', pixel: process.env.NEXT_PUBLIC_META_PIXEL_ID ?? '' },
} as const;

// Lançamento: a página muda sozinha quando o horário do SERVIDOR passar de `data`. Não exige nova publicação.
export const LANCAMENTO = {
  data: '2027-01-15T18:00:00-03:00',
  dataTexto: '15 de janeiro de 2027, às 18h',
  dataCurta: '15/01/2027, às 18h',
  grupoUrl: 'https://chat.whatsapp.com/BejzbLhqeMoAGZvX8gt7xx?s=cl&p=i&iam=2', // convite do GRUPO (diferente do atendimento individual)
  grupoVisivelAposLancamento: true,
  pre: {
    chamada: 'Uma nova forma de organizar seu negócio está chegando.',
    abaixo: 'Lançamento oficial: 15 de janeiro de 2027, às 18h.',
    botaoGrupo: 'Entrar no grupo exclusivo',
    botaoPlano: 'Quero receber as novidades',
    destaque: 'Condições especiais de lançamento a partir de R$ 49,99 no primeiro mês, com o cupom exclusivo do grupo.',
    planosTitulo: 'Condições especiais de lançamento',
    planosNota: 'Ofertas disponíveis a partir de 15 de janeiro de 2027, às 18h.',
    finalTitulo: 'Seu negócio está prestes a entrar em uma nova fase.',
    finalTextos: ['Chega de papel, cobranças esquecidas, fotos espalhadas e informações perdidas.', 'Estamos preparando uma forma mais simples de organizar seus atendimentos, acompanhar seu dinheiro e profissionalizar sua prestação de serviços.', 'Entre para o nosso grupo exclusivo e acompanhe tudo em primeira mão.'],
    finalBotao: 'Quero fazer parte do lançamento',
  },
  pos: { aviso: 'Já estamos disponíveis!', botaoGrupo: 'Entrar no grupo de novidades' },
} as const;

export type Plano = { id: 'pro' | 'master'; nome: string; normal: number; promo: number; usuarios: number; fotos: number };
export const PLANOS: Plano[] = [
  { id: 'pro', nome: 'PRO', normal: 99.99, promo: 49.99, usuarios: 4, fotos: 10 },
  { id: 'master', nome: 'MASTER', normal: 189.99, promo: 79.89, usuarios: 11, fotos: 20 },
];
export const brl = (n: number) => 'R$ ' + n.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export const whatsappUrl = () => (SITE.whatsapp ? `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(SITE.whatsappMensagem)}` : '');
