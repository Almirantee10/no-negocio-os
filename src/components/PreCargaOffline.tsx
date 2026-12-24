import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useClientes, useEquipamentos, todasLinhas } from '../lib/queries/clientes';
import { useEquipe } from '../lib/queries/equipe';
import { useCatalogo } from '../lib/queries/catalogo';
import { useTiposECategorias } from '../lib/queries/os';
import { useCadastro, useVinculos } from '../lib/queries/cadastros';
import { useModelos } from '../lib/queries/recebimento';
import { useOnline } from '../lib/useOnline';

// Modo off-line: com internet, baixa em segundo plano o que a tela "Nova O.S." precisa para selecionar
// (clientes, equipamentos, equipe, tipos, categorias, serviços...). Assim os itens aparecem mesmo sem rede.
function Carga() {
  const qc = useQueryClient();
  useCadastro('categorias_equipamento'); useCadastro('tipos_equipamento'); useCadastro('marcas_equipamento'); useCadastro('modelos_equipamento'); useCadastro('acessorios');
  useTiposECategorias(); useEquipe(); useCatalogo(''); useEquipamentos(''); useModelos(); useVinculos();
  const cls = useClientes('');
  // Equipamentos e endereços de TODOS os clientes em poucas consultas; cada cliente fica com a ficha pronta para o modo off-line.
  const n = cls.data?.length ?? 0;
  useEffect(() => {
    if (!n || !cls.data) return; let vivo = true; const lista = cls.data;
    (async () => {
      try {
        const [eqs, ens] = await Promise.all([todasLinhas('equipamentos', '*', 'nome'), todasLinhas('enderecos', '*', 'cliente_id')]);
        if (!vivo) return;
        const porEq = new Map<string, any[]>(); const porEn = new Map<string, any[]>();
        for (const e of eqs) { const l = porEq.get(e.cliente_id) ?? []; l.push(e); porEq.set(e.cliente_id, l); }
        for (const e of ens) { const l = porEn.get(e.cliente_id) ?? []; l.push(e); porEn.set(e.cliente_id, l); }
        for (const c of lista) {
          const chave = ['cliente', c.id]; const atual = qc.getQueryData<any>(chave);
          const novo = { cliente: atual?.cliente ?? c, equipamentos: porEq.get(c.id) ?? [], enderecos: porEn.get(c.id) ?? [], os: atual?.os ?? [], orcamentos: atual?.orcamentos ?? [] };
          qc.setQueryData(chave, novo, { updatedAt: atual ? undefined : 0 });
        }
      } catch { /* sem rede ou erro: tenta de novo na próxima abertura */ }
    })();
    return () => { vivo = false; };
  }, [n, qc]);
  return null;
}
export function PreCargaOffline() { const on = useOnline(); return on ? <Carga /> : null; }
