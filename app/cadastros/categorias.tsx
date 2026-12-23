import React from 'react';
import { Erro, Tela, Texto } from '../../src/components/ui';
import { useSessao } from '../../src/lib/queries/sessao';
import { CadastroCrud } from '../../src/components/CadastroCrud';
import { CadastrosCabecalho } from '../../src/components/CadastrosCabecalho';

export default function Categorias() {
  const { pode } = useSessao();
  if (!pode('config.editar')) return <Tela><Erro mensagem="Somente o administrador pode alterar este cadastro." /></Tela>;
  return <Tela><CadastrosCabecalho aba="categorias" semCategoria />
    <Texto muted>Deixe ativas só as categorias com as quais sua empresa trabalha: as demais somem da abertura da O.S. Categorias com equipamentos não podem ser excluídas, só desativadas.</Texto>
    <CadastroCrud tabela="categorias_equipamento" cor="#2563EB" icone="albums-outline" singular="categoria" titulo="Categorias" /></Tela>;
}
