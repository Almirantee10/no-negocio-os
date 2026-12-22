import { unidadesPermitidas } from './sugestoes';
export type FormServico = { nome: string; categoria_id: string; descricao: string; tipos_ids: string[]; unidade: 'servico' | 'hora'; valor: string; custo: string; garantia: string };
const num = (s: string) => Number(String(s).trim().replace(/\./g, (m, o, t) => (t.includes(',') ? '' : m)).replace(',', '.'));
export function validaServico(f: FormServico, tiposEmpresa: string[], existentes: { id?: string; nome: string; categoria_id: string }[], idAtual?: string): string | null {
  if (f.nome.trim().length < 2) return 'Informe o nome do serviço (mínimo 2 caracteres).';
  if (!f.categoria_id) return 'Escolha a categoria.';
  if (existentes.some((e) => e.id !== idAtual && e.categoria_id === f.categoria_id && e.nome.trim().toLowerCase() === f.nome.trim().toLowerCase())) return 'Já existe um serviço com esse nome nessa categoria.';
  const v = f.valor.trim() === '' ? 0 : num(f.valor); if (!Number.isFinite(v) || v < 0) return 'Valor padrão inválido.';
  if (f.custo.trim() !== '') { const c = num(f.custo); if (!Number.isFinite(c) || c < 0) return 'Custo estimado inválido.'; }
  const g = f.garantia.trim() === '' ? 0 : Number(f.garantia); if (!Number.isInteger(g) || g < 0 || g > 3650) return 'Garantia deve ser um número de dias entre 0 e 3650.';
  if (!unidadesPermitidas(tiposEmpresa).includes(f.unidade)) return 'Este tipo de negócio cobra apenas por serviço (sem hora).';
  return null;
}
export const paraNumero = (s: string) => (s.trim() === '' ? 0 : num(s));
// Troca a posição de dois itens e devolve as novas ordens (0..n-1) só dos que mudaram.
export function mover<T extends { id: string }>(lista: T[], id: string, delta: -1 | 1): { id: string; ordem: number }[] {
  const i = lista.findIndex((x) => x.id === id); const j = i + delta; if (i < 0 || j < 0 || j >= lista.length) return [];
  const ids = lista.map((x) => x.id); [ids[i], ids[j]] = [ids[j], ids[i]]; return [i, j].sort((a, b) => a - b).map((k) => ({ id: ids[k], ordem: k }));
}
