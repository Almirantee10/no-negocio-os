import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useOsMutations } from '../lib/queries/os';
import { useNomesEquipe } from '../lib/queries/equipe';
import { useTheme } from '../lib/useTheme';
import { formatBRL } from '../lib/money';
import { COR_STATUS_FIN, nParcelas, rotuloCondicao, rotuloForma, statusFinanceiro, validarPagamento, type CondPag } from '../lib/pagamento';
import { FORMAS_PAGAMENTO } from '../lib/queries/financeiro';
import { Botao, Cartao, Erro, Sucesso, Texto } from './ui';
import { Folha } from './Apontar';
import { CamposPagamento } from './CamposPagamento';
import { Recebimento } from './Recebimento';
import { dataBR } from './AcoesParcela';

const hojeISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const resumoCond = (j: any) => j ? `${rotuloForma(j.forma)} · ${rotuloCondicao(j.condicao)}${j.vencimento ? ` · venc. ${dataBR(String(j.vencimento))}` : ''}${j.condicao === 'parcelado' && j.parcelas ? ` · ${j.parcelas}x` : ''}${j.obs ? ` · ${j.obs}` : ''}` : '—';

// Cartão financeiro compacto no topo da O.S. finalizada: situação, valores, condições e ações compatíveis com a permissão.
export function CartaoFinanceiroOs({ os, conta, total, podeEditar }: { os: any; conta: any; total: number; podeEditar: boolean }) {
  const t = useTheme(); const m = useOsMutations(); const nomes = useNomesEquipe();
  const [painel, setPainel] = useState<null | 'receber' | 'historico'>(null); const [editando, setEditando] = useState(false);
  const [v, setV] = useState<CondPag>({ forma: 'pix', condicao: 'a_vista', venc: '', parcelas: '2', obs: '' }); const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null);
  const hist = useQuery({ queryKey: ['os-pag-hist', os.id], queryFn: async () => { const { data, error } = await supabase.from('os_pagamento_hist').select('id,user_id,em,anterior,novo,saldo_renegociado').eq('os_id', os.id).order('em', { ascending: false }); if (error) throw error; return data ?? []; } });
  const parcelas = (conta?.parcelas ?? []).filter((p: any) => p.status !== 'cancelada');
  const pags = (conta?.parcelas ?? []).flatMap((p: any) => p.pagamentos ?? []);
  const recebido = Math.round(pags.reduce((a: number, g: any) => a + Number(g.valor), 0) * 100) / 100;
  const faturado = conta ? Number(conta.valor_total) : total; const saldo = Math.max(0, Math.round((faturado - recebido) * 100) / 100);
  const st = conta ? statusFinanceiro(faturado, recebido, parcelas, hojeISO()) : 'recebido'; const cor = COR_STATUS_FIN[st];
  const venc = parcelas.filter((p: any) => Number(p.valor) - Number(p.pago) > 0).map((p: any) => p.vencimento as string).sort()[0] ?? os.venc_pagamento ?? null;
  const abrirEdicao = () => { setErro(null); setV({ forma: os.forma_pagamento ?? 'a_definir', condicao: os.condicao_pagamento ?? 'a_definir', venc: os.venc_pagamento ?? venc ?? '', parcelas: String(os.parcelas_pagamento && os.parcelas_pagamento > 1 ? os.parcelas_pagamento : 2), obs: os.obs_pagamento ?? '' }); setEditando(true); };
  async function salvar() {
    setErro(null); const e = validarPagamento(v); if (e) return setErro(e);
    try { await m.definirPagamento.mutateAsync({ id: os.id, forma: v.forma, condicao: v.condicao, venc: v.venc || null, parcelas: nParcelas(v), obs: v.obs }); setEditando(false); setOk('Condições de pagamento atualizadas com sucesso.'); setTimeout(() => setOk(null), 4000); } catch (x: any) { setErro(x.message); }
  }
  const linha = (r: string, val: string, forte?: boolean, testID?: string) => <View style={{ flex: 1, minWidth: 130 }}><Text style={{ color: t.muted, fontSize: 12 }}>{r}</Text><Text testID={testID} style={{ color: t.fg, fontWeight: forte ? '800' : '600', fontSize: forte ? 17 : 14 }}>{val}</Text></View>;
  return (
    <Cartao testID="cartao-financeiro">
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <Texto style={{ fontWeight: '800', fontSize: 16 }}>Financeiro</Texto>
        <View testID="fin-status" style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: cor.cor + '22' }}><View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: cor.cor }} /><Text style={{ color: cor.cor, fontWeight: '800', fontSize: 13 }}>{cor.rotulo}</Text></View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {linha('Valor total', formatBRL(faturado), true, 'fin-total')}{linha('Recebido', formatBRL(recebido), false, 'fin-recebido')}{linha('Saldo a receber', formatBRL(saldo), true, 'fin-saldo')}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {linha('Forma de pagamento', rotuloForma(os.forma_pagamento))}{linha('Condição', os.condicao_pagamento ? `${rotuloCondicao(os.condicao_pagamento)}${os.condicao_pagamento === 'parcelado' && os.parcelas_pagamento ? ` (${os.parcelas_pagamento}x)` : ''}` : '—')}{linha('Vencimento', venc ? dataBR(String(venc)) : '—')}
      </View>
      {os.obs_pagamento ? <Texto muted style={{ fontSize: 13 }}>{os.obs_pagamento}</Texto> : null}
      {ok ? <Sucesso mensagem={ok} /> : null}
      {conta ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {saldo > 0 && podeEditar ? <Botao titulo="Registrar recebimento" onPress={() => setPainel(painel === 'receber' ? null : 'receber')} style={{ flexGrow: 1, minHeight: 44 }} testID="fin-registrar" /> : null}
        {saldo > 0 && podeEditar ? <Botao titulo="Editar condições de pagamento" variante="secundario" onPress={abrirEdicao} style={{ flexGrow: 1, minHeight: 44 }} testID="fin-editar" /> : null}
        <Botao titulo="Histórico de recebimentos" variante="secundario" onPress={() => setPainel(painel === 'historico' ? null : 'historico')} style={{ flexGrow: 1, minHeight: 44 }} testID="fin-historico" />
      </View> : <Texto muted>Sem conta a receber (valor total zero).</Texto>}
      {conta && saldo <= 0 ? <Texto muted style={{ fontSize: 12 }}>Totalmente recebida: as condições ficam preservadas. Correções só pelo estorno autorizado do recebimento.</Texto> : null}
      {painel === 'receber' && conta ? <Recebimento conta={conta} pode={podeEditar} /> : null}
      {painel === 'historico' && conta ? <View style={{ gap: 6 }} testID="fin-historico-lista">
        <Texto style={{ fontWeight: '700' }}>Recebimentos</Texto>
        {pags.length ? [...pags].sort((a: any, b: any) => new Date(a.pago_em).getTime() - new Date(b.pago_em).getTime()).map((g: any) => <Texto key={g.id} muted style={{ fontSize: 13 }}>{new Date(g.pago_em).toLocaleDateString('pt-BR')} · {Number(g.valor) < 0 ? 'Estorno ' : ''}{formatBRL(Math.abs(Number(g.valor)))} · {FORMAS_PAGAMENTO.find(([i]) => i === g.forma)?.[1] ?? g.forma}</Texto>) : <Texto muted>Nenhum recebimento registrado.</Texto>}
        <Texto style={{ fontWeight: '700', marginTop: 6 }}>Alterações nas condições</Texto>
        {hist.data?.length ? hist.data.map((h: any) => <Texto key={h.id} muted style={{ fontSize: 13 }}>{new Date(h.em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })} · {nomes(h.user_id) ?? 'Usuário'}{'\n'}De: {resumoCond(h.anterior)}{'\n'}Para: {resumoCond(h.novo)}</Texto>) : <Texto muted>Nenhuma alteração após a finalização.</Texto>}
      </View> : null}
      {editando ? <Folha titulo="Editar condições de pagamento" onFechar={() => setEditando(false)} testID="folha-editar-pag">
        <Texto muted style={{ fontSize: 13 }}>Não reabre a O.S., não muda o valor total e preserva os recebimentos já feitos. Só o saldo pendente é renegociado.</Texto>
        <CamposPagamento total={saldo} valor={v} onChange={(x) => setV((a) => ({ ...a, ...x }))} prefixo="edpag" />
        {erro ? <Erro mensagem={erro} /> : null}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Botao titulo="Cancelar" variante="secundario" onPress={() => setEditando(false)} style={{ flex: 1 }} testID="edpag-cancelar" />
          <Botao titulo="Salvar alterações" onPress={() => void salvar()} carregando={m.definirPagamento.isPending} style={{ flex: 1 }} testID="edpag-salvar" />
        </View>
      </Folha> : null}
    </Cartao>
  );
}
