import React, { useCallback, useEffect, useState } from 'react';
import { Image, Linking, Platform, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { PORTAL_FN } from '../../src/lib/links';
import { formatBRL } from '../../src/lib/money';
import { cpfValido } from '../../src/lib/schemas/empresa';
import { useTheme } from '../../src/lib/useTheme';
import { AssinaturaCanvas } from '../../src/components/AssinaturaCanvas';
import { Botao, Campo, Cartao, Carregando, Erro, Sucesso, Tela, Texto, Titulo } from '../../src/components/ui';

type Resp = { dados: any } | { naoEncontrado: true } | { invalido: string };
async function chamar(token: string, acao: string, extra: Record<string, unknown> = {}): Promise<Resp> {
  const r = await fetch(PORTAL_FN, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, acao, ...extra }) });
  if (r.status === 404) return { naoEncontrado: true };
  if (r.status === 422) { const j = await r.json().catch(() => ({})); return { invalido: j.erro ?? 'Confira os dados informados.' }; }
  if (!r.ok) throw new Error('falha');
  return { dados: await r.json() };
}
const mascaraCpf = (v: string) => v.replace(/\D/g, '').slice(0, 11).replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2');
const TIPO: Record<string, string> = { servico: 'Serviço', deslocamento: 'Deslocamento', despesa: 'Despesa', peca: 'Peça', material: 'Material' };

