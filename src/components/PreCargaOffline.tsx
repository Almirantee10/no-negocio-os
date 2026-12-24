import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useClientes, useEquipamentos, buscarCliente } from '../lib/queries/clientes';
import { useEquipe } from '../lib/queries/equipe';
import { useCatalogo } from '../lib/queries/catalogo';
import { useTiposECategorias } from '../lib/queries/os';
import { useCadastro } from '../lib/queries/cadastros';
import { useModelos } from '../lib/queries/recebimento';
import { useOnline } from '../lib/useOnline';

// Modo off-line: com internet, baixa em segundo plano o que a tela "Nova O.S." precisa para selecionar
// (clientes, equipamentos, equipe, tipos, categorias, serviços...). Assim os itens aparecem mesmo sem rede.
function Carga() {
  const qc = useQueryClient();
  useCadastro('categorias_equipamento'); useCadastro('tipos_equipamento'); useCadastro('marcas_equipamento'); useCadastro('modelos_equipamento'); useCadastro('acessorios');
  useTiposECategorias(); useEquipe(); useCatalogo(''); useEquipamentos(''); useModelos();
  const cls = useClientes('');
  const ids = (cls.data ?? []).slice(0, 40).map((c) => c.id).join(',');
  useEffect(() => {
    if (!ids) return; let vivo = true;
    (async () => {
      for (const id of ids.split(',')) {
        if (!vivo) return;
        try { await qc.prefetchQuery({ queryKey: ['cliente', id], queryFn: () => buscarCliente(id), staleTime: 10 * 60_000 }); } catch { /* segue */ }
      }
    })();
    return () => { vivo = false; };
  }, [ids, qc]);
  return null;
}
export function PreCargaOffline() { const on = useOnline(); return on ? <Carga /> : null; }
