'use client';
import { useState } from 'react';
import { Celular, Doc, Notebook } from './Telas';
import { track } from '@/lib/track';
import type { ImgKey } from '@/lib/produto';

const SEGS: { id: string; nome: string; titulo: string; texto: string; itens: string[]; nb: ImgKey; nbAlt: string; cel: ImgKey; celAlt: string; doc?: ImgKey; docAlt?: string }[] = [
  { id: 'agro', nome: 'Agronegócio', titulo: 'Para quem atende no campo', texto: 'Colheitadeiras, tratores, plantadeiras, ordenhadeiras e resfriadores. Registre equipamento, horas de máquina e quilômetros rodados até a propriedade.',
    itens: ['Cadastro de equipamentos por cliente e fazenda', 'Horas e km cobrados automaticamente', 'Atendimento no campo direto pelo celular'], nb: 'd-seg-agro', nbAlt: 'O.S. de colheitadeira com modalidade hora e KM', cel: 'm-seg-agro', celAlt: 'O.S. no campo pelo celular' },
  { id: 'urbano', nome: 'Prestadores de serviços', titulo: 'Para quem atende na casa e na empresa do cliente', texto: 'Da visita ao pós-venda: finalize a O.S., baixe o PDF e envie pelo WhatsApp na hora, com o valor e o diagnóstico registrados.',
    itens: ['O.S. finalizada com PDF e envio por WhatsApp', 'Diagnóstico e serviço executado no documento', 'Cliente acompanha e aprova orçamentos'], nb: 'd-seg-urbano', nbAlt: 'O.S. finalizada com opções de visualizar, baixar PDF e enviar por WhatsApp', cel: 'm-seg-urbano', celAlt: 'O.S. finalizada no celular', doc: 'pdf-orcamento', docAlt: 'Orçamento em PDF' },
  { id: 'interna', nome: 'Assistências técnicas', titulo: 'Para quem recebe o equipamento na oficina', texto: 'Receba o equipamento com checklist, acompanhe o reparo e libere um link de acompanhamento para o cliente ver a etapa, sem login.',
    itens: ['Checklist de recebimento e de retirada', 'Link de acompanhamento para o cliente', 'Histórico completo do equipamento'], nb: 'd-seg-interna', nbAlt: 'O.S. de assistência com link de acompanhamento ao cliente', cel: 'm-seg-interna', celAlt: 'Acompanhamento pelo cliente no celular', doc: 'pdf-recebimento', docAlt: 'Checklist de recebimento em PDF' },
];

export function Segmentos() {
  const [i, setI] = useState(0); const s = SEGS[i];
  return (<section className="secao" id="segmentos"><div className="wrap"><div className="centro-t"><h2>Uma ferramenta que se adapta ao seu negócio.</h2><p className="lead">O sistema adapta os campos e o fluxo de atendimento conforme a atividade da empresa. Escolha o seu segmento e veja telas reais.</p></div>
    <div className="abas" role="tablist" aria-label="Segmentos">{SEGS.map((x, k) => <button key={x.id} role="tab" aria-selected={k === i} className={`aba${k === i ? ' on' : ''}`} onClick={() => { setI(k); track('uso_segmento', { segmento: x.id }); }}>{x.nome}</button>)}</div>
    <div className="seg" role="tabpanel" key={s.id}>
      <div className="seg-t"><h3>{s.titulo}</h3><p className="lead">{s.texto}</p><ul className="lista">{s.itens.map((t) => <li key={t}>{t}</li>)}</ul></div>
      <div className="seg-v"><div className="par"><Notebook img={s.nb} alt={s.nbAlt} /><div className="par-cel"><Celular img={s.cel} alt={s.celAlt} /></div></div>
        {s.doc && <div className="seg-doc"><Doc img={s.doc} alt={s.docAlt ?? ''} sizes="(max-width: 760px) 80vw, 220px" /></div>}</div>
    </div></div></section>);
}
