// Configuração CENTRAL do que os painéis e relatórios mostram por segmento. Telas consultam aqui em vez de espalhar `if (segmento)`.
// Os dados nunca são apagados: só muda o que é apresentado. Empresa com mais de um segmento vê a união do que cada um usa.
import { recursosDaEmpresa, type Recursos } from './recursos';
import type { TipoNegocio } from './tiposNegocio';

export type SegmentoPainel = 'agro' | 'urbano' | 'interna' | 'misto';
export type IdIndicador = 'finalizadas' | 'horas' | 'valor_total' | 'responsavel' | 'atrasadas' | 'km' | 'recebido' | 'em_andamento' | 'aguardando_aprovacao';

export type PerfilPainel = {
  segmento: SegmentoPainel;
  rec: Recursos;
  /** Oficina/loja: o equipamento entra, é reparado e é retirado (sem deslocamento, horas ou KM). */
  oficina: boolean;
  /** Agenda de visitas (atendimento externo). Oficina pura não agenda deslocamento. */
  agenda: boolean;
  /** Cartão recolhido do técnico (até 3) e indicadores extras quando expande. */
  cartaoPrincipais: IdIndicador[];
  cartaoExtras: IdIndicador[];
  /** Rótulos adequados à atividade. */
  rotulos: { os: string; emAtendimento: string; finalizadas: string; sobResponsabilidade: string; abertas: string; recebidasXEntregues: [string, string]; situacaoTitulo: string; atendimentosTitulo: string };
  /** Comparativos automáticos entre técnicos (além do faturamento e das O.S. finalizadas, comuns a todos). */
  comparativos: ('horas' | 'em_andamento')[];
  /** Análises exibidas (vêm de gestao_analise): só o que faz sentido para a atividade. */
  analise: { tempos: boolean; orcamentos: boolean; servicos: boolean; equipamentos: boolean; porTipo: boolean };
  /** Grupos de exportação exibidos na área de Relatórios. */
  relatorios: { os: string; osDescricao: string; clientes: string };
};

/** Indicadores do cartão expansível do técnico: até 3 no cartão recolhido; o resto aparece ao expandir. */
export function idsCartao(o: { oficina: boolean; horas: boolean; km: boolean }): { principais: IdIndicador[]; extras: IdIndicador[] } {
  return {
    principais: o.oficina || !o.horas ? ['finalizadas', 'em_andamento', 'valor_total'] : ['finalizadas', 'horas', 'valor_total'],
    extras: ['responsavel', 'atrasadas', ...(o.oficina ? (['aguardando_aprovacao'] as IdIndicador[]) : []), ...(o.km ? (['km'] as IdIndicador[]) : []), 'recebido'],
  };
}

export function segmentoDe(tipos: TipoNegocio[]): SegmentoPainel {
  const s = new Set(tipos); if (s.size === 1) return tipos[0]!; return 'misto';
}

/** `horasKmComDados`: empresa urbana que só usa valor fechado não vê horas/KM que não utiliza (nenhum registro no período). */
export function perfilPainel(tipos: TipoNegocio[], opc: { horasKmComDados?: boolean } = {}): PerfilPainel {
  const lista: TipoNegocio[] = tipos.length ? tipos : ['urbano']; const segmento = segmentoDe(lista); let rec = recursosDaEmpresa(lista);
  const semAgro = !lista.includes('agro');
  if (semAgro && rec.horas && opc.horasKmComDados === false) rec = { ...rec, horas: false, km: false, deslocamento: false };
  const oficina = segmento === 'interna';
  const agenda = lista.some((t) => t !== 'interna');
  const c = idsCartao({ oficina, horas: rec.horas, km: rec.km });
  return {
    segmento, rec, oficina, agenda, cartaoPrincipais: c.principais, cartaoExtras: c.extras,
    rotulos: oficina
      ? { os: 'Equipamentos', emAtendimento: 'Em reparo', finalizadas: 'Entregues', sobResponsabilidade: 'Equipamentos sob minha responsabilidade', abertas: 'Equipamentos recebidos', recebidasXEntregues: ['Recebidos', 'Entregues'], situacaoTitulo: 'Situação das O.S.', atendimentosTitulo: 'Equipamentos recebidos × entregues' }
      : segmento === 'urbano'
        ? { os: 'Atendimentos', emAtendimento: 'Serviços em andamento', finalizadas: 'Serviços finalizados', sobResponsabilidade: 'Meus atendimentos', abertas: 'O.S. abertas', recebidasXEntregues: ['Abertas', 'Finalizadas'], situacaoTitulo: 'Situação das O.S.', atendimentosTitulo: 'Evolução dos atendimentos' }
        : { os: 'Atendimentos', emAtendimento: 'Atendimentos em andamento', finalizadas: 'Atendimentos finalizados', sobResponsabilidade: 'Minhas O.S.', abertas: 'O.S. abertas', recebidasXEntregues: ['Abertas', 'Finalizadas'], situacaoTitulo: 'Situação das O.S.', atendimentosTitulo: 'Evolução dos atendimentos' },
    analise: { tempos: oficina, orcamentos: segmento !== 'agro', servicos: segmento !== 'agro', equipamentos: segmento === 'agro' || oficina || segmento === 'misto', porTipo: !oficina },
    comparativos: rec.horas ? ['horas'] : ['em_andamento'],
    relatorios: oficina
      ? { os: 'Exportar equipamentos e O.S. (CSV)', osDescricao: 'Número, cliente, categoria, situação, datas de recebimento e entrega, desconto e total.', clientes: 'Exportar clientes (CSV)' }
      : { os: 'Exportar O.S. (CSV)', osDescricao: 'Número, cliente, situação, datas, desconto e total.', clientes: 'Exportar clientes (CSV)' },
  };
}
