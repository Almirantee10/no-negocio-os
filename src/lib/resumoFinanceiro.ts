// Resumo financeiro da O.S. antes de finalizar. Parte SEMPRE das linhas (itens) já gravadas: as horas e os km são linhas automáticas
// (ROTULO_MAO_OBRA / ROTULO_DESLOC), então nada é contado duas vezes. Linhas ocultas pelo segmento/modalidade são somadas em "serviços".
import { ehDesloc, ehMaoObra } from './fluxo';
import type { Item } from './money';
export type LinhaResumo = { id: 'servicos' | 'maoObra' | 'pecas' | 'horas' | 'km' | 'despesas'; rotulo: string; detalhe?: string; valor: number };
export type Resumo = { linhas: LinhaResumo[]; subtotal: number; desconto: number; total: number };
const c = (n: number) => Math.round(n * 100);
const brl = (n: number) => n.toFixed(2).replace('.', ',');
export function resumoFinanceiro(itens: Item[], descontoPedido: number, o: { tipoNegocio?: string | null; modalidade?: string | null; valorHora?: number | null; valorKm?: number | null }): Resumo {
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
  const subtotal = servicos + pecas + horas + km + despesas;
  const desconto = Math.min(Math.max(c(descontoPedido), 0), subtotal);
  const linhas: LinhaResumo[] = [];
  linhas.push(interna ? { id: 'maoObra', rotulo: 'Total da mão de obra', valor: servicos / 100 } : { id: 'servicos', rotulo: hora ? 'Serviços adicionais' : 'Total de serviços', valor: servicos / 100 });
  linhas.push({ id: 'pecas', rotulo: 'Peças e materiais', valor: pecas / 100 });
  // Hora corrida: as linhas de horas e KM aparecem sempre (zeradas até haver registro), com o valor unitário informado
  if (mostraHoras && horasQtd === 0) linhas.push({ id: 'horas', rotulo: 'Horas trabalhadas', detalhe: o.valorHora ? `0 h × R$ ${brl(o.valorHora)}` : 'Informe o valor da hora técnica', valor: 0 });
  if (mostraHoras && kmQtd === 0) linhas.push({ id: 'km', rotulo: 'Quilometragem', detalhe: o.valorKm ? `0 km × R$ ${brl(o.valorKm)}` : 'Informe o valor por km', valor: 0 });
  if (mostraHoras && horasQtd > 0) linhas.push({ id: 'horas', rotulo: 'Horas trabalhadas', detalhe: taxas.size > 1 ? `${String(Math.round(horasQtd * 100) / 100).replace('.', ',')} h (valores por apontamento)` : `${String(Math.round(horasQtd * 100) / 100).replace('.', ',')} h × R$ ${brl(vh)}`, valor: horas / 100 });
  if (mostraHoras && kmQtd > 0) linhas.push({ id: 'km', rotulo: 'Quilometragem', detalhe: taxasKm.size > 1 ? `${String(Math.round(kmQtd * 100) / 100).replace('.', ',')} km (valores por deslocamento)` : `${String(Math.round(kmQtd * 100) / 100).replace('.', ',')} km × R$ ${brl(vk)}`, valor: km / 100 });
  if (!interna && despesas > 0) linhas.push({ id: 'despesas', rotulo: 'Despesas adicionais', valor: despesas / 100 });
  else if (interna && despesas > 0) linhas[0].valor = (servicos + despesas) / 100; // assistência não separa despesas: somadas à mão de obra
  return { linhas, subtotal: subtotal / 100, desconto: desconto / 100, total: (subtotal - desconto) / 100 };
}
