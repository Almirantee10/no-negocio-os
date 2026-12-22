import React from 'react';
import { Cabecalho, Tela } from '../../src/components/ui';
import { FormCliente } from '../../src/components/FormCliente';
export default function NovoCliente() { return <Tela colunas><Cabecalho titulo="Novo cliente" /><FormCliente /></Tela>; }
