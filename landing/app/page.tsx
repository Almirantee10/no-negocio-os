import { PLANOS, SITE, brl } from '@/lib/config';
import { Calculadora } from '@/components/Calculadora';
import { Faq, PERGUNTAS } from '@/components/Faq';
import { Video } from '@/components/Video';
import { Demonstracoes, HeroVisual, VideoPlaceholder } from '@/components/Telas';
import { Segmentos } from '@/components/Segmentos';
import { Galeria } from '@/components/Galeria';
import Image from 'next/image';
import { Efeitos, TemaBotao } from '@/components/Efeitos';
import { Captacao } from '@/components/Captacao';
import { LancamentoProvider, Cronometro, TopoAcao, HeroAcoes, SecaoGrupo, PlanosTitulo, PlanoBotoes, PlanosNota, Final, WhatsFlutuante } from '@/components/Lancamento';

// Sempre renderizada no servidor: a hora oficial vem do servidor e a página vira "vendas ativas" sozinha no lançamento.
export const dynamic = 'force-dynamic';

const CHAMADAS = [
  ['Pare de trabalhar sem saber quanto realmente está ganhando.', 'Veja o que entrou, o que falta receber e o que cada atendimento rendeu.'],
  ['Menos papel, menos cobranças esquecidas e mais controle.', 'Ordens de serviço, orçamentos e recebimentos no mesmo lugar.'],
  ['Seu tempo tem valor. Seus serviços também.', 'Registre horas, deslocamento, peças e fotos de cada atendimento.'],
  ['Trabalhe com organização e cobre por tudo que realizou.', 'Nada de serviço feito e esquecido na hora de cobrar.'],
];
const ANTES = ['Anotações em papel e conversas espalhadas', 'Cobranças esquecidas e valores de cabeça', 'Fotos perdidas no celular', 'Orçamento refeito toda vez', 'Sem noção do dinheiro que entra e sai'];
const DEPOIS = ['Cada atendimento registrado do começo ao fim', 'Recebimentos acompanhados e pendências à vista', 'Fotos de antes e depois dentro da O.S.', 'Orçamento pronto, com PDF e envio pelo WhatsApp', 'Visão clara do financeiro do seu negócio'];
const RECURSOS = ['Ordens de serviço completas', 'Orçamentos com aprovação do cliente', 'Assinatura eletrônica por link ou na tela', 'Fotos de antes e depois', 'Horas e quilômetros do atendimento', 'Cadastro de clientes e equipamentos', 'Financeiro: a receber, recebido e despesas', 'Gestão de equipe e permissões', 'Documentos com a sua marca (PDF)', 'Funciona no celular e no computador'];
const SEGMENTOS = ['Assistência técnica', 'Manutenção agrícola e de máquinas', 'Ar-condicionado e refrigeração', 'Instalações elétricas e hidráulicas', 'Informática e celulares', 'Profissionais autônomos e pequenas empresas de serviço'];
const BENEF = (p: (typeof PLANOS)[number]) => [`Até ${p.usuarios} usuários ativos`, `Até ${p.fotos} fotos por O.S.`, 'Ordens de serviço ilimitadas', 'Orçamentos ilimitados', 'Todas as funcionalidades do sistema', 'Gestão financeira', 'Gestão de clientes e equipamentos', 'Gestão de equipe', 'Documentos personalizados', 'Assinatura eletrônica', 'Acesso pelo celular e computador'];

