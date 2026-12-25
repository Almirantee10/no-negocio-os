// Resumo financeiro da O.S. antes de finalizar. Parte SEMPRE das linhas (itens) já gravadas: as horas e os km são linhas automáticas
// (ROTULO_MAO_OBRA / ROTULO_DESLOC), então nada é contado duas vezes. Linhas ocultas pelo segmento/modalidade são somadas em "serviços".
import { ehDesloc, ehMaoObra } from './fluxo';
import type { Item } from './money';
export type LinhaResumo = { id: 'servicos' | 'maoObra' | 'pecas' | 'horas' | 'km' | 'despesas'; rotulo: string; detalhe?: string; valor: number };
export type Resumo = { linhas: LinhaResumo[]; subtotal: number; desconto: number; acrescimo: number; total: number };
const c = (n: number) => Math.round(n * 100);
const hms = (h: number) => { const s = Math.round(h * 3600); return `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
const brl = (n: number) => n.toFixed(2).replace('.', ',');
export function resumoFinanceiro(itens: Item[], descontoPedido: number, o: { tipoNegocio?: string | null; modalidade?: string | null; valorHora?: number | null; valorKm?: number | null; acrescimo?: number }): Resumo {
  const interna = o.tipoNegocio === 'interna'; const hora = !interna && o.modalidade === 'hora_corrida';
  let servicos = 0, pecas = 0, horas = 0, km = 0, despesas = 0, horasQtd = 0, kmQtd = 0, vh = 0, vk = 0; const taxas = new Set<number>(); const taxasKm = new Set<number>();
  for (const i of itens) {
    const v = c(i.qtd * i.valor_unit);
    if (ehMaoObra(i.descricao)) { horas += v; horasQtd += i.qtd; vh = i.valor_unit; taxas.add(i.valor_unit); }
    else if (ehDesloc(i.descricao)) { km += v; kmQtd += i.qtd; vk = i.valor_unit; taxasKm.add(i.valor_unit); }
    else if (i.tipo === 'peca' || i.tipo === 'material') pecas += v;
    else if (i.tipo === 'despesa' || i.tipo === 'deslocamento') despesas += v;
    else servicos += v;
  }
  const mostraHoras = hora; // horas e km só aparecem na hora corrida; no valor fechado/assistência entram dentro de serviços
  if (!mostraHoras) { servicos += horas + km; horas = 0; km = 0; }
  const subtotal = servicos + pecas + horas + km + despesas; const acrescimo = Math.max(c(o.acrescimo ?? 0), 0);
  const desconto = Math.min(Math.max(c(descontoPedido), 0), subtotal);
  const linhas: LinhaResumo[] = [];
  linhas.push(interna ? { id: 'maoObra', rotulo: 'Total da mão de obra', valor: servicos / 100 } : { id: 'servicos', rotulo: hora ? 'Serviços adicionais' : 'Total de serviços', valor: servicos / 100 });
  linhas.push({ id: 'pecas', rotulo: 'Peças e materiais', valor: pecas / 100 });
  // Hora corrida: as linhas de horas e KM aparecem sempre (zeradas até haver registro), com o valor unitário informado
  if (mostraHoras && horasQtd === 0) linhas.push({ id: 'horas', rotulo: 'Horas trabalhadas', detalhe: o.valorHora ? `0 h × R$ ${brl(o.valorHora)}` : 'Informe o valor da hora técnica', valor: 0 });
  if (mostraHoras && kmQtd === 0) linhas.push({ id: 'km', rotulo: 'Quilometragem', detalhe: o.valorKm ? `0 km × R$ ${brl(o.valorKm)}` : 'Informe o valor por km', valor: 0 });
  if (mostraHoras && horasQtd > 0) linhas.push({ id: 'horas', rotulo: 'Horas trabalhadas', detalhe: taxas.size > 1 ? `${hms(horasQtd)} (valores por apontamento)` : `${hms(horasQtd)} × R$ ${brl(vh)}/h`, valor: horas / 100 });
  if (mostraHoras && kmQtd > 0) linhas.push({ id: 'km', rotulo: 'Quilometragem', detalhe: taxasKm.size > 1 ? `${String(Math.round(kmQtd * 100) / 100).replace('.', ',')} km (valores por deslocamento)` : `${String(Math.round(kmQtd * 100) / 100).replace('.', ',')} km × R$ ${brl(vk)}`, valor: km / 100 });
  if (!interna && despesas > 0) linhas.push({ id: 'despesas', rotulo: 'Despesas adicionais', valor: despesas / 100 });
  else if (interna && despesas > 0) linhas[0].valor = (servicos + despesas) / 100; // assistência não separa despesas: somadas à mão de obra
  return { linhas, subtotal: subtotal / 100, desconto: desconto / 100, acrescimo: acrescimo / 100, total: (subtotal - desconto + acrescimo) / 100 };
}

// Distribuição do total entre Horas / KM / Peças / Serviços (percentuais que somam 100; ignora valores zerados).
export type FatiaResumo = { id: string; rotulo: string; valor: number; pct: number };
export function distribuicao(linhas: LinhaResumo[]): FatiaResumo[] {
  const mapa: Record<string, string> = { horas: 'Horas', maoObra: 'Mão de obra', km: 'KM', pecas: 'Peças', servicos: 'Serviços', despesas: 'Despesas' };
  const itens = linhas.filter((l) => l.valor > 0).map((l) => ({ id: l.id, rotulo: mapa[l.id] ?? l.rotulo, valor: l.valor }));
  const soma = itens.reduce((a, i) => a + i.valor, 0); if (soma <= 0) return [];
  const brutos = itens.map((i) => (i.valor / soma) * 100); const pct = brutos.map((b) => Math.floor(b));
  let resto = 100 - pct.reduce((a, b) => a + b, 0);
  brutos.map((b, i) => [b - Math.floor(b), i] as const).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (resto > 0) { pct[i]++; resto--; } });
  return itens.map((i, k) => ({ ...i, pct: pct[k] }));
}
