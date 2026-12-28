import { ContaDoDocumento } from '../../src/components/ContaDoDocumento';
import React, { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Linking, Platform } from 'react-native';
import { statusEfetivo, useAcaoOrcamento, useExcluirOrcamento, useOrcamento } from '../../src/lib/queries/orcamentos';
import { useSessao } from '../../src/lib/queries/sessao';
import { portalUrl } from '../../src/lib/links';
import { whatsappLink } from '../../src/lib/schemas/cliente';
import { formatBRL } from '../../src/lib/money';
import { FormOrcamento } from '../../src/components/FormOrcamento';
import { AcoesPdf } from '../../src/components/AcoesPdf';
import { AprovacaoOrcamento } from '../../src/components/AprovacaoOrcamento';
import { ROTULO_FORMA } from '../../src/lib/aprovacao';
import { MenuAcoes } from '../../src/components/MenuAcoes';
import { BotaoExcluir } from '../../src/components/BotaoExcluir';
import { Botao, Cabecalho, Cartao, Carregando, Erro, Sucesso, Tela, Texto, Titulo } from '../../src/components/ui';
import { ROTULO } from './index';

export default function OrcamentoDetalhe() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, isLoading, error, refetch } = useOrcamento(id);
  const { pode, empresa } = useSessao(); const acao = useAcaoOrcamento(); const excluirOrc = useExcluirOrcamento(); const [excluindo, setExcluindo] = useState(false);
  const [editando, setEditando] = useState(false); const [link, setLink] = useState<string | null>(null); const [msg, setMsg] = useState<string | null>(null); const [erro, setErro] = useState<string | null>(null);
  if (isLoading) return <Tela><Cabecalho titulo="Orçamento" /><Carregando /></Tela>;
  if (error || !data) return <Tela><Cabecalho titulo="Orçamento" /><Erro mensagem="Não foi possível carregar o orçamento." onTentar={() => refetch()} /></Tela>;
  const { orc, itens, total } = data; const st = statusEfetivo(orc); const editavel = ['rascunho', 'enviado', 'visualizado'].includes(orc.status);
  const run = async (fn: () => Promise<unknown>, ok?: string) => { setErro(null); setMsg(null); try { await fn(); if (ok) setMsg(ok); } catch (e: any) { setErro(e.message); } };

  async function enviar() {
    await run(async () => {
      const token = await acao.token.mutateAsync(orc.id); const url = portalUrl(token); setLink(url);
      if (orc.status === 'rascunho') await acao.status.mutateAsync({ id: orc.id, status: 'enviado' });
      const texto = `Olá, ${orc.clientes.nome}! Segue o orçamento #${orc.numero} de ${empresa?.nome}: ${url}`;
      if (orc.clientes.whatsapp) await Linking.openURL(whatsappLink(orc.clientes.whatsapp, texto));
    }, 'Link gerado. Compartilhe com o cliente.');
  }
  if (editando) return <Tela colunas><Cabecalho titulo={`Editar #${orc.numero}`} /><FormOrcamento inicial={data} /></Tela>;
  return (
    <Tela>
      <Cabecalho titulo={`Orçamento #${orc.numero}`} direita={<MenuAcoes itens={pode('os.ver_todas') && pode('os.editar') ? [{ rotulo: 'Excluir orçamento', perigo: true, onPress: () => setExcluindo(true) }] : []} />} />
      {editavel ? <ContaDoDocumento tabela="orcamentos" id={orc.id} atual={(orc as any).dados_pagamento_id ?? null} /> : null}
      <Cartao>
        <Texto style={{ fontWeight: '700' }}>{orc.clientes.nome}</Texto>
        <Texto muted>{ROTULO[st] ?? st} · versão {orc.versao}{orc.validade ? ` · válido até ${orc.validade}` : ''}</Texto>
        {orc.aprovado_em ? <Texto muted>Aprovado em {new Date(orc.aprovado_em).toLocaleString('pt-BR')} (versão {orc.aprovado_versao}){(orc as any).aprovacao_forma ? ` · ${ROTULO_FORMA[(orc as any).aprovacao_forma]}` : ''}{(orc as any).decidido_por_nome ? ` · por ${(orc as any).decidido_por_nome}` : ''}</Texto> : null}
        {(orc as any).aprovacao_obs ? <Texto muted>{(orc as any).aprovacao_obs}</Texto> : null}
        {orc.descricao ? <Texto>{orc.descricao}</Texto> : null}
      </Cartao>
      <Titulo>Itens</Titulo>
      {itens.map((i) => <Cartao key={i.id}><Texto>{i.descricao}</Texto><Texto muted>{Number(i.qtd)} × {formatBRL(Number(i.valor_unit))}</Texto></Cartao>)}
      {Number(orc.desconto) > 0 ? <Texto muted>Desconto: {formatBRL(Number(orc.desconto))}</Texto> : null}
      <Titulo>Total {formatBRL(total)}</Titulo>
      <AcoesPdf tipo="orcamento" id={orc.id} rotulo={`Orçamento #${orc.numero} - ${empresa?.nome ?? ''}`} whatsapp={orc.clientes.whatsapp} cliente={orc.clientes.nome} numero={orc.numero} empresa={empresa?.nome} />
      {msg ? <Sucesso mensagem={msg} /> : null}{erro ? <Erro mensagem={erro} /> : null}
      {link ? <Cartao><Texto muted>Link do cliente</Texto><Texto>{link}</Texto></Cartao> : null}
      {editavel ? <>
        <Botao titulo="Enviar ao cliente" onPress={enviar} carregando={acao.token.isPending} />
        <Botao titulo="Editar orçamento" variante="secundario" onPress={() => setEditando(true)} />
        {pode('orcamento.aprovar') ? <>
          <AprovacaoOrcamento orcId={orc.id} cliente={orc.clientes.nome} onFeito={(m) => { setErro(null); setMsg(m); }} />
          <Botao titulo="Marcar como recusado" variante="secundario" onPress={() => run(() => acao.status.mutateAsync({ id: orc.id, status: 'recusado' }), 'Orçamento recusado.')} /></> : null}
      </> : null}
      {!editavel && orc.status === 'aprovado' && pode('orcamento.aprovar') ? <AprovacaoOrcamento orcId={orc.id} cliente={orc.clientes.nome} onFeito={(m) => { setErro(null); setMsg(m); }} /> : null}
      {!editavel && orc.status === 'aprovado' && pode('orcamento.aprovar') ? <AprovacaoOrcamento orcId={orc.id} cliente={orc.clientes.nome} onFeito={(m) => { setErro(null); setMsg(m); }} /> : null}
      {!editavel && pode('orcamento.criar') && ['recusado', 'vencido', 'aprovado'].includes(orc.status) ? <Botao titulo="Reabrir orçamento" variante="secundario" testID="reabrir-orcamento" onPress={() => run(() => acao.status.mutateAsync({ id: orc.id, status: 'rascunho' }), 'Orçamento reaberto: você pode editar, atualizar valores e reenviar.')} /> : null}
      {orc.status === 'aprovado' && !orc.os_id ? <Botao titulo="Converter em O.S." onPress={() => run(async () => { const os = await acao.converter.mutateAsync(orc.id); router.replace(`/os/${os}`); })} carregando={acao.converter.isPending} /> : null}
      {pode('os.ver_todas') && pode('os.editar') && excluindo ? <BotaoExcluir inicial semBotao onCancelar={() => setExcluindo(false)} rotulo="Excluir orçamento" aviso={`Excluir o orçamento #${orc.numero}? Isso não pode ser desfeito.`} onExcluir={async () => { await excluirOrc.mutateAsync(orc.id); router.replace('/orcamentos'); }} /> : null}
      {orc.os_id ? <Botao titulo="Abrir O.S." onPress={() => router.push(`/os/${orc.os_id}`)} /> : null}
    </Tela>
  );
}
