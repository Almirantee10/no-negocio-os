// Regras puras dos cadastros personalizáveis (tipos de equipamento e acessórios). Sugestões são só ponto de partida editável.
export type CadItem = { id: string; nome: string; ordem: number; ativo: boolean; tipos_ids?: string[]; categoria_id?: string | null; marca_id?: string | null; segmento?: string | null; icone?: string | null; cor?: string | null; descricao?: string | null; personalizada?: boolean };
export const SUGESTOES_TIPOS: Record<string, string[]> = {
  'Eletrônica agrícola': ['Módulo eletrônico', 'Monitor de plantio', 'Monitor de pulverização', 'Antena GPS', 'Chicote elétrico', 'Sensor', 'Controlador eletrônico', 'Central eletrônica', 'Placa eletrônica', 'Motor elétrico', 'Joystick', 'Piloto automático'],
  'Informática e celulares': ['Celular', 'Notebook', 'Computador', 'Televisão', 'Eletrodoméstico', 'Outro'],
};
export const SUGESTOES_ACESSORIOS = ['Cabo de alimentação', 'Chicote elétrico', 'Fonte de alimentação', 'Antena', 'Suporte de fixação', 'Conectores', 'Bateria', 'Carregador', 'Cartão de memória', 'Controle remoto', 'Maleta de transporte'];
export const normNome = (s: string) => s.trim().replace(/\s+/g, ' ');
export const mesmoNome = (a: string, b: string) => normNome(a).toLowerCase() === normNome(b).toLowerCase();
export function filtrarCad<T extends CadItem>(l: T[], busca: string, estado: 'todos' | 'ativos' | 'inativos'): T[] {
  const b = busca.trim().toLowerCase();
  return l.filter((x) => (!b || x.nome.toLowerCase().includes(b)) && (estado === 'todos' || (estado === 'ativos' ? x.ativo : !x.ativo)));
}
// Troca a posição de um item com o vizinho e devolve a nova numeração 0..n-1 (só os que mudaram).
export function mover<T extends CadItem>(l: T[], id: string, dir: -1 | 1): { id: string; ordem: number }[] {
  const i = l.findIndex((x) => x.id === id); const j = i + dir; if (i < 0 || j < 0 || j >= l.length) return [];
  const n = [...l]; [n[i], n[j]] = [n[j], n[i]];
  return n.map((x, k) => ({ id: x.id, ordem: k })).filter((x, k) => l[k].id !== x.id || l[k].ordem !== k);
}
// Acessórios oferecidos para um tipo: os sem vínculo (valem para todos) e os vinculados a ele. Só ativos.
export function acessoriosDoTipo(l: CadItem[], tipoId: string | null): CadItem[] {
  return l.filter((a) => a.ativo && (!(a.tipos_ids ?? []).length || (tipoId != null && a.tipos_ids!.includes(tipoId))));
}
export type AcessorioRec = { id: string; nome: string; qtd: number; obs?: string };
export function textoAcessorios(l: AcessorioRec[], livre: string): string | null {
  const p = l.map((a) => `${a.nome}${a.qtd > 1 ? ` (${a.qtd})` : ''}${a.obs?.trim() ? ` — ${a.obs.trim()}` : ''}`); if (livre.trim()) p.push(livre.trim());
  return p.length ? p.join('; ') : null;
}
// Modelos-base de checklist de recebimento: ponto de partida para qualquer tipo (copiados, depois editáveis).
export const MODELO_ELETRONICA_AGRICOLA = ['Estado físico da carcaça', 'Integridade dos conectores', 'Presença de oxidação', 'Sinais de umidade', 'Sinais de curto-circuito', 'Lacres violados', 'Identificação do número de série', 'Equipamento liga normalmente', 'Comunicação eletrônica', 'Sinais de reparos anteriores'];
