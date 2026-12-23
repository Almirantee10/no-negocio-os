import React, { useState } from 'react';
import { Erro, Tela, Texto } from '../../src/components/ui';
import { useSessao } from '../../src/lib/queries/sessao';
import { useCadastro } from '../../src/lib/queries/cadastros';
import { CadastroCrud } from '../../src/components/CadastroCrud';
import { CadastrosCabecalho, useCategoriaSel } from '../../src/components/CadastrosCabecalho';
import { Seletor } from '../../src/components/Seletor';

export default function Acessorios() {
  const { pode } = useSessao(); const { catId } = useCategoriaSel(); const tipos = useCadastro('tipos_equipamento'); const [tipo, setTipo] = useState<string | null>(null);
  const daCat = (tipos.data ?? []).filter((x) => x.categoria_id === catId);
  if (!pode('config.editar')) return <Tela><Erro mensagem="Somente o administrador pode alterar este cadastro." /></Tela>;
  const tipoOk = tipo && daCat.some((x) => x.id === tipo) ? tipo : null;
  return <Tela><CadastrosCabecalho aba="acessorios" />
    <Seletor rotulo="Tipo de equipamento (filtro)" titulo="Tipo de equipamento" opcoes={daCat.map((x) => ({ id: x.id, rotulo: x.nome }))} valor={tipoOk} onChange={setTipo} placeholder="Todos os tipos" testID="cad-tipo" />
    <Texto muted>Itens que acompanham o equipamento no recebimento. Sem vínculo, o acessório vale para todos os tipos da categoria. Já usados em O.S.: só desative.</Texto>
    <CadastroCrud tabela="acessorios" cor="#EA580C" icone="flash-outline" singular="acessório" escopo={{ col: 'categoria_id', valor: catId }} tiposVinculo={daCat} filtro={tipoOk ? (a) => !(a.tipos_ids ?? []).length || a.tipos_ids!.includes(tipoOk) : undefined} /></Tela>;
}
