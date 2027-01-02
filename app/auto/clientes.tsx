import React from 'react';
import { Tela } from '../../src/components/ui';
import { AutoCrud } from '../../src/components/AutoCrud';
import type { CampoAuto } from '../../src/lib/auto';

const CAMPOS: CampoAuto[] = [
  { id: 'tipo', rotulo: 'Tipo de cliente', tipo: 'opcoes', obrigatorio: true, opcoes: [{ id: 'pf', rotulo: 'Pessoa física' }, { id: 'pj', rotulo: 'Pessoa jurídica' }] },
  { id: 'nome', rotulo: 'Nome ou razão social', tipo: 'texto', obrigatorio: true, max: 160 }, { id: 'nome_fantasia', rotulo: 'Nome fantasia', tipo: 'texto', max: 160 },
  { id: 'doc', rotulo: 'CPF ou CNPJ', tipo: 'cpfcnpj' }, { id: 'telefone', rotulo: 'Telefone', tipo: 'telefone' }, { id: 'whatsapp', rotulo: 'WhatsApp', tipo: 'telefone' },
  { id: 'email', rotulo: 'E-mail', tipo: 'email', max: 160 }, { id: 'observacoes', rotulo: 'Observações', tipo: 'multilinha', max: 2000 },
];
export default function Clientes() {
  return <Tela><AutoCrud tabela="auto_clientes" singular="cliente" campos={CAMPOS} titulo={(r) => r.nome} subtitulo={(r) => [r.tipo === 'pj' ? 'Pessoa jurídica' : 'Pessoa física', r.whatsapp || r.telefone, r.email].filter(Boolean).join(' · ')} vazio="Nenhum cliente cadastrado ainda. Toque em “Novo cliente”." /></Tela>;
}
