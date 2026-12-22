// Máscaras de entrada (lógica pura). O valor guardado nos formulários é validado sempre por dígitos.
const d = (v: string) => v.replace(/\D/g, '');
export function mascaraCpfCnpj(v: string): string {
  const s = d(v).slice(0, 14);
  if (s.length <= 11) return s.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1-$2');
  return s.replace(/^(\d{2})(\d)/, '$1.$2').replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1/$2').replace(/(\d{4})(\d)/, '$1-$2');
}
export function mascaraTelefone(v: string): string {
  let s = d(v); if (s.startsWith('55') && s.length > 11) s = s.slice(2); s = s.slice(0, 11);
  if (s.length <= 2) return s ? `(${s}` : '';
  if (s.length <= 6) return `(${s.slice(0, 2)}) ${s.slice(2)}`;
  if (s.length <= 10) return `(${s.slice(0, 2)}) ${s.slice(2, 6)}-${s.slice(6)}`;
  return `(${s.slice(0, 2)}) ${s.slice(2, 7)}-${s.slice(7)}`;
}
export function mascaraCep(v: string): string { const s = d(v).slice(0, 8); return s.length > 5 ? `${s.slice(0, 5)}-${s.slice(5)}` : s; }
export type Mascara = 'cpfcnpj' | 'telefone' | 'cep';
export const aplicarMascara = (m: Mascara, v: string) => (m === 'cpfcnpj' ? mascaraCpfCnpj(v) : m === 'telefone' ? mascaraTelefone(v) : mascaraCep(v));
