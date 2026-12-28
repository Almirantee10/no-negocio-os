import { PLANOS, SITE, brl } from '@/lib/config';
import { Calculadora } from '@/components/Calculadora';
import { Faq, PERGUNTAS } from '@/components/Faq';
import { Video } from '@/components/Video';
import { Demonstracoes, HeroVisual, VideoPlaceholder } from '@/components/Telas';
import { Segmentos } from '@/components/Segmentos';
import { Galeria } from '@/components/Galeria';
import Image from 'next/image';
import { Efeitos } from '@/components/Efeitos';
import { Captacao } from '@/components/Captacao';
import { Topo } from '@/components/Topo';
import { Cookies, PreferenciasCookies } from '@/components/Cookies';
import { legalEmpresa } from '@/lib/legal';
import { PlanoCartao, CompararPlanos } from '@/components/Planos';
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
const BENEF5 = (p: (typeof PLANOS)[number]) => [`Até ${p.usuarios} usuários`, `Até ${p.fotos} fotos por ordem de serviço`, 'Ordens de serviço ilimitadas', 'Orçamentos ilimitados', 'Todas as funcionalidades do sistema'];

export default async function Home() {
  const empresaLegal = await legalEmpresa();
  const serverNow = Date.now();
  const jsonLd = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'SoftwareApplication', name: SITE.nome, applicationCategory: 'BusinessApplication', operatingSystem: 'Web, Android, iOS', offers: PLANOS.map((p) => ({ '@type': 'Offer', name: p.nome, price: p.normal.toFixed(2), priceCurrency: 'BRL' })) },
    { '@type': 'FAQPage', mainEntity: PERGUNTAS.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  ] };
  return (<LancamentoProvider serverNow={serverNow}>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    <Topo />
    <main>
      <section className="hero" id="inicio"><div className="wrap hero-g"><div className="hero-t">
        <p className="kicker">NO NEGÓCIO O.S.</p>
        <h1>Você trabalha muito. Mas sabe quanto dinheiro está deixando de ganhar por falta de controle?</h1>
        <p className="tag-hero"><strong>O primeiro sistema desenvolvido por quem entende e vive o negócio.</strong><span>Ferramenta de ordem de serviço e gestão. Funciona no celular e no computador (desktop).</span></p>
        <p className="sub">Abandone o papel, organize seus atendimentos, controle seus recebimentos e tenha mais controle sobre o dinheiro que entra e sai do seu negócio.</p>
        <Cronometro />
        <HeroAcoes />
        <p className="mini">Participar do grupo é gratuito e opcional. O acesso ao sistema é liberado após a confirmação do pagamento.</p>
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

      <section className="secao" id="funcionalidades"><div className="wrap"><h2>Tudo o que o seu atendimento precisa</h2>
        <ul className="recursos">{RECURSOS.map((r) => <li key={r}>{r}</li>)}</ul></div></section>

      {SITE.videoUrl ? <Video /> : <VideoPlaceholder />}
      <SecaoGrupo local="apos_video" />

      <Segmentos />
      <Galeria />

      <section className="secao" id="para-quem"><div className="wrap"><h2>Feito para quem presta serviços</h2>
        <div className="chips">{SEGMENTOS.map((s) => <span className="chip" key={s}>{s}</span>)}</div></div></section>

      <section className="secao" id="planos"><div className="wrap"><PlanosTitulo />
        <p className="lead centro">Os dois planos têm as mesmas funcionalidades. A diferença está na quantidade de usuários e de fotos por O.S.</p>
        <div className="planos">{[...PLANOS].reverse().map((p) => <PlanoCartao key={p.id} id={p.id} nome={p.nome} preco={brl(p.normal)} itens={BENEF5(p)} destaque={p.id === 'master'}><PlanoBotoes id={p.id} nome={p.nome} /></PlanoCartao>)}</div>
        <CompararPlanos planos={[...PLANOS].reverse().map((p) => ({ id: p.id, nome: p.nome, preco: brl(p.normal), usuarios: p.usuarios, fotos: p.fotos }))} />
        <PlanosNota />
        <div className="garantia-card" id="garantia"><span className="garantia-ico" aria-hidden="true">🛡️</span><div>
          <strong className="garantia-tit">7 DIAS DE GARANTIA</strong>
          <p><b>Contrate sem medo.</b> Experimente o NO NEGÓCIO O.S. na prática. Se não for o que você esperava, solicite o cancelamento dentro do prazo de sete dias e receba 100% do valor pago.</p>
          <p>Sem burocracia e sem necessidade de justificar sua decisão.</p>
          <a href="/cancelamento-e-reembolso">Política de Cancelamento e Reembolso</a></div></div>
      </div></section>

      <section className="secao alt" id="duvidas"><div className="wrap estreito"><h2>Perguntas frequentes</h2><Faq /></div></section>

      <Final />
    </main>
    <footer className="rodape"><div className="wrap"><span className="rod-marca"><Image src="/logo-horizontal.png" alt="No Negócio — Gestão mais eficiente" width={180} height={38} /><span>© {new Date().getFullYear()} NO NEGÓCIO O.S. — Seu serviço organizado, seu negócio no controle.</span></span>
      <span className="rod-links"><a href="/politica-de-privacidade">Política de Privacidade</a> <a href="/termos-de-uso">Termos de Uso</a> <a href="/cancelamento-e-reembolso">Cancelamento e Reembolso</a> <a href="/politica-de-cookies">Política de Cookies</a> <a href="/cancelar">Solicitar cancelamento</a> <a href={`https://wa.me/${SITE.whatsapp}`}>Atendimento</a> <a href="/privacidade">Privacidade e proteção de dados</a><PreferenciasCookies /> <a className="cadeado" href={SITE.crmUrl} aria-label="Acesso restrito" title="Acesso restrito" rel="nofollow">🔒</a></span>
      {empresaLegal && (empresaLegal.razao_social || empresaLegal.cnpj) ? <span className="rod-legal">{[empresaLegal.razao_social, empresaLegal.cnpj && `CPF/CNPJ ${empresaLegal.cnpj}`, empresaLegal.endereco, empresaLegal.email_atendimento || (empresaLegal.whatsapp ? `WhatsApp ${String(empresaLegal.whatsapp).replace(/^55(\d{2})(\d{5})(\d{4})$/, '($1) $2-$3')}` : null)].filter(Boolean).join(' · ')}</span> : null}
</div></footer>
    <WhatsFlutuante />
    <Cookies />
    <Captacao />
    <Efeitos />
  </LancamentoProvider>);
}
