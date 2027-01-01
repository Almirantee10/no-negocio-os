'use client';
import Image from 'next/image';
import { useState, type ComponentType } from 'react';
import { Tractor, Lightning, Snowflake, DeviceMobile, WashingMachine, Toolbox, CaretDown } from '@phosphor-icons/react/dist/ssr';
import { IMG, type ImgKey } from '@/lib/produto';
import { track } from '@/lib/track';
import { BotaoTeste, Zap } from './Comercial';

type Prof = { id: string; nome: string; desc: string; Ico: ComponentType<{ size?: number; weight?: 'duotone'; 'aria-hidden'?: boolean }>; intro: string; como: string[]; gestaoTit: string; gestao: string[]; frase: string; segmento: 'agro' | 'urbano' | 'interna'; msg: string; imgs: { k: ImgKey; alt: string }[] };

// Textos comerciais revisados contra os recursos reais de cada segmento (ver src/lib/recursos.ts). Celulares e eletrodomésticos não citam KM nem cronômetro.
const PROFS: Prof[] = [
  { id: 'agricola', nome: 'Mecânico agrícola', desc: 'Para técnicos de campo, mecânicos agrícolas, oficinas e empresas de assistência técnica.', Ico: Tractor, segmento: 'agro',
    intro: 'Controle seus atendimentos no campo, registre cada serviço realizado e tenha mais segurança na hora de cobrar seus clientes.',
    como: ['Cadastro do cliente, fazenda e equipamento.', 'Identificação de marca, modelo, chassi e horímetro.', 'Apontamento de KM inicial e final.', 'Registro de fotos do odômetro.', 'Cronômetro de mão de obra com início, pausa e finalização.', 'Descrição do diagnóstico.', 'Registro de peças e serviços realizados.', 'Fotos do atendimento.', 'Assinatura do cliente.', 'Geração e compartilhamento da O.S. em PDF.'],
    gestaoTit: 'Na gestão do seu negócio:', gestao: ['Controle de horas trabalhadas.', 'Controle de deslocamentos.', 'Acompanhamento dos técnicos.', 'Ordens de serviço abertas e finalizadas.', 'Faturamento e valores a receber.', 'Histórico dos equipamentos atendidos.'],
    frase: 'Não deixe horas trabalhadas, deslocamentos e serviços realizados ficarem fora da cobrança.', msg: 'Olá! Sou mecânico agrícola e gostaria de conhecer melhor o NO NEGÓCIO O.S.',
    imgs: [{ k: 'd-km', alt: 'Apontamento de KM inicial e final na ordem de serviço' }, { k: 'd-cronometro', alt: 'Cronômetro de mão de obra com início, pausa e finalização' }] },
  { id: 'eletricista', nome: 'Eletricista', desc: 'Para profissionais de instalações, reparos e manutenções elétricas.', Ico: Lightning, segmento: 'urbano',
    intro: 'Organize seus atendimentos, registre os materiais utilizados e entregue uma ordem de serviço profissional aos seus clientes.',
    como: ['Cadastro do cliente e local do atendimento.', 'Seleção do tipo de serviço.', 'Cobrança por valor fechado ou hora e KM, conforme a modalidade escolhida.', 'Descrição do diagnóstico.', 'Registro dos serviços realizados.', 'Registro de materiais utilizados.', 'Fotos do serviço.', 'Elaboração de orçamentos.', 'Assinatura do cliente.', 'Compartilhamento da O.S. em PDF.'],
    gestaoTit: 'Na gestão do seu negócio:', gestao: ['Controle dos atendimentos.', 'Histórico dos clientes.', 'Orçamentos.', 'Serviços realizados.', 'Faturamento.', 'Valores pendentes de recebimento.'],
    frase: 'Mais organização nos seus atendimentos e menos serviços ou materiais esquecidos na hora de cobrar.', msg: 'Olá! Sou eletricista e gostaria de conhecer melhor o NO NEGÓCIO O.S.',
    imgs: [{ k: 'd-servicos', alt: 'Tela de serviços, peças e materiais da ordem de serviço, com o resumo financeiro' }] },
  { id: 'ar', nome: 'Técnico de ar-condicionado', desc: 'Para profissionais de instalação, limpeza e manutenção de sistemas de climatização.', Ico: Snowflake, segmento: 'urbano',
    intro: 'Tenha o histórico dos equipamentos dos seus clientes e organize suas instalações e manutenções.',
    como: ['Cadastro do cliente.', 'Cadastro do equipamento.', 'Identificação da marca e modelo.', 'Seleção do tipo de atendimento.', 'Registro de instalações, limpezas e manutenções.', 'Descrição do diagnóstico.', 'Registro de peças e materiais.', 'Apontamentos de horas e KM, quando aplicáveis.', 'Fotos do serviço.', 'Orçamento.', 'Assinatura do cliente.', 'Geração de PDF.'],
    gestaoTit: 'Na gestão do seu negócio:', gestao: ['Histórico dos equipamentos.', 'Controle dos atendimentos.', 'Acompanhamento da equipe.', 'Orçamentos realizados.', 'Faturamento e recebimentos.'],
    frase: 'Tenha o histórico dos seus clientes e equipamentos sem depender de anotações ou conversas antigas no WhatsApp.', msg: 'Olá! Trabalho com ar-condicionado e gostaria de conhecer melhor o NO NEGÓCIO O.S.',
    imgs: [{ k: 'd-equipamentos', alt: 'Cadastro de equipamentos com marca, modelo e cliente' }] },
  { id: 'celulares', nome: 'Assistência técnica de celulares', desc: 'Para lojas e oficinas especializadas em manutenção de celulares.', Ico: DeviceMobile, segmento: 'interna',
    intro: 'Controle todo o processo, desde a entrada do aparelho até sua entrega ao cliente.',
    como: ['Cadastro do cliente.', 'Recebimento do aparelho.', 'Identificação da marca e modelo.', 'Registro de acessórios recebidos.', 'Checklist de entrada.', 'Fotos das condições do aparelho.', 'Diagnóstico técnico.', 'Elaboração do orçamento.', 'Registro da aprovação do cliente.', 'Controle de peças e serviços.', 'Acompanhamento do status do reparo.', 'Identificação de aparelhos prontos para retirada.', 'Assinatura e entrega do equipamento.'],
    gestaoTit: 'Na gestão da sua loja:', gestao: ['Aparelhos recebidos.', 'Aparelhos em manutenção.', 'Orçamentos aguardando aprovação.', 'Aparelhos prontos para retirada.', 'Serviços finalizados.', 'Faturamento.', 'Valores a receber.', 'Desempenho dos técnicos.'],
    frase: 'Saiba exatamente quais aparelhos estão na sua loja, em qual etapa estão e quais serviços ainda precisam ser recebidos.', msg: 'Olá! Trabalho com assistência técnica de celulares e gostaria de conhecer melhor o NO NEGÓCIO O.S.',
    imgs: [{ k: 'pdf-recebimento', alt: 'Checklist de recebimento do equipamento em PDF' }, { k: 'd-seg-interna', alt: 'Ordem de serviço finalizada com link de acompanhamento pelo cliente' }] },
  { id: 'eletro', nome: 'Assistência técnica de eletrodomésticos', desc: 'Para oficinas e empresas especializadas em reparos de eletrodomésticos.', Ico: WashingMachine, segmento: 'interna',
    intro: 'Organize o recebimento, diagnóstico, manutenção e entrega dos equipamentos dos seus clientes.',
    como: ['Cadastro do cliente.', 'Identificação do equipamento.', 'Marca e modelo.', 'Checklist de recebimento.', 'Registro do defeito apresentado.', 'Diagnóstico técnico.', 'Orçamento e aprovação.', 'Registro de peças e serviços.', 'Fotos.', 'Controle da manutenção.', 'Equipamento pronto para retirada.', 'Assinatura e entrega.'],
    gestaoTit: 'Na gestão do seu negócio:', gestao: ['Equipamentos recebidos.', 'Equipamentos em manutenção.', 'Orçamentos pendentes.', 'Equipamentos prontos para retirada.', 'Serviços finalizados.', 'Faturamento e recebimentos.'],
    frase: 'Controle cada equipamento que entra na sua assistência, sem perder informações durante o atendimento.', msg: 'Olá! Trabalho com assistência técnica de eletrodomésticos e gostaria de conhecer melhor o NO NEGÓCIO O.S.',
    imgs: [{ k: 'd-orc-detalhe', alt: 'Orçamento detalhado com itens e valores' }, { k: 'pdf-retirada', alt: 'Checklist de retirada do equipamento em PDF' }] },
  { id: 'prestadores', nome: 'Prestadores de serviços', desc: 'Para profissionais autônomos e empresas que realizam instalações, reparos e manutenções.', Ico: Toolbox, segmento: 'urbano',
    intro: 'Profissionalize seus atendimentos e tenha controle dos serviços realizados, dos clientes e das cobranças.',
    como: ['Cadastro do cliente.', 'Identificação do atendimento.', 'Descrição dos serviços.', 'Registro de peças e materiais.', 'Definição da modalidade de cobrança.', 'Orçamentos.', 'Fotos.', 'Assinaturas.', 'Geração de PDF.'],
    gestaoTit: 'Na gestão do seu negócio:', gestao: ['Controle dos atendimentos.', 'Histórico dos clientes.', 'Orçamentos.', 'Serviços finalizados.', 'Faturamento.', 'Valores a receber.'],
    frase: 'Troque as anotações espalhadas por uma gestão organizada e profissional.', msg: 'Olá! Sou prestador de serviços e gostaria de conhecer melhor o NO NEGÓCIO O.S.',
    imgs: [{ k: 'd-seg-urbano', alt: 'Ordem de serviço finalizada com PDF e envio por WhatsApp' }, { k: 'pdf-orcamento', alt: 'Orçamento em PDF com a identidade da empresa' }] },
];

