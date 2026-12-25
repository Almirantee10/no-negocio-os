import { arred2, kmPercurso, numeroBR, valorKmRegistro } from './fluxo';
import type { Deslocamento } from './queries/os';
// Deslocamento que cada etapa edita: o que está em aberto (KM inicial sem final) ou, se não houver, o último com KM inicial.
export const deslocamentoDeTrabalho = <T extends Pick<Deslocamento, 'km_ini' | 'km_fim'>>(ds: T[]): T | null => ds.find((d) => d.km_ini != null && d.km_fim == null) ?? [...ds].reverse().find((d) => d.km_ini != null) ?? null;
// Regras puras (testadas): valida o KM final contra o inicial e calcula percurso e valor.
export function calcularDeslocamento(kmIni: number, kmFimTxt: string, valorKm: number) {
  const f = numeroBR(kmFimTxt); if (f == null) return { erro: null as string | null, km: null as number | null, valor: null as number | null };
  const p = kmPercurso(kmIni, f);
  if (p === null) return { erro: `O KM final (${f.toLocaleString('pt-BR')}) não pode ser menor que o KM inicial (${kmIni.toLocaleString('pt-BR')}).`, km: null, valor: null };
  return { erro: null, km: p, valor: arred2(valorKmRegistro(p, valorKm)) };
}

