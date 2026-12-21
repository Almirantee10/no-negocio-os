import React, { useCallback, useEffect, useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { PORTAL_FN } from '../../src/lib/links';
import { formatBRL } from '../../src/lib/money';
import { Botao, Campo, Cartao, Carregando, Erro, Sucesso, Tela, Texto, Titulo } from '../../src/components/ui';

async function chamar(token: string, acao: string, nome?: string) {
  const r = await fetch(PORTAL_FN, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, acao, nome }) });
  if (r.status === 404) return { naoEncontrado: true as const };
  if (!r.ok) throw new Error('falha');
  return { dados: await r.json() };
}

export default function Portal() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const [d, setD] = useState<any>(null); const [estado, setEstado] = useState<'carregando' | 'ok' | 'nao' | 'erro'>('carregando'); const [nome, setNome] = useState(''); const [enviando, setEnviando] = useState(false); const [msg, setMsg] = useState<string | null>(null);
  const carregar = useCallback(async () => {
    setEstado('carregando');
    try { const r = await chamar(token, 'ver'); if ('naoEncontrado' in r) setEstado('nao'); else { setD(r.dados); setEstado('ok'); } } catch { setEstado('erro'); }
  }, [token]);
  useEffect(() => { void carregar(); }, [carregar]);
  async function decidir(acao: 'aprovar' | 'recusar') {
    if (!nome.trim()) return setMsg('Informe seu nome para confirmar.');
    setEnviando(true); setMsg(null);
    try { const r = await chamar(token, acao, nome); if ('naoEncontrado' in r) setMsg('Este orçamento não pode mais ser alterado (já respondido ou vencido).'); else { setD(r.dados); setMsg(acao === 'aprovar' ? 'Orçamento aprovado. Obrigado!' : 'Orçamento recusado.'); } }
    catch { setMsg('Não foi possível enviar sua resposta. Tente novamente.'); }
    setEnviando(false);
  }
  if (estado === 'carregando') return <Tela><Carregando /></Tela>;
  if (estado === 'erro') return <Tela><Erro mensagem="Não foi possível abrir o orçamento agora." onTentar={carregar} /></Tela>;
  if (estado === 'nao') return <Tela><Titulo>Link indisponível</Titulo><Texto muted>Este link expirou, foi cancelado ou não existe. Peça um novo link a quem enviou.</Texto></Tela>;
  const o = d.orcamento; const aberto = ['enviado', 'visualizado'].includes(o.status);
  return (
    <Tela>
      <Texto muted>{d.empresa.nome}</Texto>
      <Titulo>Orçamento #{o.numero}</Titulo>
      <Texto>Olá, {d.cliente.nome}</Texto>
      {o.descricao ? <Texto>{o.descricao}</Texto> : null}
      {d.itens.map((i: any, k: number) => <Cartao key={k}><Texto>{i.descricao}</Texto><Texto muted>{Number(i.qtd)} × {formatBRL(Number(i.valor_unit))}</Texto></Cartao>)}
      {Number(o.desconto) > 0 ? <Texto muted>Desconto: {formatBRL(Number(o.desconto))}</Texto> : null}
      <Titulo>Total {formatBRL(Number(o.total))}</Titulo>
      {o.validade ? <Texto muted>Válido até {o.validade}</Texto> : null}
      {o.condicoes_pagamento ? <Texto muted>Pagamento: {o.condicoes_pagamento}</Texto> : null}
      {o.garantia ? <Texto muted>Garantia: {o.garantia}</Texto> : null}
      {d.empresa.chave_pix ? <Cartao><Texto muted>Pagamento por Pix</Texto><Texto style={{ fontWeight: '700' }}>{d.empresa.chave_pix}</Texto></Cartao> : null}
      {msg ? (msg.includes('aprovado') || msg.includes('recusado') ? <Sucesso mensagem={msg} /> : <Erro mensagem={msg} />) : null}
      {aberto ? <>
        <Campo rotulo="Seu nome" value={nome} onChangeText={setNome} testID="portal-nome" />
        <Botao titulo="Aprovar orçamento" onPress={() => decidir('aprovar')} carregando={enviando} />
        <Botao titulo="Recusar" variante="secundario" onPress={() => decidir('recusar')} desabilitado={enviando} />
      </> : <Texto muted>Situação: {o.status === 'aprovado' || o.status === 'convertido' ? 'aprovado' : o.status}</Texto>}
    </Tela>
  );
}
