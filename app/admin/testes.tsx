import React from 'react';
import { ListaEmpresas } from '../../src/components/admin/ListaEmpresas';
export default function Testes() {
  return <ListaEmpresas titulo="Clientes em teste" sub="Acompanhe os testes gratuitos e entre em contato antes de vencerem." presets={['novos', 'em_teste', 'teste_3d', 'teste_hoje', 'expirados', 'convertidos']} presetPadrao="em_teste"
    colunasPadrao={['nome', 'proprietario', 'email', 'whatsapp', 'criado', 'trial_fim', 'dias', 'plano', 'status', 'ult_acesso', 'resp']} />;
}
