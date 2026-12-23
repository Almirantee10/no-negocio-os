import React from 'react';
import { Cabecalho, Erro, Tela, Texto } from '../../src/components/ui';
import { useSessao } from '../../src/lib/queries/sessao';
import { useCadastro } from '../../src/lib/queries/cadastros';
import { CadastroCrud } from '../../src/components/CadastroCrud';
import { SUGESTOES_ACESSORIOS } from '../../src/lib/cadastros';

export default function Acessorios() {
  const { pode } = useSessao(); const tipos = useCadastro('tipos_equipamento');
  if (!pode('config.editar')) return <Tela><Cabecalho titulo="Acessórios recebidos" /><Erro mensagem="Somente o administrador pode alterar este cadastro." /></Tela>;
  return <Tela><Cabecalho titulo="Acessórios recebidos" />
    <Texto muted>Itens que acompanham o equipamento no recebimento. Vincule a tipos específicos ou deixe sem vínculo para valer para todos. Acessórios já usados em O.S. só podem ser desativados.</Texto>
    <CadastroCrud tabela="acessorios" cor="#EA580C" icone="flash-outline" singular="acessório" sugestoes={SUGESTOES_ACESSORIOS} tiposVinculo={tipos.data ?? []} /></Tela>;
}
