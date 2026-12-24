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
  pre: {
    chamada: 'Falta pouco para o lançamento.',
    abaixo: 'A contratação direta pelo site será liberada no lançamento. Entre no nosso grupo de WhatsApp para receber as novidades.',
    botaoGrupo: 'Entrar no grupo de lançamento',
    botaoLancamento: 'Quero participar do lançamento',
    botaoPlano: 'Participar do lançamento',
    destaqueTitulo: 'Vagas limitadas | Apenas 50 assinaturas no lançamento',
    destaque: 'Uma nova forma de organizar seu negócio está chegando. Não perca essa oportunidade!',
    planosTitulo: 'Escolha como você quer transformar a gestão do seu negócio.',
    planosNota: 'Vagas limitadas | Apenas 50 assinaturas no lançamento. Não perca essa oportunidade!',
    finalTitulo: 'Seu negócio merece mais do que papel, cobranças esquecidas e informações espalhadas.',
    finalTextos: ['Uma nova forma de trabalhar está chegando.', 'No dia 15 de janeiro, o NO NEGÓCIO O.S. será lançado. Vagas limitadas: apenas 50 assinaturas no lançamento.', 'Entre no nosso grupo de WhatsApp e acompanhe as novidades do lançamento.', 'Não perca essa oportunidade!'],
    finalBotao: 'Quero participar do lançamento',
  },
  // Após as 18h do dia 15/01/2027 a contratação é direta pelo site (sem exigir o grupo e sem limite de assinaturas).
  pos: { aviso: 'O NO NEGÓCIO O.S. já está disponível!', texto: 'Contrate direto pelo site. O grupo de WhatsApp segue como canal complementar.', botaoContratar: 'Contratar agora', botaoPlano: 'Contratar este plano' },
} as const;

export type Plano = { id: 'pro' | 'master'; nome: string; normal: number; usuarios: number; fotos: number };
export const PLANOS: Plano[] = [
  { id: 'pro', nome: 'PRO', normal: 99.99, usuarios: 4, fotos: 10 },
  { id: 'master', nome: 'MASTER', normal: 189.99, usuarios: 11, fotos: 20 },
];
export const brl = (n: number) => 'R$ ' + n.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export const whatsappUrl = () => (SITE.whatsapp ? `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(SITE.whatsappMensagem)}` : '');
