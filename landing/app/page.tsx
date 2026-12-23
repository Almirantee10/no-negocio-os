import { PLANOS, SITE, brl } from '@/lib/config';
import { BotaoContratar, BotaoWhats, Ancora } from '@/components/Links';
import { Calculadora } from '@/components/Calculadora';
import { Faq, PERGUNTAS } from '@/components/Faq';
import { Video } from '@/components/Video';
import Image from 'next/image';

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
  const jsonLd = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'SoftwareApplication', name: SITE.nome, applicationCategory: 'BusinessApplication', operatingSystem: 'Web, Android, iOS', offers: PLANOS.map((p) => ({ '@type': 'Offer', name: p.nome, price: p.normal.toFixed(2), priceCurrency: 'BRL' })) },
    { '@type': 'FAQPage', mainEntity: PERGUNTAS.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  ] };
  return (<>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    <header className="topo"><div className="wrap topo-in"><span className="marca">NO NEGÓCIO <b>O.S.</b></span>
      <nav><a href="#planos">Planos</a><a href="#duvidas">Dúvidas</a></nav></div></header>
    <main>
      <section className="hero"><div className="wrap">
        <p className="kicker">NO NEGÓCIO O.S.</p>
        <h1>Você trabalha muito. Mas sabe quanto dinheiro está deixando de ganhar por falta de controle?</h1>
        <p className="sub">Abandone o papel, organize seus atendimentos, controle seus recebimentos e tenha mais controle sobre o dinheiro que entra e sai do seu negócio.</p>
        <p className="destaque">Comece a organizar seu negócio por apenas <strong>{brl(PLANOS[0].promo)}</strong> no primeiro mês.</p>
        <div className="acoes"><BotaoContratar local="hero">Quero aproveitar a oferta</BotaoContratar><Ancora to="sistema">Conhecer o sistema</Ancora></div>
        <p className="mini">Oferta especial no primeiro mês para novos assinantes. Nos meses seguintes, valor normal do plano. Acesso pelo celular, tablet ou computador.</p>
      </div></section>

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

      {SITE.telas.length > 0 && <section className="secao"><div className="wrap"><h2>O sistema por dentro</h2>
        <div className="telas">{SITE.telas.map((t) => <figure key={t.src}><Image src={t.src} alt={t.alt} width={t.w} height={t.h} sizes="(max-width: 700px) 90vw, 320px" /><figcaption>{t.legenda}</figcaption></figure>)}</div></div></section>}

      <section className="secao"><div className="wrap"><h2>Tudo o que o seu atendimento precisa</h2>
        <ul className="recursos">{RECURSOS.map((r) => <li key={r}>{r}</li>)}</ul></div></section>

      <Video />

      <section className="secao alt"><div className="wrap"><h2>Feito para quem presta serviços</h2>
        <div className="chips">{SEGMENTOS.map((s) => <span className="chip" key={s}>{s}</span>)}</div></div></section>

      <section className="secao" id="planos"><div className="wrap"><h2>Escolha seu plano</h2>
        <p className="lead centro">Os dois planos têm as mesmas funcionalidades. A diferença está na quantidade de usuários e de fotos por O.S.</p>
        <div className="planos">{PLANOS.map((p) => (
          <article className="plano" key={p.id}><span className="selo">Oferta especial no primeiro mês</span><h3>{p.nome}</h3>
            <p className="riscado">{brl(p.normal)}</p><p className="promo">{brl(p.promo)}</p><p className="muted">No primeiro mês</p>
            <p className="seguintes">Depois, {brl(p.normal)}/mês.</p><p className="eco">Economize {brl(p.normal - p.promo)} no primeiro mês</p>
            <ul className="lista">{BENEF(p).map((b) => <li key={b}>{b}</li>)}</ul>
            <BotaoContratar plano={p.id} local={`plano_${p.id}`}>Assinar {p.nome}</BotaoContratar></article>))}</div>
        <p className="mini centro">Desconto aplicado somente na primeira mensalidade de novos assinantes elegíveis. O acesso é liberado após a confirmação do pagamento. Cancelamento conforme as condições apresentadas na contratação.</p>
      </div></section>

      <section className="secao alt" id="duvidas"><div className="wrap estreito"><h2>Perguntas frequentes</h2><Faq /></div></section>

      <section className="final"><div className="wrap"><h2>Quanto dinheiro você ainda vai perder por falta de organização?</h2>
        <p>Chega de papel, cobranças esquecidas, fotos espalhadas e informações perdidas.</p>
        <p>Organize seus atendimentos, acompanhe seu dinheiro e tenha uma visão mais clara do seu negócio.</p>
        <p>Comece com uma condição especial de primeiro mês, a partir de {brl(PLANOS[0].promo)}.</p>
        <div className="acoes centro"><BotaoContratar local="final">Quero aproveitar a oferta</BotaoContratar><BotaoWhats local="final">Conversar pelo WhatsApp</BotaoWhats></div></div></section>
    </main>
    <footer className="rodape"><div className="wrap"><span>© {new Date().getFullYear()} NO NEGÓCIO O.S. — Seu serviço organizado, seu negócio no controle.</span>
      <span>{SITE.contato.termosUrl && <a href={SITE.contato.termosUrl}>Termos</a>} {SITE.contato.privacidadeUrl && <a href={SITE.contato.privacidadeUrl}>Privacidade</a>} {SITE.contato.email && <a href={`mailto:${SITE.contato.email}`}>{SITE.contato.email}</a>}</span></div></footer>
  </>);
}
