import Image from 'next/image';
import { IMG, type ImgKey } from '@/lib/produto';

/** Moldura de notebook com uma captura REAL do sistema dentro. */
export function Notebook({ img, alt, prioridade, sizes = '(max-width: 760px) 94vw, 620px' }: { img: ImgKey; alt: string; prioridade?: boolean; sizes?: string }) {
  const i = IMG[img];
  return (<div className="nb"><div className="nb-tela"><Image src={i.src} alt={alt} width={i.w} height={i.h} sizes={sizes} priority={prioridade} /></div><div className="nb-base" /></div>);
}
/** Moldura de celular com uma captura REAL do sistema dentro. */
export function Celular({ img, alt, prioridade, sizes = '(max-width: 760px) 44vw, 240px' }: { img: ImgKey; alt: string; prioridade?: boolean; sizes?: string }) {
  const i = IMG[img];
  return (<div className="cel"><div className="cel-tela"><Image src={i.src} alt={alt} width={i.w} height={i.h} sizes={sizes} priority={prioridade} /></div></div>);
}
/** Documento PDF real gerado pelo sistema. */
export function Doc({ img, alt, legenda, sizes = '(max-width: 760px) 90vw, 300px' }: { img: ImgKey; alt: string; legenda?: string; sizes?: string }) {
  const i = IMG[img];
  return (<figure className="docf"><Image src={i.src} alt={alt} width={i.w} height={i.h} sizes={sizes} />{legenda && <figcaption>{legenda}</figcaption>}</figure>);
}

/** Primeira dobra: notebook (dashboard real) + celular (Kanban real) + PDF real sobreposto. */
export function HeroVisual() {
  return (<div className="hv" aria-label="Telas reais do sistema NO NEGÓCIO O.S.">
    <div className="hv-nb"><Notebook img="d-dash" alt="Dashboard real do NO NEGÓCIO O.S. com indicadores do dia" prioridade sizes="(max-width: 900px) 94vw, 640px" /></div>
    <div className="hv-cel"><Celular img="m-kanban" alt="Kanban de ordens de serviço no celular" prioridade sizes="(max-width: 900px) 40vw, 190px" /></div>
    <div className="hv-pdf"><Doc img="pdf-os" alt="Ordem de serviço em PDF gerada pelo sistema" sizes="(max-width: 900px) 34vw, 170px" /></div>
  </div>);
}

function Bloco({ id, titulo, texto, itens, inverso, alt, children }: { id?: string; titulo: string; texto: string; itens: string[]; inverso?: boolean; alt?: boolean; children: React.ReactNode }) {
  return (<section className={`secao${alt ? ' alt' : ''}`} id={id}><div className={`wrap demo${inverso ? ' inv' : ''}`}>
    <div className="demo-t"><h2>{titulo}</h2><p className="lead">{texto}</p><ul className="lista">{itens.map((t) => <li key={t}>{t}</li>)}</ul></div>
    <div className="demo-v">{children}</div></div></section>);
}

