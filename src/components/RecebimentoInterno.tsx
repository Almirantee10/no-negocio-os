import React, { useEffect, useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { useTheme } from '../lib/useTheme';
import { useAssinaturaEntrada, useModelos, useRecebimento, useRecebimentoMut } from '../lib/queries/recebimento';
import { ESTADOS, TIPOS_EQUIPAMENTO, itensDoModelo, mensagemRecebimento, resumoItens, validaRecebimento, type EstadoItem, type ItemChecklist } from '../lib/recebimento';
import { whatsappLink } from '../lib/schemas/cliente';
import { Botao, Campo, Cartao, Carregando, Chip, Erro, Sucesso, Texto, Titulo } from './ui';
import { Seletor } from './Seletor';
import { AssinaturaCanvas } from './AssinaturaCanvas';
import { EtiquetaAparelho } from './EtiquetaAparelho';
import { AcoesPdf } from './AcoesPdf';

type OsRec = { id: string; status: string; clientes: { nome: string; whatsapp: string | null } };
// Recebimento do equipamento (assistência interna): protocolo, acessórios, checklist de entrada. Nunca guarda senha de aparelho.
export function RecebimentoInterno({ os, empresaNome, equipamento, editavel }: { os: OsRec; empresaNome: string; equipamento: string; editavel: boolean }) {
  const t = useTheme(); const rec = useRecebimento(os.id); const assinar = useAssinaturaEntrada(os.id); const modelos = useModelos(); const { salvar } = useRecebimentoMut();
  const [tipo, setTipo] = useState<string | null>(null); const [acess, setAcess] = useState(''); const [bloq, setBloq] = useState(false); const [obsB, setObsB] = useState(''); const [geral, setGeral] = useState('');
  const [itens, setItens] = useState<ItemChecklist[]>([]); const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null); const [pronto, setPronto] = useState(false);
  useEffect(() => {
    if (rec.isLoading || pronto) return;
    if (rec.data) { setTipo(rec.data.tipo_equipamento); setAcess(rec.data.acessorios ?? ''); setBloq(rec.data.bloqueio_tela); setObsB(rec.data.obs_bloqueio ?? ''); setGeral(rec.data.estado_geral ?? ''); setItens(rec.data.itens); setPronto(true); }
    else setPronto(true);
  }, [rec.isLoading, rec.data, pronto]);
  if (rec.isLoading || modelos.isLoading) return <Carregando />;
  if (rec.error) return <Erro mensagem="Não foi possível carregar o recebimento." onTentar={() => rec.refetch()} />;

  const escolherTipo = (v: string | null) => { if (!v) return; setTipo(v); if (!rec.data) setItens(itensDoModelo(modelos.data?.mapa[v] ?? [])); };
  const mudaItem = (i: number, p: Partial<ItemChecklist>) => setItens((l) => l.map((x, k) => (k === i ? { ...x, ...p } : x)));
  const avarias = itens.filter((i) => i.estado === 'avaria').map((i) => `${i.item}${i.obs ? `: ${i.obs}` : ''}`);
  async function gravar() {
    setErro(null); setOk(null);
    const e = validaRecebimento({ tipo_equipamento: tipo ?? '', itens, bloqueio_tela: bloq }); if (e) return setErro(e);
    try { await salvar.mutateAsync({ os_id: os.id, existe: !!rec.data, tipo_equipamento: tipo!, acessorios: acess.trim() || null, bloqueio_tela: bloq, obs_bloqueio: obsB.trim() || null, estado_geral: geral.trim() || null, itens }); setOk('Recebimento salvo.'); }
    catch (x: any) { setErro(x.message); }
  }
  const r = resumoItens(itens);
  return (
    <View style={{ gap: 10 }} testID="recebimento-interno">
      <Titulo>Recebimento do equipamento</Titulo>
      {rec.data ? <Cartao testID="protocolo"><Texto muted>Protocolo de recebimento</Texto><Text style={{ color: t.fg, fontSize: 22, fontWeight: '800' }}>{rec.data.protocolo}</Text><Texto muted>Recebido em {new Date(rec.data.recebido_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</Texto></Cartao> : <Texto muted>O protocolo é gerado quando você salvar o recebimento.</Texto>}
      <Seletor rotulo="Tipo de equipamento *" titulo="Tipo de equipamento" opcoes={TIPOS_EQUIPAMENTO.map((x) => ({ id: x, rotulo: x }))} valor={tipo} onChange={escolherTipo} testID="rec-tipo" />
      {tipo ? <>
        <Campo rotulo="Acessórios recebidos (carregador, capa, cabo…)" value={acess} onChangeText={setAcess} multiline testID="rec-acessorios" />
        <Chip rotulo={bloq ? '✔ Aparelho com bloqueio de tela/senha' : 'Aparelho sem bloqueio informado'} ativo={bloq} onPress={() => setBloq(!bloq)} />
        {bloq ? <><Texto muted>Por segurança, NÃO anote a senha ou o código de desbloqueio aqui. Combine com o cliente como será liberado para o teste.</Texto>
          <Campo rotulo="Como o bloqueio será liberado (sem escrever a senha)" value={obsB} onChangeText={setObsB} multiline /></> : null}
        <Texto style={{ fontWeight: '800' }}>Checklist de recebimento</Texto>
        <Texto muted>Boas: {r.boa} · Avarias: {r.avaria} · Não testado: {r.nao_testado} · N/A: {r.nao_se_aplica}</Texto>
        {itens.map((it, i) => (
          <Cartao key={it.item} testID={`rec-item-${i}`}>
            <Texto style={{ fontWeight: '700' }}>{it.item}</Texto>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{ESTADOS.map((s) => <Chip key={s.id} rotulo={s.rotulo} ativo={it.estado === s.id} onPress={() => mudaItem(i, { estado: s.id as EstadoItem })} />)}</View>
            {it.estado === 'avaria' ? <Campo rotulo="Descreva a avaria *" value={it.obs ?? ''} onChangeText={(v) => mudaItem(i, { obs: v })} testID={`rec-avaria-${i}`} /> : null}
          </Cartao>))}
        <Campo rotulo="Estado geral / observações do recebimento" value={geral} onChangeText={setGeral} multiline />
        <Texto muted>Fotos de recebimento (com data e hora): use a etapa 3 desta O.S.</Texto>
        {erro ? <Erro mensagem={erro} /> : null}{ok ? <Sucesso mensagem={ok} /> : null}
        {editavel ? <Botao titulo={rec.data ? 'Atualizar recebimento' : 'Salvar recebimento e gerar protocolo'} onPress={gravar} carregando={salvar.isPending} testID="rec-salvar" /> : null}
        {rec.data ? <Botao titulo="Enviar comprovante por WhatsApp" variante="secundario" testID="rec-whats" onPress={() => Linking.openURL(whatsappLink(os.clientes.whatsapp ?? '', mensagemRecebimento({ cliente: os.clientes.nome, empresa: empresaNome, protocolo: rec.data!.protocolo, equipamento, avarias, acessorios: acess })))} /> : null}
        {rec.data ? <Cartao testID="recibo-entrada">
          <Texto style={{ fontWeight: '800' }}>Recibo de entrada</Texto>
          {rec.data.assinatura_em ? <Texto testID="entrada-assinada" style={{ fontWeight: '700' }}>✔ Cliente assinou em {new Date(rec.data.assinatura_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</Texto> : <Texto muted>Peça para o cliente assinar confirmando que entregou o aparelho nas condições acima. Se o checklist mudar depois, será preciso assinar de novo.</Texto>}
          {editavel ? <AssinaturaCanvas titulo="Assinatura do cliente na entrada" assinada={!!rec.data.assinatura_path} carregando={assinar.isPending} onSalvar={(svg) => { setErro(null); assinar.mutate(svg, { onSuccess: () => setOk('Assinatura da entrada salva.'), onError: (x: any) => setErro(x.message) }); }} /> : null}
          <AcoesPdf tipo="entrada" id={os.id} rotulo={`Recibo de entrada - ${rec.data.protocolo}`} whatsapp={os.clientes.whatsapp} cliente={os.clientes.nome} numero={rec.data.protocolo} empresa={empresaNome} />
        </Cartao> : null}
        {rec.data ? <EtiquetaAparelho osId={os.id} /> : null}
      </> : null}
    </View>
  );
}
