import React, { useState } from 'react';
import { router } from 'expo-router';
import { useSessao } from '../../src/lib/queries/sessao';
import { supabase } from '../../src/lib/supabase';
import { Botao, Cartao, Chip, Erro, Tela, Texto, Titulo } from '../../src/components/ui';

const ITENS: { t: string; r: string; perm?: string }[] = [
  { t: 'Orçamentos', r: '/orcamentos' }, { t: 'Clientes', r: '/clientes' }, { t: 'Produtos e serviços', r: '/produtos' },
  { t: 'Financeiro', r: '/financeiro', perm: 'financeiro.ver' },
];
export default function Mais() {
  const { empresa, sair, pode, recarregar } = useSessao(); const [erro, setErro] = useState<string | null>(null); const [salvando, setSalvando] = useState(false);
  async function alternarFotos() {
    setErro(null); setSalvando(true);
    const { error } = await supabase.from('empresas').update({ fotos_obrigatorias: !empresa?.fotos_obrigatorias }).eq('id', empresa!.id);
    if (error) setErro('Não foi possível salvar a configuração.'); else await recarregar();
    setSalvando(false);
  }
  return (
    <Tela>
      <Titulo>Mais</Titulo><Texto muted>{empresa?.nome}</Texto>
      {ITENS.filter((i) => !i.perm || pode(i.perm)).map((i) => <Cartao key={i.r} onPress={() => router.push(i.r as any)}><Texto style={{ fontWeight: '700' }}>{i.t}</Texto></Cartao>)}
      {pode('config.editar') ? <Cartao><Texto style={{ fontWeight: '700' }}>Atendimento</Texto><Texto muted>Exigir fotos antes e depois do serviço para finalizar a O.S.</Texto>
        <Chip rotulo={empresa?.fotos_obrigatorias ? '✔ Fotos obrigatórias (tocar para desativar)' : 'Fotos opcionais (tocar para exigir)'} ativo={!!empresa?.fotos_obrigatorias} onPress={salvando ? undefined : alternarFotos} />{erro ? <Erro mensagem={erro} /> : null}</Cartao> : null}
      <Botao titulo="Sair" variante="secundario" onPress={sair} />
    </Tela>
  );
}
