// Soluções oferecidas na página inicial do site. As 3 disponíveis mapeiam para o tipo de negócio da plataforma.
import { tipoValido, type TipoNegocio } from './tiposNegocio';
export type Solucao = { id: string; tipo: TipoNegocio | null; titulo: string; chamada: string; descricao: string; icone: string; disponivel: boolean; nome: string; curta: string };
export const SOLUCOES: Solucao[] = [
  { id: 'agro', tipo: 'agro', titulo: 'Mecânicos agrícolas', chamada: 'O.S. para mecânicos agrícolas', descricao: 'Gestão de atendimentos em campo, horas trabalhadas, deslocamentos, quilometragem, peças, manutenção de máquinas agrícolas e financeiro.', icone: 'tractor', disponivel: true, nome: 'Mecânicos agrícolas', curta: 'Atendimentos em campo, horas e KM.' },
  { id: 'urbano', tipo: 'urbano', titulo: 'Prestadores de serviços urbanos', chamada: 'O.S. para prestadores de serviços urbanos', descricao: 'Gestão de serviços de ar-condicionado, elétrica, refrigeração, instalações, manutenção residencial, comercial e demais prestadores de serviços.', icone: 'wrench', disponivel: true, nome: 'Serviços urbanos', curta: 'Instalações, reparos e manutenção.' },
  { id: 'interna', tipo: 'interna', titulo: 'Assistência técnica', chamada: 'O.S. para assistência técnica', descricao: 'Recebimento de equipamentos, checklist de entrada, diagnóstico, orçamento, aprovação, reparo, entrega e garantia. Indicado para celulares, computadores, eletrodomésticos e equipamentos eletrônicos.', icone: 'monitor-cellphone', disponivel: true, nome: 'Assistência técnica', curta: 'Equipamentos, diagnósticos e reparos.' },
  { id: 'transporte', tipo: null, titulo: 'Transportadoras e aluguel de equipamentos', chamada: 'O.S. para transportadoras e aluguel de equipamentos', descricao: 'Nova solução em desenvolvimento.', icone: 'truck-outline', disponivel: false, nome: 'Transportadoras e locadoras', curta: 'Em breve' },
];
export const rotaCadastro = (s: Solucao) => (s.tipo ? `/cadastro?segmento=${s.tipo}` : '/cadastro');
// Segmento vindo da URL ou do cadastro: aceita só os tipos existentes (nunca confia no valor cru).
export function segmentoInicial(v: unknown): TipoNegocio | null { return typeof v === 'string' && tipoValido(v) ? v : null; }