function Cartao({ p, ordem }: { p: Prof; ordem: number }) {
  const [aberto, setAberto] = useState(false); const [visto, setVisto] = useState(false);
  const alternar = () => { const n = !aberto; setAberto(n); if (n) { setVisto(true); track('uso_profissao', { profissao: p.id }); } };
  return (
    <article className={`pf${aberto ? ' on' : ''}`} style={{ order: ordem }} id={`prof-${p.id}`}>
      <button type="button" className="pf-cab" aria-expanded={aberto} aria-controls={`pf-${p.id}`} onClick={alternar}>
        <span className="pf-ico"><p.Ico size={30} weight="duotone" aria-hidden /></span>
        <span className="pf-tx"><strong>{p.nome}</strong><span className="pf-desc">{p.desc}</span><span className="pf-cta">{aberto ? 'Clique para recolher' : 'Clique para conhecer'}</span></span>
        <span className="pf-seta" aria-hidden><CaretDown size={22} weight="bold" /></span>
      </button>
      <div className="pf-corpo" id={`pf-${p.id}`} role="region" aria-label={p.nome}><div className="pf-in"><div className="pf-cont">
        <p className="pf-intro">{p.intro}</p>
        <h4>Como funciona sua ordem de serviço:</h4><ul className="lista">{p.como.map((t) => <li key={t}>{t}</li>)}</ul>
        <h4>{p.gestaoTit}</h4><ul className="lista">{p.gestao.map((t) => <li key={t}>{t}</li>)}</ul>
        <p className="frase">{p.frase}</p>
        {visto ? <div className="pf-imgs">{p.imgs.map((im) => { const m = IMG[im.k]; const pdf = im.k.startsWith('pdf'); return (
          <figure key={im.k} className={pdf ? 'pf-pdf' : ''}><Image src={m.src} alt={im.alt} width={m.w} height={m.h} sizes={pdf ? '(max-width: 760px) 60vw, 220px' : '(max-width: 760px) 92vw, 420px'} loading="lazy" /><figcaption>{im.alt}. Tela real do sistema, com dados de exemplo.</figcaption></figure>); })}</div> : null}
        <div className="pf-bts"><BotaoTeste local={`profissao_${p.id}`} segmento={p.segmento}>Experimentar 7 dias grátis</BotaoTeste><Zap local={`profissao_${p.id}`} msg={p.msg}>Tirar dúvidas pelo WhatsApp</Zap></div>
      </div></div></div>
    </article>
  );
}

export function Profissoes() {
  const col = (par: number) => PROFS.map((p, i) => [p, i] as const).filter(([, i]) => i % 2 === par);
  return (
    <section className="secao alt" id="profissoes"><div className="wrap">
      <div className="centro-t"><h2>Qual é a sua profissão?</h2><p className="lead">Uma ferramenta que se adapta ao seu trabalho. Conheça como o NO NEGÓCIO O.S. funciona na sua área de atuação.</p></div>
      <div className="prof">{[0, 1].map((par) => <div className="prof-col" key={par}>{col(par).map(([p, i]) => <Cartao key={p.id} p={p} ordem={i} />)}</div>)}</div>
      <div className="prof-outra"><h3>Não encontrou sua profissão?</h3><p>Se você trabalha com prestação de serviços e precisa organizar seus atendimentos, converse com nossa equipe. Podemos ajudar você a entender como a ferramenta se adapta ao seu negócio.</p><Zap local="profissao_outra" variante="primario">Falar pelo WhatsApp</Zap></div>
    </div></section>
  );
}
