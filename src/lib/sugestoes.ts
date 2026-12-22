// Base de cadastros sugeridos por segmento (tipos de atendimento, categorias e serviços). Tudo editável pela empresa.
import type { TipoNegocio } from './tiposNegocio';
export type ServicoSug = { nome: string; unidade?: 'servico' | 'hora'; garantia?: number };
export type CategoriaSug = { nome: string; servicos: ServicoSug[] };
export type Sugestao = { tipos: string[]; categorias: CategoriaSug[] };
const s = (nome: string, garantia?: number, unidade: 'servico' | 'hora' = 'servico'): ServicoSug => ({ nome, garantia, unidade });

export const SUGESTOES: Record<TipoNegocio, Sugestao> = {
  agro: {
    tipos: ['Entrega técnica', 'Manutenção preventiva', 'Manutenção corretiva', 'Revisão', 'Diagnóstico', 'Atendimento em garantia', 'Atendimento em campo', 'Instalação de acessórios', 'Treinamento operacional', 'Atendimento de emergência', 'Acompanhamento operacional'],
    categorias: [
      { nome: 'Mecânica', servicos: [s('Troca de rolamento', 90), s('Troca de correia', 90), s('Revisão mecânica geral', 90, 'hora')] },
      { nome: 'Hidráulica', servicos: [s('Substituição de mangueira hidráulica', 90), s('Reparo de cilindro hidráulico', 90), s('Troca de óleo hidráulico', 30)] },
      { nome: 'Elétrica', servicos: [s('Diagnóstico elétrico', 0, 'hora'), s('Troca de chicote elétrico', 90), s('Troca de bateria', 90)] },
      { nome: 'Eletrônica', servicos: [s('Diagnóstico eletrônico', 0, 'hora'), s('Reparo de módulo eletrônico', 90)] },
      { nome: 'Agricultura de precisão', servicos: [s('Instalação de piloto automático', 90), s('Configuração de monitor de plantio', 30, 'hora')] },
      { nome: 'Transmissão', servicos: [s('Reparo de caixa de transmissão', 90), s('Troca de embreagem', 90)] },
      { nome: 'Motor', servicos: [s('Troca de óleo e filtros', 30), s('Revisão de motor', 90, 'hora'), s('Troca de bicos injetores', 90)] },
      { nome: 'Pulverização', servicos: [s('Calibração de pulverizador', 30, 'hora'), s('Troca de bicos de pulverização', 30)] },
      { nome: 'Plantio', servicos: [s('Revisão de plantadeira', 30, 'hora'), s('Regulagem de dosadores', 30, 'hora')] },
      { nome: 'Colheita', servicos: [s('Revisão de colheitadeira', 30, 'hora'), s('Regulagem de plataforma de corte', 30, 'hora')] },
      { nome: 'Climatização', servicos: [s('Higienização do ar-condicionado da cabine', 30), s('Recarga de gás da cabine', 90)] },
      { nome: 'Lubrificação', servicos: [s('Lubrificação geral', 0)] },
      { nome: 'Soldagem', servicos: [s('Solda e reparo estrutural', 90, 'hora')] },
      { nome: 'Calibração e regulagem', servicos: [s('Regulagem geral de implemento', 30, 'hora')] },
    ],
  },
  urbano: {
    tipos: ['Instalação', 'Manutenção preventiva', 'Manutenção corretiva', 'Visita técnica', 'Diagnóstico', 'Atendimento em garantia', 'Atendimento de emergência', 'Limpeza e higienização', 'Desinstalação', 'Vistoria', 'Retorno técnico'],
    categorias: [
      { nome: 'Ar-condicionado', servicos: [s('Instalação de ar-condicionado', 90), s('Higienização de ar-condicionado', 30), s('Carga de gás', 90), s('Desinstalação de ar-condicionado', 0)] },
      { nome: 'Refrigeração', servicos: [s('Troca de compressor', 180), s('Reparo de geladeira', 90), s('Troca de termostato', 90)] },
      { nome: 'Elétrica residencial', servicos: [s('Troca de disjuntor', 90), s('Instalação de tomadas', 90), s('Instalação de chuveiro', 90)] },
      { nome: 'Elétrica comercial', servicos: [s('Revisão de quadro de distribuição', 90), s('Instalação de iluminação', 90)] },
      { nome: 'Hidráulica', servicos: [s('Reparo de vazamento', 90), s('Troca de registro', 90)] },
      { nome: 'Encanamento', servicos: [s('Desentupimento', 30), s('Instalação de tubulação', 90)] },
      { nome: 'Energia solar', servicos: [s('Limpeza de painéis', 0), s('Manutenção de inversor', 90)] },
      { nome: 'Segurança eletrônica', servicos: [s('Instalação de câmeras', 90), s('Manutenção de alarme', 90)] },
      { nome: 'Automação', servicos: [s('Instalação de automação residencial', 90)] },
      { nome: 'Manutenção predial', servicos: [s('Manutenção predial geral', 30, 'hora')] },
      { nome: 'Instalações', servicos: [s('Instalação de equipamento', 90)] },
      { nome: 'Pintura', servicos: [s('Pintura de ambiente', 90)] },
      { nome: 'Serralheria', servicos: [s('Fabricação e reparo de serralheria', 90)] },
      { nome: 'Serviços gerais', servicos: [s('Serviço geral', 30, 'hora'), s('Pequenos reparos', 30, 'hora')] },
    ],
  },
  interna: {
    tipos: ['Diagnóstico', 'Reparo', 'Manutenção preventiva', 'Manutenção corretiva', 'Troca de componentes', 'Atendimento em garantia', 'Limpeza', 'Atualização de software', 'Recuperação de dados', 'Revisão de equipamento'],
    categorias: [
      { nome: 'Celulares', servicos: [s('Troca de tela', 90), s('Troca de bateria', 90), s('Substituição de conector de carga', 90), s('Reparo de placa', 90)] },
      { nome: 'Tablets', servicos: [s('Troca de tela de tablet', 90), s('Troca de bateria de tablet', 90)] },
      { nome: 'Computadores', servicos: [s('Formatação de computador', 30), s('Limpeza e troca de pasta térmica', 30), s('Upgrade de memória ou SSD', 90)] },
      { nome: 'Notebooks', servicos: [s('Troca de tela de notebook', 90), s('Troca de teclado', 90), s('Reparo de placa-mãe', 90)] },
      { nome: 'Televisores', servicos: [s('Troca de fonte', 90), s('Troca de backlight', 90)] },
      { nome: 'Eletrodomésticos', servicos: [s('Troca de compressor', 180), s('Troca de placa eletrônica', 90)] },
      { nome: 'Ferramentas elétricas', servicos: [s('Troca de motor ou escovas', 90)] },
      { nome: 'Equipamentos eletrônicos', servicos: [s('Diagnóstico de equipamento eletrônico', 0)] },
      { nome: 'Impressoras', servicos: [s('Limpeza e manutenção de impressora', 30), s('Troca de cabeça de impressão', 90)] },
      { nome: 'Videogames', servicos: [s('Troca de HDMI', 90), s('Limpeza e troca de pasta térmica de console', 30)] },
      { nome: 'Equipamentos de áudio', servicos: [s('Reparo de amplificador', 90), s('Troca de alto-falante', 90)] },
    ],
  },
};

