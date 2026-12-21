import React from 'react';
import { router } from 'expo-router';
import { useSessao } from '../../src/lib/queries/sessao';
import { Botao, Cartao, Tela, Texto, Titulo } from '../../src/components/ui';

const ITENS: { t: string; r: string; perm?: string }[] = [
  { t: 'Orçamentos', r: '/orcamentos' }, { t: 'Clientes', r: '/clientes' }, { t: 'Produtos e serviços', r: '/produtos' },
  { t: 'Financeiro', r: '/financeiro', perm: 'financeiro.ver' },
];
export default function Mais() {
  const { empresa, sair, pode } = useSessao();
  return (
    <Tela>
      <Titulo>Mais</Titulo><Texto muted>{empresa?.nome}</Texto>
      {ITENS.filter((i) => !i.perm || pode(i.perm)).map((i) => <Cartao key={i.r} onPress={() => router.push(i.r as any)}><Texto style={{ fontWeight: '700' }}>{i.t}</Texto></Cartao>)}
      <Botao titulo="Sair" variante="secundario" onPress={sair} />
    </Tela>
  );
}
