import React from 'react';
import { ListaEmpresas } from '../../src/components/admin/ListaEmpresas';
export default function Empresas() {
  return <ListaEmpresas titulo="Empresas cadastradas" sub="Todas as empresas da plataforma, com situação da assinatura e uso." presets={['novos', 'em_teste', 'ativos', 'vencidas', 'expirados', 'canceladas', 'cortesias', 'sem_acesso', 'sem_uso']} />;
}
