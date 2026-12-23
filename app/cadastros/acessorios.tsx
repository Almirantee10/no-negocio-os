import React from 'react';
import { Erro, Tela, Texto } from '../../src/components/ui';
import { useSessao } from '../../src/lib/queries/sessao';
import { CadastroCrud } from '../../src/components/CadastroCrud';
import { CadastrosCabecalho, useCategoriaSel } from '../../src/components/CadastrosCabecalho';

export default function Acessorios() {
  const { pode } = useSessao(); const { catId } = useCategoriaSel();
  if (!pode('config.editar')) return <Tela><Erro mensagem="Somente o administrador pode alterar este cadastro." /></Tela>;
  return <Tela><CadastrosCabecalho aba="acessorios" />
    <Texto muted>Biblioteca de acessórios da categoria: cadastre cada um uma única vez. Para definir quais pertencem a cada equipamento, use "Acessórios vinculados" em Equipamentos. Desativar impede o uso em novas O.S.; já usados em O.S. não podem ser excluídos.</Texto>
    <CadastroCrud tabela="acessorios" cor="#EA580C" icone="flash-outline" singular="acessório" escopo={{ col: 'categoria_id', valor: catId }} /></Tela>;
}
