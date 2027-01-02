// Regras puras dos cadastros do NO NEGÓCIO Automotivo (validação, normalização e mensagens). Sem dependência de tela.
import { cnpjValido, cpfValido, soDigitos } from './schemas/empresa';

export type TipoCampo = 'texto' | 'multilinha' | 'numero' | 'inteiro' | 'opcoes' | 'cliente' | 'cpfcnpj' | 'telefone' | 'email' | 'placa';
export type OpcaoAuto = { id: string; rotulo: string };
export type CampoAuto = { id: string; rotulo: string; tipo: TipoCampo; obrigatorio?: boolean; opcoes?: OpcaoAuto[]; max?: number; extra?: boolean };

export const ESPECIALIDADES: OpcaoAuto[] = [
  { id: 'mecanica', rotulo: 'Oficina mecânica' }, { id: 'centro_automotivo', rotulo: 'Centro automotivo' }, { id: 'autoeletrica', rotulo: 'Autoelétrica' },
  { id: 'borracharia', rotulo: 'Borracharia' }, { id: 'motos', rotulo: 'Oficina de motocicletas' }, { id: 'ar_condicionado', rotulo: 'Ar-condicionado automotivo' },
  { id: 'funilaria_pintura', rotulo: 'Funilaria e pintura' }, { id: 'estetica', rotulo: 'Estética automotiva' }, { id: 'outras', rotulo: 'Outras manutenções' },
];

export const normalizarPlaca = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7);
export const placaValida = (v: string) => { const p = normalizarPlaca(v); return /^[A-Z]{3}[0-9]{4}$/.test(p) || /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(p); };
export function lerNumero(v: string): number | null {
  const s = String(v ?? '').trim(); if (!s) return null;
  const n = Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s); return Number.isFinite(n) ? n : null;
}
const vazio = (v: unknown) => v == null || String(v).trim() === '';

export function validarCampos(campos: CampoAuto[], valores: Record<string, string>): Record<string, string> {
  const erros: Record<string, string> = {};
  for (const c of campos) {
    const v = valores[c.id] ?? '';
    if (vazio(v)) { if (c.obrigatorio) erros[c.id] = c.tipo === 'cliente' ? 'Escolha o cliente.' : 'Campo obrigatório.'; continue; }
    if (c.max && String(v).length > c.max) erros[c.id] = `Máximo de ${c.max} caracteres.`;
    if (c.tipo === 'cpfcnpj') { const d = soDigitos(v); if (!cpfValido(d) && !cnpjValido(d)) erros[c.id] = 'CPF ou CNPJ inválido.'; }
    else if (c.tipo === 'email' && !/^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/.test(v.trim())) erros[c.id] = 'E-mail inválido.';
    else if (c.tipo === 'placa' && !placaValida(v)) erros[c.id] = 'Placa inválida (ex.: ABC1D23).';
    else if (c.tipo === 'telefone' && soDigitos(v).length < 10) erros[c.id] = 'Telefone inválido.';
    else if (c.tipo === 'numero') { const n = lerNumero(v); if (n == null || n < 0) erros[c.id] = 'Informe um valor válido.'; }
    else if (c.tipo === 'inteiro') { const n = lerNumero(v); if (n == null || n < 0 || !Number.isInteger(n)) erros[c.id] = 'Informe um número inteiro.'; }
  }
  return erros;
}

/** Valores do formulário -> colunas da tabela. Vazio vira null; campos `extra` (de outra tabela) ficam de fora. */
export function montarPayload(campos: CampoAuto[], valores: Record<string, string>): Record<string, unknown> {
  const o: Record<string, unknown> = {};
  for (const c of campos) {
    if (c.extra) continue;
    const v = (valores[c.id] ?? '').trim();
    if (!v) { o[c.id] = c.tipo === 'numero' && c.obrigatorio ? 0 : null; continue; }
    o[c.id] = c.tipo === 'numero' || c.tipo === 'inteiro' ? lerNumero(v) : c.tipo === 'placa' ? normalizarPlaca(v) : c.tipo === 'cpfcnpj' ? v : v;
  }
  return o;
}

export function mensagemErroAuto(e: { code?: string; message?: string } | null | undefined): string {
  const m = e?.message ?? '';
  if (m.includes('LOS80')) return 'Sua assinatura não está ativa. Assine um plano para continuar cadastrando.';
  if (e?.code === '23505') return /placa/i.test(m) ? 'Já existe um veículo com esta placa.' : /doc/i.test(m) ? 'Já existe um cliente com este CPF/CNPJ.' : /nome/i.test(m) ? 'Já existe um cadastro com este nome.' : /codigo/i.test(m) ? 'Já existe uma peça com este código.' : 'Este cadastro já existe.';
  if (e?.code === '42501' || /row-level security|permission denied/i.test(m)) return 'Você não tem permissão para esta ação.';
  if (e?.code === '23503') return 'Cadastro vinculado não encontrado. Atualize a tela e tente de novo.';
  if (e?.code === '23514') return 'Algum valor informado não é aceito. Confira os campos.';
  return 'Não foi possível salvar agora. Tente novamente.';
}
