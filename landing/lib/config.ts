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
    chamada: 'Falta pouco para a abertura das 50 vagas.',
    abaixo: 'O acesso à contratação será disponibilizado exclusivamente no nosso grupo de WhatsApp.',
    botaoGrupo: 'Entrar no grupo exclusivo',
    botaoLancamento: 'Quero participar do lançamento',
    botaoPlano: 'Participar do lançamento',
    destaqueTitulo: '50 vagas. Um lançamento exclusivo.',
    destaque: 'Uma nova forma de organizar seu negócio está chegando. Nesta primeira etapa, apenas 50 empresas terão acesso ao NO NEGÓCIO O.S. As vagas serão disponibilizadas exclusivamente para os participantes do nosso grupo de lançamento.',
    planosTitulo: 'Escolha como você quer transformar a gestão do seu negócio.',
    planosNota: 'Contratação exclusiva para participantes do grupo. Apenas 50 vagas disponíveis no lançamento.',
    finalTitulo: 'Seu negócio merece mais do que papel, cobranças esquecidas e informações espalhadas.',
    finalTextos: ['Uma nova forma de trabalhar está chegando.', 'No dia 15 de janeiro, vamos abrir apenas 50 vagas para empresas que querem dar o próximo passo na organização dos seus negócios.', 'O acesso será exclusivo para quem estiver no nosso grupo de lançamento.', 'Faça parte desse primeiro grupo.'],
    finalBotao: 'Quero participar do lançamento',
  },
  // Depois das 18h do dia 15/01/2027 a página NÃO libera compra: só muda o aviso do relógio e segue levando ao grupo.
  pos: { aviso: 'As 50 vagas foram abertas!', texto: 'A contratação é liberada exclusivamente no nosso grupo de WhatsApp.' },
  // Vagas reais: o número vem do sistema (assinaturas com pagamento confirmado). Nada é simulado.
  vagas: { total: 50, mostrarRestantes: false },
} as const;

export type Plano = { id: 'pro' | 'master'; nome: string; normal: number; usuarios: number; fotos: number };
export const PLANOS: Plano[] = [
  { id: 'pro', nome: 'PRO', normal: 99.99, usuarios: 4, fotos: 10 },
  { id: 'master', nome: 'MASTER', normal: 189.99, usuarios: 11, fotos: 20 },
];
export const brl = (n: number) => 'R$ ' + n.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export const whatsappUrl = () => (SITE.whatsapp ? `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(SITE.whatsappMensagem)}` : '');