export function Demonstracoes() {
  return (<>
    <Bloco id="kanban" titulo="Tenha controle sobre todos os seus atendimentos" texto="Veja de uma vez o que está aberto, agendado, em atendimento e finalizado. Cada cartão colorido mostra cliente, equipamento, técnico, prazo e valor."
      itens={['Quadro Kanban com situação de cada O.S.', 'Prioridade, prazo e financeiro no próprio cartão', 'Mude a situação com um toque, no celular ou no computador']}>
      <div className="par"><Notebook img="d-kanban" alt="Kanban real com as ordens de serviço por situação" /><div className="par-cel"><Celular img="m-kanban" alt="Kanban no celular" /></div></div>
    </Bloco>

    <Bloco id="apontamento" alt inverso titulo="Pare de perder dinheiro por falta de apontamento" texto="O cronômetro flutuante acompanha o técnico em qualquer tela. Horas e quilômetros viram valor cobrado, sem depender de memória nem de papel."
      itens={['Cronômetro de mão de obra com valor acumulado em tempo real', 'Apontamento de KM com veículo, valor por km e total', 'O técnico registra tudo direto do celular']}>
      <div className="par"><Notebook img="d-cronometro" alt="Cronômetro de mão de obra com valor acumulado em uma O.S." /><div className="par-cel"><Celular img="m-cron-painel" alt="Cronômetro flutuante de mão de obra com valor acumulado no celular" /></div></div>
      <div className="trio"><Celular img="m-flutuante" alt="Cronômetro flutuante visível em qualquer tela do sistema" sizes="(max-width: 760px) 30vw, 200px" /><Celular img="m-km" alt="Apontamento de KM e deslocamento" sizes="(max-width: 760px) 30vw, 200px" /><Celular img="m-horas" alt="Mão de obra e horas apontadas na O.S." sizes="(max-width: 760px) 30vw, 200px" /></div>
    </Bloco>

    <section className="secao" id="financeiro"><div className="wrap">
      <div className="centro-t"><h2>Saiba quanto você realmente está recebendo</h2><p className="lead">Faturamento, valores recebidos, a receber e vencidos, lucro estimado e ticket médio, atualizados a cada O.S. concluída.</p></div>
      <div className="largo"><Notebook img="d-financeiro" alt="Dashboard financeiro com faturamento, recebido, a receber e lucro estimado" sizes="(max-width: 760px) 94vw, 980px" /></div>
      <ul className="recursos mt">{['Faturamento líquido do período', 'Recebido, a receber e vencido', 'Lucro estimado e margem', 'Ticket médio por O.S.'].map((t) => <li key={t}>{t}</li>)}</ul>
    </div></section>

    <Bloco id="papel" alt inverso titulo="Abandone definitivamente o papel" texto="Abra a O.S. em poucos toques, registre o recebimento do equipamento com checklist e entregue tudo organizado, com histórico e documentos prontos."
      itens={['Abertura de O.S. com cliente, equipamento, tipo e prazo', 'Checklist de recebimento e de retirada', 'Fotos de antes e depois e assinatura eletrônica dentro da O.S.', 'Tudo guardado, sem papel e sem planilha']}>
      <div className="par"><Notebook img="d-os-detalhe" alt="Detalhe de uma O.S. com situação, resumo financeiro e tópicos" /><div className="par-cel"><Celular img="m-nova-os" alt="Abertura de nova O.S. no celular" /></div></div>
      <div className="trio"><Doc img="pdf-recebimento" alt="Checklist de recebimento em PDF" legenda="Checklist de recebimento" sizes="(max-width: 760px) 90vw, 360px" /></div>
    </Bloco>

    <section className="secao" id="documentos"><div className="wrap">
      <div className="centro-t"><h2>Impressione seus clientes</h2><p className="lead">Documentos em PDF com a sua marca, no padrão profissional, prontos para enviar pelo WhatsApp ou imprimir.</p></div>
      <div className="docs"><Doc img="pdf-os" alt="PDF da Ordem de serviço" legenda="Ordem de serviço" /><Doc img="pdf-orcamento" alt="PDF do Orçamento" legenda="Orçamento" /><Doc img="pdf-recebimento" alt="PDF do Checklist de recebimento" legenda="Checklist de recebimento" /><Doc img="pdf-retirada" alt="PDF do Checklist de retirada" legenda="Checklist de retirada" /></div>
      <p className="mini centro" style={{ marginTop: 14 }}>Exemplos reais gerados pelo sistema com dados de demonstração.</p>
    </div></section>
  </>);
}

/** Área do vídeo: sem vídeo oficial ainda, mostra uma composição com capturas reais (sem botão de play falso). */
export function VideoPlaceholder() {
  return (<section className="secao alt" id="video"><div className="wrap"><h2>Veja o sistema funcionando</h2>
    <div className="vid-comp"><Notebook img="d-os-lista" alt="Lista de ordens de serviço do sistema" /><Celular img="m-dash" alt="Painel inicial no celular" /><Celular img="m-os-lista" alt="Lista de O.S. no celular" /></div>
    <p className="mini centro" style={{ marginTop: 14 }}>O vídeo de apresentação oficial será publicado aqui.</p></div></section>);
}
