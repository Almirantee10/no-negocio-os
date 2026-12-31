import Image from 'next/image';
import { PLANOS, SITE, brl } from '@/lib/config';
import { Faq, PERGUNTAS } from '@/components/Faq';
import { Video } from '@/components/Video';
import { HeroVisual, Notebook, Celular } from '@/components/Telas';
import { Segmentos } from '@/components/Segmentos';
import { Galeria } from '@/components/Galeria';
import { Efeitos, RolagemUi } from '@/components/Efeitos';
import { Topo } from '@/components/Topo';
import { Cookies, PreferenciasCookies } from '@/components/Cookies';
import { PlanoCartao, CompararPlanos, VipCartao } from '@/components/Planos';
import { BotaoSistema, BotaoTeste, Planos, Zap, WhatsFlutuante } from '@/components/Comercial';
import { Notepad, ClockCountdown, MapPinLine, Wrench, Users, ChatCircleDots, CurrencyCircleDollar, ChartLineUp, AddressBook, FileText, PenNib, Receipt, Gauge, ListChecks, IdentificationCard } from '@phosphor-icons/react/dist/ssr';

const PROBLEMAS = [
  [Notepad, 'Ordens de serviço anotadas em papel'], [ClockCountdown, 'Horas trabalhadas que não são cobradas'], [MapPinLine, 'Deslocamentos esquecidos'],
  [Wrench, 'Peças e materiais que não entram na cobrança'], [Users, 'Dificuldade para acompanhar os técnicos'], [ChatCircleDots, 'Orçamentos espalhados pelo WhatsApp'],
  [CurrencyCircleDollar, 'Serviços realizados e ainda não recebidos'], [ChartLineUp, 'Falta de controle sobre o faturamento'], [AddressBook, 'Dificuldade para encontrar o histórico dos clientes'],
] as const;
const PASSOS = ['Abra uma ordem de serviço.', 'Registre o atendimento.', 'Controle horas, deslocamentos, peças e serviços.', 'Colete a assinatura do cliente.', 'Gere e compartilhe o PDF.', 'Acompanhe o recebimento e os resultados.'];
const FUNCOES = [
  [ListChecks, 'Ordens de serviço digitais', 'Organize seus atendimentos e tenha todas as informações registradas em um único lugar.'],
  [ClockCountdown, 'Controle de horas trabalhadas', 'Registre o tempo de atendimento com cronômetro ou apontamentos manuais, conforme sua modalidade de trabalho.'],
  [MapPinLine, 'Controle de deslocamentos', 'Registre quilometragem e valores de deslocamento nos atendimentos em que essa cobrança se aplica.'],
  [Receipt, 'Orçamentos profissionais', 'Crie, organize e compartilhe orçamentos diretamente com seus clientes.'],
  [Users, 'Gestão de equipes', 'Acompanhe os atendimentos e o desempenho individual dos seus técnicos.'],
  [PenNib, 'Assinatura digital', 'Colete assinaturas presencialmente ou por meio de links enviados aos clientes.'],
  [CurrencyCircleDollar, 'Gestão financeira', 'Acompanhe faturamento, recebimentos, valores pendentes e serviços realizados.'],
  [Gauge, 'Relatórios e indicadores', 'Entenda os resultados da empresa e acompanhe a evolução individual de cada profissional.'],
  [FileText, 'Documentos em PDF', 'Gere ordens de serviço e orçamentos profissionais com a identidade da sua empresa.'],
  [IdentificationCard, 'Histórico de atendimentos', 'Consulte informações, registros e serviços realizados anteriormente.'],
] as const;
const BENEFICIOS = ['Reduzir perdas por serviços não registrados', 'Melhorar o controle das cobranças', 'Organizar os atendimentos', 'Acompanhar a produtividade da equipe', 'Melhorar a apresentação profissional da empresa', 'Ter acesso ao histórico dos clientes', 'Identificar valores pendentes de recebimento', 'Tomar decisões com base em informações reais'];
const itensPlano = (p: (typeof PLANOS)[number]) => [`Até ${p.usuarios} usuários ativos no total`, `Até ${p.fotos} fotos por ordem de serviço`, 'Administradores sem restrição de perfil', 'Ordens de serviço ilimitadas', 'Orçamentos ilimitados', 'Gestão completa da empresa'];

