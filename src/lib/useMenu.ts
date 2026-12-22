import { useMemo } from 'react';
import { useSessao } from './queries/sessao';
import { menuVisivel } from './navegacao';
import { tiposDaEmpresa } from './tiposNegocio';
import { useEhAdmin } from './queries/assinatura';

// Menu do usuário logado: o mesmo para o celular (Mais) e para o computador (menu lateral).
export function useMenu() {
  const { pode, empresa, carregando } = useSessao();
  const tipos = tiposDaEmpresa(empresa as any); const plano = (empresa as any)?.plano ?? null;
  const adm = useEhAdmin().data === true;
  const grupos = useMemo(() => menuVisivel({ pode, tipos, plano, admin: adm }), [pode, tipos.join(','), plano, adm]);
  return { grupos, carregando: carregando || !empresa };
}