export type ItemPlano = { nome: string; segmentos: TipoNegocio[] };
export type ServicoPlano = { nome: string; categoria: string; segmentos: TipoNegocio[]; unidade: 'servico' | 'hora'; garantia: number };
export type Plano = { tipos: ItemPlano[]; categorias: ItemPlano[]; servicos: ServicoPlano[] };
const chave = (n: string) => n.trim().toLowerCase();
function junta<T extends { nome: string; segmentos: TipoNegocio[] }>(mapa: Map<string, T>, novo: T) { const k = chave(novo.nome); const ex = mapa.get(k); if (ex) { for (const g of novo.segmentos) if (!ex.segmentos.includes(g)) ex.segmentos.push(g); } else mapa.set(k, { ...novo, segmentos: [...novo.segmentos] }); }
// Sem duplicar nomes entre segmentos: o mesmo nome vira um só cadastro, vinculado a todos os segmentos que o sugerem.
// `categorias` (opcional): só as categorias escolhidas pelo cliente (e seus serviços); os tipos de atendimento vão sempre.
export function montaPlano(tipos: TipoNegocio[], categorias?: string[]): Plano {
  const t = new Map<string, ItemPlano>(); const c = new Map<string, ItemPlano>(); const sv = new Map<string, ServicoPlano>();
  const escolhidas = categorias ? new Set(categorias.map(chave)) : null;
  for (const seg of tipos) {
    const sug = SUGESTOES[seg]; if (!sug) continue;
    for (const nome of sug.tipos) junta(t, { nome, segmentos: [seg] });
    for (const cat of sug.categorias) {
      if (escolhidas && !escolhidas.has(chave(cat.nome))) continue;
      junta(c, { nome: cat.nome, segmentos: [seg] });
      for (const x of cat.servicos) { const k = chave(x.nome) + '|' + chave(cat.nome); const ex = sv.get(k); const un = seg === 'interna' ? 'servico' : (x.unidade ?? 'servico');
        if (ex) { if (!ex.segmentos.includes(seg)) ex.segmentos.push(seg); } else sv.set(k, { nome: x.nome, categoria: cat.nome, segmentos: [seg], unidade: un, garantia: x.garantia ?? 0 }); }
    }
  }
  return { tipos: [...t.values()], categorias: [...c.values()], servicos: [...sv.values()] };
}
export const categoriasSugeridas = (tipos: TipoNegocio[]): string[] => montaPlano(tipos).categorias.map((c) => c.nome);
// Assistência técnica não cobra por hora; agro e urbano aceitam hora ou valor fechado.
export const unidadesPermitidas = (segmentos: string[]): ('servico' | 'hora')[] => (segmentos.length && segmentos.every((g) => g === 'interna') ? ['servico'] : ['servico', 'hora']);
// Item visível para o tipo de negócio da O.S.: lista vazia = vale para todos.
export const vale = (segmentos: string[] | null | undefined, tipo: string) => !segmentos || segmentos.length === 0 || segmentos.includes(tipo);
