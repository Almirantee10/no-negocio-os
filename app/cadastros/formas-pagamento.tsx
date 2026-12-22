import React, { useState } from 'react';
import { View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../src/lib/supabase';
import { useSessao } from '../../src/lib/queries/sessao';
import { FORMAS_PAGAMENTO } from '../../src/lib/queries/financeiro';
import { alternarForma } from '../../src/lib/formasPagamento';
import { Cabecalho, Cartao, Chip, Erro, Sucesso, Tela, Texto } from '../../src/components/ui';

// Formas de pagamento aceitas: só as marcadas aparecem ao registrar recebimentos e ao finalizar a O.S.
export default function FormasPagamento() {
  const { empresa, pode, recarregar } = useSessao() as any; const qc = useQueryClient(); const editar = pode('config.editar');
  const atuais: string[] | null = (empresa as any)?.formas_pagamento ?? null; const todas = FORMAS_PAGAMENTO.map(([i]) => i);
  const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null); const [salvando, setSalvando] = useState(false);
  async function alternar(id: string) {
    setErro(null); setOk(null); const r = alternarForma(todas, atuais, id); if (!Array.isArray(r)) return setErro(r.erro);
    setSalvando(true); const { error } = await supabase.from('empresas').update({ formas_pagamento: r.length === todas.length ? null : r }).eq('id', empresa.id); setSalvando(false);
    if (error) return setErro('Não foi possível salvar. Tente novamente.');
    await recarregar(); void qc.invalidateQueries(); setOk('Formas de pagamento atualizadas.');
  }
  const ativa = (id: string) => !atuais || atuais.length === 0 || atuais.includes(id);
  return (
    <Tela>
      <Cabecalho titulo="Formas de pagamento" />
      <Texto muted>Marque as formas que a sua empresa aceita. Só elas aparecem ao registrar um recebimento. Recebimentos antigos não mudam.</Texto>
      <Cartao testID="formas-lista">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {FORMAS_PAGAMENTO.map(([id, nome]) => <Chip key={id} rotulo={nome} ativo={ativa(id)} onPress={() => (editar && !salvando ? alternar(id) : undefined)} testID={`forma-${id}`} />)}
        </View>
      </Cartao>
      {!editar ? <Texto muted>Só quem gerencia o negócio pode alterar.</Texto> : null}
      {erro ? <Erro mensagem={erro} /> : null}{ok ? <Sucesso mensagem={ok} /> : null}
    </Tela>
  );
}
