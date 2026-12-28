import { useQuery } from '@tanstack/react-query';
import { supabase } from '../supabase';

// Registro de retirada da O.S. (assistência interna). Mesma chave/consulta usada pelo fluxo e pelo cartão de retirada.
export function useRetiradaOs(osId: string) {
  return useQuery({ queryKey: ['retirada', osId], queryFn: async () => {
    const { data, error } = await supabase.from('os_retirada').select('pronto_em,pronto_por,retirado_em,retirado_por_nome,retirado_documento,estado_conferido,obs,assinatura_path,assinatura_remota_path,assinatura_remota_nome,assinatura_remota_em').eq('os_id', osId).maybeSingle();
    if (error) throw error; return data as any; } });
}