export default function Home() {
  const jsonLd = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'SoftwareApplication', name: SITE.nome, applicationCategory: 'BusinessApplication', operatingSystem: 'Web', offers: PLANOS.map((p) => ({ '@type': 'Offer', name: p.nome, price: p.normal.toFixed(2), priceCurrency: 'BRL' })) },
    { '@type': 'FAQPage', mainEntity: PERGUNTAS.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  ] };
  return (<>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    <Topo />
    <main>
      <section className="hero" id="inicio"><div className="wrap hero-g"><div className="hero-t">
        <h1>Pare de perder dinheiro por falta de gestão.</h1>
        <p className="sub">Organize suas ordens de serviço, controle sua equipe e acompanhe seu faturamento em um só lugar.</p>
        <div className="acoes"><BotaoTeste local="hero" nota /><a className="btn btn-secundario" href="#planos">Conhecer os planos</a></div>
        <p className="mini">Gestão completa de ordens de serviço para empresas e profissionais que querem trabalhar de forma mais organizada, profissional e eficiente.</p>
      </div><HeroVisual /></div></section>

      <section className="secao alt" id="problemas"><div className="wrap">
        <h2>Quanto dinheiro você perde por não ter controle dos seus atendimentos?</h2>
        <ul className="prob">{PROBLEMAS.map(([Ico, t]) => <li key={t}><Ico size={26} weight="duotone" aria-hidden /><span>{t}</span></li>)}</ul>
        <p className="frase">Seu problema pode não ser a falta de clientes. Pode ser a falta de controle sobre os serviços que você já realiza.</p>
      </div></section>

      <section className="secao" id="solucao"><div className="wrap duas">
        <div><h2>Do primeiro atendimento ao recebimento. Tudo em um só lugar.</h2>
          <p className="lead">O NO NEGÓCIO O.S. foi desenvolvido para simplificar a gestão de quem trabalha com prestação de serviços.</p>
          <p className="lead">Tenha controle dos atendimentos, da equipe, das horas trabalhadas, dos orçamentos e dos resultados financeiros, diretamente pelo celular ou computador.</p>
          <ol className="passos">{PASSOS.map((t) => <li key={t}>{t}</li>)}</ol>
          <p className="mini">O sistema adapta campos e cobrança à modalidade de cada atendimento: nem todo segmento usa os mesmos campos.</p></div>
        <div className="par"><Notebook img="d-os-detalhe" alt="Detalhe de uma ordem de serviço com situação, resumo financeiro e tópicos do atendimento" /><div className="par-cel"><Celular img="m-nova-os" alt="Abertura de nova ordem de serviço no celular" /></div></div>
      </div></section>

      <section className="secao alt" id="funcionalidades"><div className="wrap"><h2>Tudo o que o seu atendimento precisa</h2>
        <div className="func">{FUNCOES.map(([Ico, t, d]) => <div className="func-i" key={t}><Ico size={28} weight="duotone" aria-hidden /><h3>{t}</h3><p>{d}</p></div>)}</div></div></section>

      <div className="wrap acoes centro cta-faixa"><BotaoTeste local="funcionalidades" nota /></div>

      <div id="demonstracao">
        {SITE.videoUrl ? <Video /> : null}
        <Galeria />
        <div className="wrap acoes centro dem-bt"><BotaoTeste local="demonstracao" nota /><Zap local="demonstracao">Quero tirar minhas dúvidas</Zap></div>
      </div>

      <Segmentos />

      <section className="secao alt" id="beneficios"><div className="wrap"><h2>Mais controle. Menos desperdício. Uma gestão mais eficiente.</h2>
        <ul className="recursos">{BENEFICIOS.map((r) => <li key={r}>{r}</li>)}</ul></div></section>

      <section className="secao" id="planos"><div className="wrap"><h2 className="centro">Escolha o plano ideal para o seu negócio.</h2>
        <p className="lead centro">Uma gestão completa, com o plano adequado ao tamanho da sua equipe.</p>
        <div className="planos">{PLANOS.map((p) => <PlanoCartao key={p.id} id={p.id} nome={p.nome} preco={brl(p.normal)} itens={itensPlano(p)} destaque={p.id === 'master'}>
          <div className="plano-bt"><BotaoSistema local={`plano_${p.id}`} variante="primario" plano={p.id} caminho={`/contratar?plano=${p.id}`}>Contratar plano {p.nome}</BotaoSistema>
            <Zap local={`plano_${p.id}_duvida`} msg={SITE.whatsappPlano[p.id]}>Tirar dúvidas sobre o {p.nome}</Zap></div></PlanoCartao>)}
          <VipCartao><div className="plano-bt"><Zap local="plano_vip" variante="primario" msg={SITE.whatsappVip}>Falar com nossa equipe</Zap></div></VipCartao></div>
        <div className="teste-plano"><p>Quer conhecer a ferramenta antes de contratar? Experimente gratuitamente por 7 dias.</p><BotaoTeste local="planos" variante="secundario" nota /></div>
        <CompararPlanos planos={PLANOS.map((p) => ({ id: p.id, nome: p.nome, preco: brl(p.normal), usuarios: p.usuarios, fotos: p.fotos }))} />
        <div className="duvida-plano"><p><strong>Está em dúvida sobre qual plano escolher?</strong> Nossa equipe pode ajudar você.</p><Zap local="planos">Falar com nossa equipe</Zap></div>
        <p className="mini centro">Ao contratar, o acesso é liberado após a confirmação do pagamento. Cancelamento conforme as condições apresentadas na contratação.</p>
        <div className="garantia-card" id="garantia"><span className="garantia-ico" aria-hidden="true">🛡️</span><div>
          <strong className="garantia-tit">7 DIAS DE GARANTIA</strong>
          <p><b>Contrate sem medo.</b> Se não for o que você esperava, solicite o cancelamento dentro do prazo de sete dias e receba 100% do valor pago.</p>
          <a href="/cancelamento-e-reembolso">Política de Cancelamento e Reembolso</a></div></div>
      </div></section>

      <section className="secao alt" id="duvidas"><div className="wrap estreito"><h2>Perguntas frequentes</h2><Faq />
        <div className="acoes centro" style={{ marginTop: 22 }}><Zap local="faq">Falar pelo WhatsApp</Zap></div></div></section>

      <section className="final" id="contratar"><div className="wrap"><h2>Seu negócio merece mais do que uma gestão improvisada.</h2>
        <p>Tenha controle dos seus atendimentos, da sua equipe e dos seus resultados com o NO NEGÓCIO O.S.</p>
        <div className="acoes centro"><BotaoTeste local="final" nota /><Zap local="final">Falar com nossa equipe</Zap></div></div></section>
    </main>
    <footer className="rodape"><div className="wrap"><span className="rod-marca"><Image src="/logo-horizontal.png" alt="No Negócio — Gestão mais eficiente" width={180} height={38} /><span>© {new Date().getFullYear()} NO NEGÓCIO O.S. — Seu serviço organizado, seu negócio no controle.</span></span>
      <span className="rod-links"><a href="#inicio">Início</a> <a href="#planos">Planos</a> <a href={SITE.sistemaUrl}>Acessar o aplicativo</a> <a href={`https://wa.me/${SITE.whatsapp}`}>WhatsApp comercial</a> <a href="/politica-de-privacidade">Política de Privacidade</a> <a href="/termos-de-uso">Termos de Uso</a> <a href="/cancelamento-e-reembolso">Cancelamento e Reembolso</a> <a href="/politica-de-cookies">Política de Cookies</a> <a href="/cancelar">Solicitar cancelamento</a> <a href="/privacidade">Privacidade e proteção de dados</a><PreferenciasCookies /> <a className="cadeado" href={SITE.crmUrl} aria-label="Acesso restrito" title="Acesso restrito" rel="nofollow">🔒</a></span>
      <span className="rod-legal">Grupo No Negócio</span>
    </div></footer>
    <WhatsFlutuante />
    <Cookies />
    <Efeitos /><RolagemUi />
  </>);
}
