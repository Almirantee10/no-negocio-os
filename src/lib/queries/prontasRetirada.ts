import { useQuery } from '@tanstack/react-query';
import { supabase } from '../supabase';
import { useSessao } from './sessao';

// O.S. com o serviço pronto e o equipamento ainda não retirado (situação operacional, independente do pagamento).
export function useProntasRetirada() {
  const { empresa } = useSessao() as any;
  return useQuery({ queryKey: ['os', 'prontas-retirada', empresa?.id], enabled: !!empresa, queryFn: async () => {
    const { data, error } = await supabase.from('os_retirada').select('os_id,pronto_em').not('pronto_em', 'is', null).is('retirado_em', null); if (error) throw error;
    return new Map(((data ?? []) as { os_id: string; pronto_em: string }[]).map((r) => [r.os_id, r.pronto_em])); } });
}
export type DadosPronta = { equip: string; marcaModelo: string; total: number; whatsapp: string | null; concluido: string | null };
export function useDadosProntas(ids: string[]) {
  const chave = [...ids].sort().join(',');
  return useQuery({ queryKey: ['os', 'dados-prontas', chave], enabled: ids.length > 0, queryFn: async () => {
    const [a, b] = await Promise.all([
      supabase.from('ordens_servico').select('id,encerrado_em,clientes(whatsapp),equipamentos(nome,marca,modelo)').in('id', ids),
      supabase.from('os_totais').select('os_id,total').in('os_id', ids)]);
    if (a.error) throw a.error; const tot = new Map(((b.data ?? []) as any[]).map((t) => [t.os_id, Number(t.total)]));
    return new Map(((a.data ?? []) as any[]).map((o) => [o.id, { equip: o.equipamentos?.nome ?? '', marcaModelo: [o.equipamentos?.marca, o.equipamentos?.modelo].filter(Boolean).join(' '), total: tot.get(o.id) ?? 0, whatsapp: o.clientes?.whatsapp ?? null, concluido: o.encerrado_em } as DadosPronta])); } });
}