export default function Home() {
  const serverNow = Date.now();
  const jsonLd = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'SoftwareApplication', name: SITE.nome, applicationCategory: 'BusinessApplication', operatingSystem: 'Web, Android, iOS', offers: PLANOS.map((p) => ({ '@type': 'Offer', name: p.nome, price: p.normal.toFixed(2), priceCurrency: 'BRL' })) },
    { '@type': 'FAQPage', mainEntity: PERGUNTAS.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  ] };
  return (<LancamentoProvider serverNow={serverNow}>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    <header className="topo"><div className="wrap topo-in"><a className="marca" href="#" aria-label="No Negócio O.S."><Image src="/logo-icone.png" alt="" width={36} height={36} priority /><span><strong>No Negócio</strong> <b>O.S.</b><small>Gestão mais eficiente</small></span></a>
      <nav><a href="#planos">Planos</a><a href="#duvidas">Dúvidas</a></nav><div className="topo-dir"><TemaBotao /><TopoAcao /></div></div></header>
    <main>
      <section className="hero"><div className="wrap hero-g"><div className="hero-t">
        <p className="kicker">NO NEGÓCIO O.S.</p>
        <h1>Você trabalha muito. Mas sabe quanto dinheiro está deixando de ganhar por falta de controle?</h1>
        <p className="sub">Abandone o papel, organize seus atendimentos, controle seus recebimentos e tenha mais controle sobre o dinheiro que entra e sai do seu negócio.</p>
        <Cronometro />
        <HeroAcoes />
        <p className="mini">Oferta no primeiro mês para quem usar o cupom exclusivo do nosso grupo de WhatsApp. Sem cupom, vale o valor normal do plano; a partir do segundo mês, o valor normal para todos. Acesso pelo celular, tablet ou computador.</p>
      </div><HeroVisual /></div></section>

      <section className="secao" id="perdas"><div className="wrap duas">
        <div><h2>Quanto você deixa na mesa todo mês?</h2><p className="lead">Horas trabalhadas e não cobradas, quilômetros rodados, peças e serviços esquecidos. Coloque os seus números e veja uma estimativa.</p>
          <p className="frase">Uma única cobrança esquecida pode custar mais do que a mensalidade do sistema.</p></div>
        <Calculadora /></div></section>

      <section className="secao alt" id="sistema"><div className="wrap">
        <h2>Você cuida do serviço. Nós ajudamos você a cuidar do negócio.</h2>
        <div className="grade4">{CHAMADAS.map(([t, d]) => <div className="cartao" key={t}><h3>{t}</h3><p>{d}</p></div>)}</div>
        <div className="duas comp-ad"><div className="cartao"><h3 className="ruim">Antes</h3><ul className="lista x">{ANTES.map((i) => <li key={i}>{i}</li>)}</ul></div>
          <div className="cartao"><h3 className="bom">Com o NO NEGÓCIO O.S.</h3><ul className="lista">{DEPOIS.map((i) => <li key={i}>{i}</li>)}</ul></div></div>
      </div></section>

      <Demonstracoes />

      <section className="secao"><div className="wrap"><h2>Tudo o que o seu atendimento precisa</h2>
        <ul className="recursos">{RECURSOS.map((r) => <li key={r}>{r}</li>)}</ul></div></section>

      {SITE.videoUrl ? <Video /> : <VideoPlaceholder />}
      <SecaoGrupo local="apos_video" />

      <Segmentos />
      <Galeria />

      <section className="secao"><div className="wrap"><h2>Feito para quem presta serviços</h2>
        <div className="chips">{SEGMENTOS.map((s) => <span className="chip" key={s}>{s}</span>)}</div></div></section>

      <section className="secao" id="planos"><div className="wrap"><PlanosTitulo />
        <p className="lead centro">Os dois planos têm as mesmas funcionalidades. A diferença está na quantidade de usuários e de fotos por O.S.</p>
        <div className="planos">{PLANOS.map((p) => (
          <article className="plano" key={p.id}><span className="selo">Com o cupom do grupo: oferta no primeiro mês</span><h3>{p.nome}</h3>
            <p className="riscado">{brl(p.normal)}</p><p className="promo">{brl(p.promo)}</p><p className="muted">No primeiro mês, com o cupom do grupo</p>
            <p className="seguintes">Depois, {brl(p.normal)}/mês.</p><p className="eco">Com o cupom, economize {brl(p.normal - p.promo)} no primeiro mês</p>
            <ul className="lista">{BENEF(p).map((b) => <li key={b}>{b}</li>)}</ul>
            <PlanoBotoes id={p.id} nome={p.nome} /></article>))}</div>
        <PlanosNota />
      </div></section>

      <section className="secao alt" id="duvidas"><div className="wrap estreito"><h2>Perguntas frequentes</h2><Faq /></div></section>

      <Final />
    </main>
    <footer className="rodape"><div className="wrap"><span className="rod-marca"><Image src="/logo-horizontal.png" alt="No Negócio — Gestão mais eficiente" width={180} height={38} /><span>© {new Date().getFullYear()} NO NEGÓCIO O.S. — Seu serviço organizado, seu negócio no controle.</span></span>
      <span><a href="/privacidade">Privacidade</a> {SITE.contato.termosUrl && <a href={SITE.contato.termosUrl}>Termos</a>} {SITE.contato.email && <a href={`mailto:${SITE.contato.email}`}>{SITE.contato.email}</a>}<a className="cadeado" href={SITE.crmUrl} aria-label="Acesso restrito" title="Acesso restrito" rel="nofollow">🔒</a></span></div></footer>
    <WhatsFlutuante />
    <Captacao />
    <Efeitos />
  </LancamentoProvider>);
}
