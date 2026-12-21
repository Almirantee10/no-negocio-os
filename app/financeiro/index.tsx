import React, { useState } from 'react';
import { router } from 'expo-router';
import { View } from 'react-native';
import { useSessao } from '../../src/lib/queries/sessao';
import { useFinMutations, usePagar, useReceber, useResumo, vencida } from '../../src/lib/queries/financeiro';
import { formatBRL, parseBRL } from '../../src/lib/money';
import { FORMAS } from '../../src/components/Recebimento';
import { PixQr } from '../../src/components/PixQr';
import { Botao, Cabecalho, Campo, Cartao, Carregando, Chip, Erro, EstadoVazio, Sucesso, Tela, Texto, Titulo } from '../../src/components/ui';

const hoje = new Date(); const ym = hoje.toISOString().slice(0, 7);
const dataBR = (d: string) => d.split('-').reverse().join('/');

export default function Financeiro() {
  const { pode, empresa } = useSessao(); const [aba, setAba] = useState<'receber' | 'pagar'>('receber');
  const ini = `${ym}-01`; const fim = hoje.toISOString().slice(0, 10);
  const resumo = useResumo(ini, fim); const rec = useReceber(); const pag = usePagar(); const m = useFinMutations();
  const [sel, setSel] = useState<string | null>(null); const [valor, setValor] = useState(''); const [forma, setForma] = useState('pix'); const [pixId, setPixId] = useState<string | null>(null);
  const [nova, setNova] = useState(false); const [d, setD] = useState({ descricao: '', valor: '', vencimento: fim, fornecedor: '' });
  const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null);
  if (!pode('financeiro.ver')) return <Tela><Cabecalho titulo="Financeiro" /><Erro mensagem="Você não tem permissão para ver o financeiro." /></Tela>;
  const editar = pode('financeiro.editar'); const r = resumo.data;

  async function receber(p: { id: string; valor: number; pago: number }) {
    setErro(null); setOk(null); const v = parseBRL(valor || String(p.valor - p.pago));
    if (!(v > 0)) return setErro('Informe um valor maior que zero.');
    try { await m.receber.mutateAsync({ parcela: p.id, valor: v, forma }); setOk('Recebimento registrado.'); setSel(null); setValor(''); } catch (e: any) { setErro(e.message); }
  }
  async function salvarDespesa() {
    setErro(null); setOk(null); const v = parseBRL(d.valor);
    if (!d.descricao.trim()) return setErro('Informe a descrição da despesa.'); if (!(v > 0)) return setErro('Informe um valor maior que zero.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.vencimento)) return setErro('Vencimento deve estar no formato AAAA-MM-DD.');
    try { await m.criarDespesa.mutateAsync({ descricao: d.descricao.trim(), valor: v, vencimento: d.vencimento, fornecedor: d.fornecedor.trim() }); setOk('Despesa salva.'); setNova(false); setD({ descricao: '', valor: '', vencimento: fim, fornecedor: '' }); } catch (e: any) { setErro(e.message); }
  }

  return (
    <Tela>
      <Cabecalho titulo="Financeiro" />
      <Cartao>
        <Texto muted>Mês atual — faturamento (O.S. concluídas) é diferente de recebimento (dinheiro que entrou).</Texto>
        {resumo.isLoading ? <Carregando /> : resumo.error ? <Erro mensagem="Não foi possível carregar o resumo." onTentar={() => resumo.refetch()} /> : r ? <>
          <Texto>Faturado: <Texto style={{ fontWeight: '800' }}>{formatBRL(r.faturado)}</Texto></Texto>
          <Texto>Recebido: <Texto style={{ fontWeight: '800' }}>{formatBRL(r.recebido)}</Texto></Texto>
          <Texto>A receber: <Texto style={{ fontWeight: '800' }}>{formatBRL(r.a_receber)}</Texto> · Vencido: <Texto style={{ fontWeight: '800', color: r.vencido > 0 ? '#d33' : undefined }}>{formatBRL(r.vencido)}</Texto></Texto>
          <Texto>Despesas pagas: <Texto style={{ fontWeight: '800' }}>{formatBRL(r.despesas)}</Texto> · Lucro estimado (caixa): <Texto style={{ fontWeight: '800' }}>{formatBRL(r.lucro_estimado)}</Texto></Texto>
        </> : null}
      </Cartao>
      <View style={{ flexDirection: 'row', gap: 8 }}><Chip rotulo="A receber" ativo={aba === 'receber'} onPress={() => setAba('receber')} /><Chip rotulo="A pagar" ativo={aba === 'pagar'} onPress={() => setAba('pagar')} /></View>
      {ok ? <Sucesso mensagem={ok} /> : null}{erro ? <Erro mensagem={erro} /> : null}

      {aba === 'receber' ? (rec.isLoading ? <Carregando /> : rec.error ? <Erro mensagem="Não foi possível carregar." onTentar={() => rec.refetch()} /> : !rec.data?.length ? <EstadoVazio titulo="Nada a receber" texto="Quando você finalizar uma O.S., o valor aparece aqui." /> :
        rec.data.map((p) => { const v = vencida(p.vencimento, p.status); const saldo = p.valor - p.pago; const c = p.contas_receber; return (
          <Cartao key={p.id}>
            <Texto style={{ fontWeight: '700' }}>{c?.clientes?.nome} {c?.ordens_servico ? `· O.S. #${c.ordens_servico.numero}` : ''}</Texto>
            <Texto>Parcela {p.numero} · {formatBRL(p.valor)} · saldo {formatBRL(saldo)}</Texto>
            <Texto style={{ color: v ? '#d33' : undefined, fontWeight: v ? '800' : '400' }}>{v ? 'VENCIDA em ' : 'Vence em '}{dataBR(p.vencimento)}</Texto>
            {p.status === 'parcial' ? <Texto muted>Pagamento parcial: recebido {formatBRL(p.pago)}</Texto> : null}
            {editar ? (sel === p.id ? <>
              <Campo rotulo={`Valor recebido (saldo ${formatBRL(saldo)})`} value={valor} onChangeText={setValor} keyboardType="decimal-pad" />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{FORMAS.map(([i, n]) => <Chip key={i} rotulo={n} ativo={forma === i} onPress={() => setForma(i)} />)}</View>
              <Botao titulo="Confirmar recebimento" onPress={() => receber(p)} carregando={m.receber.isPending} />
              <Botao titulo="Fechar" variante="secundario" onPress={() => setSel(null)} />
            </> : <Botao titulo="Registrar recebimento" variante="secundario" onPress={() => { setSel(p.id); setValor(''); setErro(null); }} style={{ minHeight: 44 }} />) : null}
            {empresa?.chave_pix ? (pixId === p.id ? <><PixQr chave={empresa.chave_pix} valor={saldo} nome={empresa.nome} cidade={empresa.endereco?.cidade ?? 'BRASIL'} txid={`OS${c?.ordens_servico?.numero ?? ''}P${p.numero}`} /><Botao titulo="Ocultar Pix" variante="secundario" onPress={() => setPixId(null)} style={{ minHeight: 44 }} /></> : <Botao titulo="Gerar QR Pix" variante="secundario" onPress={() => setPixId(p.id)} style={{ minHeight: 44 }} />) : <Texto muted>Cadastre a chave Pix da empresa para gerar o QR Pix.</Texto>}
            {c?.os_id ? <Botao titulo="Abrir O.S." variante="secundario" onPress={() => router.push(`/os/${c.os_id}`)} style={{ minHeight: 44 }} /> : null}
          </Cartao>); })) : (<>
        {editar ? (nova ? <Cartao>
          <Titulo>Nova despesa</Titulo>
          <Campo rotulo="Descrição *" value={d.descricao} onChangeText={(v) => setD({ ...d, descricao: v })} />
          <Campo rotulo="Valor (R$) *" value={d.valor} onChangeText={(v) => setD({ ...d, valor: v })} keyboardType="decimal-pad" />
          <Campo rotulo="Vencimento (AAAA-MM-DD)" value={d.vencimento} onChangeText={(v) => setD({ ...d, vencimento: v })} />
          <Campo rotulo="Fornecedor" value={d.fornecedor} onChangeText={(v) => setD({ ...d, fornecedor: v })} />
          <Botao titulo="Salvar despesa" onPress={salvarDespesa} carregando={m.criarDespesa.isPending} />
          <Botao titulo="Cancelar" variante="secundario" onPress={() => setNova(false)} />
        </Cartao> : <Botao titulo="+ Nova despesa" onPress={() => { setNova(true); setOk(null); }} />) : null}
        {pag.isLoading ? <Carregando /> : pag.error ? <Erro mensagem="Não foi possível carregar." onTentar={() => pag.refetch()} /> : !pag.data?.length ? <EstadoVazio titulo="Nenhuma despesa" texto="Cadastre peças, combustível e outros custos." /> :
          pag.data.map((x) => { const v = vencida(x.vencimento, x.status); return (
            <Cartao key={x.id}>
              <Texto style={{ fontWeight: '700' }}>{x.descricao} · {formatBRL(x.valor)}</Texto>
              {x.fornecedor ? <Texto muted>{x.fornecedor}</Texto> : null}
              <Texto style={{ color: v ? '#d33' : undefined, fontWeight: v ? '800' : '400' }}>{x.status === 'paga' ? `Paga em ${dataBR((x.pago_em ?? '').slice(0, 10))}` : `${v ? 'VENCIDA em ' : 'Vence em '}${dataBR(x.vencimento)}`}</Texto>
              {editar && x.status === 'aberta' ? <Botao titulo="Dar baixa (paga)" variante="secundario" onPress={() => m.pagarDespesa.mutate(x.id, { onSuccess: () => setOk('Despesa baixada.'), onError: (e: any) => setErro(e.message) })} style={{ minHeight: 44 }} /> : null}
            </Cartao>); })}
      </>)}
    </Tela>
  );
}