// Página pública do orçamento (sem conta): confere, aprova e assina, ou recusa. A assinatura é eletrônica simples (não é certificado ICP-Brasil).
export default function Portal() {
  const { token } = useLocalSearchParams<{ token: string }>(); const t = useTheme();
  const [d, setD] = useState<any>(null); const [estado, setEstado] = useState<'carregando' | 'ok' | 'nao' | 'erro'>('carregando'); const [msg, setMsg] = useState<string | null>(null); const [erro, setErro] = useState<string | null>(null);
  const [assinando, setAssinando] = useState(false); const [nome, setNome] = useState(''); const [doc, setDoc] = useState(''); const [svg, setSvg] = useState<string | null>(null); const [aceite, setAceite] = useState(false); const [enviando, setEnviando] = useState(false); const [pdfBusy, setPdfBusy] = useState(false); const [concluido, setConcluido] = useState(false);
  const carregar = useCallback(async () => {
    setEstado('carregando');
    try { const r = await chamar(token, 'ver'); if ('naoEncontrado' in r) setEstado('nao'); else if ('dados' in r) { setD(r.dados); setEstado('ok'); } } catch { setEstado('erro'); }
  }, [token]);
  useEffect(() => { void carregar(); }, [carregar]);
  async function abrirPdf() {
    setPdfBusy(true); setErro(null);
    try { const r = await chamar(token, 'orc_pdf'); if ('dados' in r && r.dados?.url) { if (Platform.OS === 'web') window.open(r.dados.url, '_blank'); else await Linking.openURL(r.dados.url); } else setErro('Não foi possível gerar o PDF agora. Tente novamente.'); } catch { setErro('Não foi possível gerar o PDF agora. Tente novamente.'); }
    setPdfBusy(false);
  }
  async function aprovar() {
    setErro(null);
    if (nome.trim().length < 3) return setErro('Informe seu nome completo.');
    if (doc && !cpfValido(doc)) return setErro('CPF inválido. Corrija ou deixe em branco.');
    if (!svg) return setErro('Assine no quadro para continuar.');
    if (!aceite) return setErro('Marque a confirmação de aprovação para continuar.');
    setEnviando(true);
    try {
      const r = await chamar(token, 'orc_assinar', { nome: nome.trim(), doc: doc.replace(/\D/g, ''), svg, consent: true });
      if ('naoEncontrado' in r) setErro('Este orçamento não pode mais ser alterado (já respondido, vencido ou o link foi cancelado).');
      else if ('invalido' in r) setErro(r.invalido);
      else { setD(r.dados); setConcluido(true); setAssinando(false); setMsg('Orçamento aprovado com sucesso! Sua aprovação foi enviada à empresa responsável pelo atendimento.'); }
    } catch { setErro('Não foi possível enviar agora. Tente novamente.'); }
    setEnviando(false);
  }
  async function recusar() {
    setEnviando(true); setErro(null);
    try { const r = await chamar(token, 'recusar', { nome: nome.trim() || undefined }); if ('naoEncontrado' in r) setErro('Este orçamento não pode mais ser alterado (já respondido ou vencido).'); else if ('dados' in r) { setD(r.dados); setMsg('Orçamento recusado. A empresa foi avisada.'); } } catch { setErro('Não foi possível enviar agora. Tente novamente.'); }
    setEnviando(false);
  }
  if (estado === 'carregando') return <Tela><Carregando /></Tela>;
  if (estado === 'erro') return <Tela><Erro mensagem="Não foi possível abrir o orçamento agora." onTentar={carregar} /></Tela>;
  if (estado === 'nao') return <Tela><Titulo>Link indisponível</Titulo><Texto muted>Este link expirou, foi cancelado, foi substituído por uma versão mais nova ou não existe. Peça um novo link a quem enviou.</Texto></Tela>;
  const o = d.orcamento; const podeAssinar = !!d.pode_assinar; const aprovado = ['aprovado', 'convertido'].includes(o.status); const eq = d.equipamento;
  const linha = (rot: string, v?: string | null) => (v ? <Texto key={rot}><Texto style={{ fontWeight: '700' }}>{rot}: </Texto>{v}</Texto> : null);
  return (
    <Tela>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }} testID="portal-empresa">
        {d.empresa.logo_url ? <Image source={{ uri: d.empresa.logo_url }} style={{ width: 56, height: 56, borderRadius: 12 }} resizeMode="contain" accessibilityLabel={`Logo de ${d.empresa.nome}`} /> : null}
        <View style={{ flex: 1 }}><Text style={{ color: t.fg, fontWeight: '800', fontSize: 18 }}>{d.empresa.nome}</Text>{d.empresa.whatsapp || d.empresa.telefone ? <Text style={{ color: t.muted, fontSize: 13 }}>{d.empresa.whatsapp || d.empresa.telefone}</Text> : null}</View>
      </View>
      <Titulo>Orçamento nº {o.numero}</Titulo>
      <Cartao>
        {linha('Cliente', d.cliente.nome)}
        {eq ? linha('Equipamento', [eq.nome, eq.marca, eq.modelo].filter(Boolean).join(' · ')) : null}
        {o.descricao ? <><Texto style={{ fontWeight: '700' }}>Diagnóstico / descrição</Texto><Texto>{o.descricao}</Texto></> : null}
      </Cartao>
      <Titulo>Serviços, peças e materiais</Titulo>
      {d.itens.map((i: any, k: number) => <Cartao key={k}><Texto>{TIPO[i.tipo] ?? i.tipo}: {i.descricao}</Texto><Texto muted>{Number(i.qtd)} × {formatBRL(Number(i.valor_unit))} = {formatBRL(Number(i.qtd) * Number(i.valor_unit))}</Texto></Cartao>)}
      {Number(o.desconto) > 0 ? <Texto muted>Desconto: {formatBRL(Number(o.desconto))}</Texto> : null}
      <Titulo>Valor total {formatBRL(Number(o.total))}</Titulo>
      <Cartao>
        {linha('Condições de pagamento', o.condicoes_pagamento)}{linha('Prazo de execução', o.prazo_execucao)}{linha('Validade do orçamento', o.validade ? new Date(o.validade + 'T12:00:00').toLocaleDateString('pt-BR') : null)}{linha('Garantia', o.garantia)}{linha('Observações', o.obs)}
      </Cartao>
      {d.empresa.chave_pix ? <Cartao><Texto muted>Pagamento por Pix</Texto><Texto style={{ fontWeight: '700' }}>{d.empresa.chave_pix}</Texto></Cartao> : null}
      <Botao titulo={aprovado && o.assinatura_forma ? 'Baixar cópia do orçamento assinado' : 'Visualizar orçamento em PDF'} variante="secundario" icone="document-text-outline" onPress={() => void abrirPdf()} carregando={pdfBusy} testID="portal-pdf" />
      {msg ? <Sucesso mensagem={msg} /> : null}{erro ? <Erro mensagem={erro} /> : null}
      {aprovado ? <Cartao testID="portal-aprovado"><Texto style={{ fontWeight: '800' }}>Orçamento aprovado{o.assinatura_nome ? ` por ${o.assinatura_nome}` : ''}</Texto>{o.assinatura_em ? <Texto muted>Em {new Date(o.assinatura_em).toLocaleString('pt-BR')}{o.assinatura_ref ? ` · registro ${o.assinatura_ref}` : ''}</Texto> : null}</Cartao> : null}
      {o.status === 'recusado' ? <Texto muted>Este orçamento foi recusado.</Texto> : null}
      {!aprovado && o.status !== 'recusado' && !podeAssinar ? <Texto muted>Este orçamento não está mais disponível para aprovação (vencido ou indisponível). Fale com a empresa.</Texto> : null}
      {podeAssinar && !concluido ? (assinando ? (
        <Cartao testID="portal-assinar">
          <Texto style={{ fontWeight: '800' }}>Aprovar e assinar</Texto>
          <Campo rotulo="Nome completo do responsável *" value={nome} onChangeText={(v) => { setNome(v); setErro(null); }} testID="portal-nome" />
          <Campo rotulo="CPF (opcional)" value={doc} onChangeText={(v) => { setDoc(mascaraCpf(v)); setErro(null); }} keyboardType="number-pad" placeholder="000.000.000-00" testID="portal-cpf" />
          <AssinaturaCanvas titulo="Assinatura" assinada={!!svg} onSalvar={(s) => { setSvg(s); setErro(null); }} />
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: aceite }} onPress={() => { setAceite(!aceite); setErro(null); }} testID="portal-aceite" style={{ flexDirection: 'row', gap: 10, alignItems: 'center', minHeight: 56, padding: 10, borderRadius: 12, borderWidth: 2, borderColor: aceite ? '#16A34A' : t.border }}>
            <Ionicons name={aceite ? 'checkbox' : 'square-outline'} size={28} color={aceite ? '#16A34A' : t.muted} />
            <Text style={{ flex: 1, color: t.fg, fontSize: 15 }}>Declaro que li e aprovo os serviços, valores e condições apresentados neste orçamento.</Text>
          </Pressable>
          <Texto muted style={{ fontSize: 12 }}>Assinatura eletrônica simples: registramos data, horário, a versão do orçamento e seu nome. Não é assinatura digital com certificado ICP-Brasil.</Texto>
          <Botao titulo="Confirmar aprovação" onPress={() => void aprovar()} carregando={enviando} testID="portal-confirmar" />
          <Botao titulo="Voltar" variante="secundario" onPress={() => { setAssinando(false); setErro(null); }} desabilitado={enviando} />
        </Cartao>
      ) : <>
        <Botao titulo="Aprovar e assinar orçamento" onPress={() => { setAssinando(true); setErro(null); setMsg(null); }} testID="portal-aprovar" />
        <Botao titulo="Recusar orçamento" variante="secundario" onPress={() => void recusar()} desabilitado={enviando} testID="portal-recusar" />
      </>) : null}
    </Tela>
  );
}
