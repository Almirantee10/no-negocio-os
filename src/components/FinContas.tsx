import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useSessao } from '../lib/queries/sessao';
import { useContasBancarias, useRecebimentoMut } from '../lib/queries/financeiro';
import { useTheme } from '../lib/useTheme';
import { formatBRL, parseBRL } from '../lib/money';
import { Botao, Campo, Cartao, Carregando, Erro, Sucesso, Texto } from './ui';

export function FinContas() {
  const t = useTheme(); const { pode, empresa } = useSessao(); const contas = useContasBancarias(); const m = useRecebimentoMut();
  const entradas = useQuery({ queryKey: ['contas-entradas', empresa?.id], enabled: !!empresa, queryFn: async () => {
    const { data, error } = await supabase.from('pagamentos').select('conta_id,valor').not('conta_id', 'is', null); if (error) throw error;
    const r: Record<string, number> = {}; for (const x of data ?? []) r[(x as any).conta_id] = (r[(x as any).conta_id] ?? 0) + Number((x as any).valor); return r; } });
  const [nome, setNome] = useState(''); const [saldo, setSaldo] = useState(''); const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null);
  async function criar() {
    setErro(null); setOk(null); if (!nome.trim()) return setErro('Informe o nome da conta.');
    const s = saldo.trim() ? parseBRL(saldo) : 0; if (!Number.isFinite(s)) return setErro('Saldo inicial inválido.');
    try { await m.criarConta.mutateAsync({ nome, saldo: s }); setNome(''); setSaldo(''); setOk('Conta salva.'); } catch (e: any) { setErro(e.message); }
  }
  return (
    <View style={{ gap: 12 }}>
      <Texto muted>Contas para organizar de onde vem o dinheiro. O saldo mostrado é o registrado no app (saldo inicial + recebimentos lançados nela), não o saldo real do banco.</Texto>
      {contas.isLoading ? <Carregando /> : contas.error ? <Erro mensagem="Não foi possível carregar as contas." onTentar={() => contas.refetch()} /> : null}
      {(contas.data ?? []).map((c) => { const e = entradas.data?.[c.id] ?? 0; return (
        <Cartao key={c.id} testID={`conta-${c.nome}`}>
          <Text style={{ color: t.fg, fontWeight: '800', fontSize: 16 }}>{c.nome}</Text>
          <Texto muted>Saldo inicial {formatBRL(c.saldo_inicial)} · Recebimentos lançados {formatBRL(e)}</Texto>
          <Text style={{ color: t.fg, fontWeight: '800' }}>Saldo registrado no app: {formatBRL(c.saldo_inicial + e)}</Text>
        </Cartao>); })}
      {!contas.isLoading && !contas.data?.length ? <Texto muted>Nenhuma conta cadastrada. Se preferir, você pode receber sem informar conta.</Texto> : null}
      {pode('financeiro.editar') ? <Cartao>
        <Text style={{ color: t.fg, fontWeight: '800' }}>Nova conta</Text>
        <Campo rotulo="Nome (ex.: Conta Pix, Caixa, Banco X)" value={nome} onChangeText={setNome} testID="conta-nome" />
        <Campo rotulo="Saldo inicial (R$)" value={saldo} onChangeText={setSaldo} keyboardType="decimal-pad" testID="conta-saldo" />
        {erro ? <Erro mensagem={erro} /> : null}{ok ? <Sucesso mensagem={ok} /> : null}
        <Botao titulo="Salvar conta" onPress={criar} carregando={m.criarConta.isPending} testID="conta-salvar" />
      </Cartao> : null}
    </View>
  );
}
