import React, { useState } from 'react';
import { Linking, Platform, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { baixarPdf, gerarPdf } from '../lib/pdf';
import { assinaturaRetiradaUrl } from '../lib/links';
import { useTheme } from '../lib/useTheme';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useSessao } from '../lib/queries/sessao';
import { formatBRL } from '../lib/money';
import { whatsappLink } from '../lib/schemas/cliente';
import { mensagemPronto, validarRetirada } from '../lib/retirada';
import { AcoesPdf } from './AcoesPdf';
import { AssinaturaCanvas } from './AssinaturaCanvas';
import { Botao, Campo, Cartao, Chip, Erro, Sucesso, Texto, Titulo } from './ui';

const fmt = (v: string) => new Date(v).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

// Entrega e retirada da assistência: avisa o cliente que o aparelho está pronto (WhatsApp) e registra quem retirou, com conferência e assinatura opcional.
export function Retirada({ os, saldo }: { os: { id: string; numero: number; clientes: { nome: string; whatsapp: string | null } }; saldo: number }) {
  const { empresa, pode } = useSessao() as any; const qc = useQueryClient(); const editar = pode('os.editar');
  const q = useQuery({ queryKey: ['retirada', os.id], queryFn: async () => { const { data, error } = await supabase.from('os_retirada').select('pronto_em,retirado_em,retirado_por_nome,retirado_documento,estado_conferido,obs,assinatura_path,assinatura_remota_path,assinatura_remota_nome,assinatura_remota_em').eq('os_id', os.id).maybeSingle(); if (error) throw error; return data as any; } });
  const [nome, setNome] = useState(''); const [doc, setDoc] = useState(''); const [obs, setObs] = useState(''); const [conf, setConf] = useState(false); const [svg, setSvg] = useState<string | null>(null);
  const tema = useTheme(); const [link, setLink] = useState<string | null>(null); const [copiado, setCopiado] = useState(false); const [baixando, setBaixando] = useState(false); const [gerando, setGerando] = useState(false); const [aberto, setAberto] = useState(false); const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null);
  const inval = () => { void qc.invalidateQueries({ queryKey: ['retirada-pronto', os.id] }); return qc.invalidateQueries({ queryKey: ['retirada', os.id] }); };
  const msg = mensagemPronto({ cliente: os.clientes.nome, empresa: empresa?.nome, numero: os.numero, saldo, valorFmt: formatBRL(saldo) });
  const avisar = useMutation({ mutationFn: async () => { const { error } = await supabase.from('os_retirada').upsert({ os_id: os.id, empresa_id: empresa.id, pronto_em: new Date().toISOString() }, { onConflict: 'os_id', ignoreDuplicates: false }); if (error) throw new Error(error.message.includes('qualidade') ? 'Aprove o checklist de qualidade antes de liberar o aparelho.' : 'Não foi possível registrar. Tente novamente.'); },
    onSuccess: () => { setOk('Aparelho marcado como pronto para retirada.'); void inval(); }, onError: (e: any) => setErro(e.message) });
  const retirar = useMutation({ mutationFn: async () => {
    const v = validarRetirada({ nome, conferido: conf }); if (v) throw new Error(v);
    let path: string | null = q.data?.assinatura_remota_path ?? null;
    if (svg) { path = `${empresa.id}/${os.id}/retirada-${Date.now()}.svg`; const up = await supabase.storage.from('midias').upload(path, new Blob([svg], { type: 'image/svg+xml' }), { contentType: 'image/svg+xml' }); if (up.error) throw new Error('Falha ao salvar a assinatura.'); }
    const { error } = await supabase.from('os_retirada').update({ retirado_em: new Date().toISOString(), retirado_por_nome: nome.trim(), retirado_documento: doc.trim() || null, estado_conferido: conf, obs: obs.trim() || null, assinatura_path: path }).eq('os_id', os.id);
    if (error) throw new Error('Não foi possível registrar a retirada. Tente novamente.'); },
    onSuccess: () => { setOk('Retirada registrada.'); setAberto(false); void inval(); }, onError: (e: any) => setErro(e.message) });
  async function gerarLink() { setGerando(true); setErro(null); try { const { data, error } = await supabase.rpc('criar_token_portal', { p_escopo: 'retirada_assinar', p_alvo: os.id, p_dias: 7 }); if (error || !data) throw new Error(); setLink(assinaturaRetiradaUrl(String(data))); setCopiado(false); } catch { setErro('Não foi possível gerar o link de assinatura.'); } setGerando(false); }
  async function copiar() { try { if (Platform.OS === 'web' && (navigator as any).clipboard) await (navigator as any).clipboard.writeText(link!); setCopiado(true); } catch { setCopiado(false); } }
  async function baixarManual() { setBaixando(true); setErro(null); try { const { url, nome: n } = await gerarPdf('retirada', os.id); await baixarPdf(url, n); } catch (e: any) { setErro(e.message ?? 'Falha ao gerar o PDF.'); } setBaixando(false); }
  const ql = useQuery({ queryKey: ['qualidade-ok', os.id], queryFn: async () => { const { data, error } = await supabase.from('os_qualidade').select('aprovado_em').eq('os_id', os.id).maybeSingle(); if (error) throw error; return data as any; } });
  const dg = useQuery({ queryKey: ['diagnostico-res', os.id], queryFn: async () => { const { data } = await supabase.from('os_diagnostico').select('resultado').eq('os_id', os.id).maybeSingle(); return data as any; } });
  if (q.isLoading || ql.isLoading || dg.isLoading) return null; const r = q.data;
  const liberado = !!ql.data?.aprovado_em || dg.data?.resultado === 'sem_reparo';
  return (
    <Cartao testID="retirada">
      <Titulo>Entrega e retirada</Titulo>
      {r?.retirado_em ? <>
        <Texto testID="retirada-feita" style={{ fontWeight: '700' }}>✔ Retirado em {fmt(r.retirado_em)} por {r.retirado_por_nome}</Texto>
        {r.retirado_documento ? <Texto muted>Documento: {r.retirado_documento}</Texto> : null}
        <Texto muted>Cliente conferiu o aparelho{r.assinatura_path ? ' · assinatura registrada' : ''}</Texto>
        {r.obs ? <Texto muted>{r.obs}</Texto> : null}
        <AcoesPdf tipo="retirada" id={os.id} rotulo={`Termo de retirada - O.S. #${os.numero}`} whatsapp={os.clientes.whatsapp} cliente={os.clientes.nome} numero={os.numero} empresa={empresa?.nome} />
      </> : !r?.pronto_em ? <>
        <Texto muted>O serviço foi concluído. Avise o cliente que o aparelho está pronto.</Texto>
        {!liberado ? <Texto testID="retirada-bloqueada" muted>Aprove o checklist de qualidade para liberar o aparelho.</Texto> : null}
        {editar && liberado ? <Botao titulo="Marcar como pronto para retirada" onPress={() => { setErro(null); setOk(null); avisar.mutate(); }} carregando={avisar.isPending} testID="marcar-pronto" /> : null}
      </> : <>
        <Texto testID="retirada-pronto" style={{ fontWeight: '700' }}>Pronto para retirada desde {fmt(r.pronto_em)}</Texto>
        {saldo > 0 ? <Texto muted>Saldo a receber: {formatBRL(saldo)}</Texto> : null}
        {os.clientes.whatsapp ? <Botao titulo="Avisar o cliente no WhatsApp" variante="secundario" icone="logo-whatsapp" testID="retirada-whats" onPress={() => Linking.openURL(whatsappLink(os.clientes.whatsapp!, msg))} /> : <Texto muted>Cliente sem WhatsApp cadastrado.</Texto>}
        {editar && !aberto ? <Botao titulo="Registrar retirada" onPress={() => { setErro(null); setOk(null); if (!nome && r?.assinatura_remota_nome) setNome(r.assinatura_remota_nome); setAberto(true); }} testID="abrir-retirada" /> : null}
        {aberto ? <View style={{ gap: 10 }} testID="form-retirada">
          <Campo rotulo="Quem está retirando? *" value={nome} onChangeText={(v) => { setNome(v); setErro(null); }} testID="ret-nome" />
          <Campo rotulo="Documento (opcional)" value={doc} onChangeText={setDoc} testID="ret-doc" />
          <Campo rotulo="Observações (opcional)" value={obs} onChangeText={setObs} multiline />
          <Pressable testID="ret-conf" accessibilityRole="checkbox" accessibilityState={{ checked: conf }} onPress={() => { setConf(!conf); setErro(null); }}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, borderRadius: 14, borderWidth: 2, padding: 14, borderColor: conf ? '#16A34A' : '#F59E0B', backgroundColor: conf ? '#16A34A1A' : '#F59E0B1A' }}>
            <Ionicons name={conf ? 'checkbox' : 'square-outline'} size={32} color={conf ? '#16A34A' : '#F59E0B'} />
            <View style={{ flex: 1 }}><Text style={{ color: tema.fg, fontWeight: '800', fontSize: 16 }}>O cliente conferiu o aparelho e recebeu tudo</Text>
              <Text style={{ color: conf ? '#16A34A' : '#B45309', fontSize: 13, marginTop: 2 }}>{conf ? 'Conferência marcada' : 'Obrigatório: toque para marcar antes de confirmar a retirada'}</Text></View>
          </Pressable>
          <AssinaturaCanvas titulo="Assinatura de quem retirou (opcional)" assinada={!!svg} onSalvar={(s) => setSvg(s)} />
          {r?.assinatura_remota_em ? <Sucesso mensagem={`Assinatura recebida pelo link${r.assinatura_remota_nome ? ` de ${r.assinatura_remota_nome}` : ''} em ${fmt(r.assinatura_remota_em)}. Ela será usada na retirada.`} /> : null}
          <Cartao testID="retirada-assin-remota">
            <Texto style={{ fontWeight: '800' }}>Assinatura por link ou em papel</Texto>
            {link ? <>
              <Texto testID="ret-link">{link}</Texto>
              {os.clientes.whatsapp ? <Botao titulo="Enviar link por WhatsApp" variante="secundario" icone="logo-whatsapp" testID="ret-link-whats" onPress={() => Linking.openURL(whatsappLink(os.clientes.whatsapp!, `Olá, ${os.clientes.nome}! Para confirmar a retirada do aparelho da O.S. #${os.numero}${empresa?.nome ? ` de ${empresa.nome}` : ''}, assine pelo celular: ${link}`))} /> : null}
              <Botao titulo={copiado ? 'Link copiado' : 'Copiar link'} variante="secundario" icone="copy-outline" testID="ret-link-copiar" onPress={copiar} />
              <Botao titulo="Já assinou? Atualizar" variante="secundario" testID="ret-link-atualizar" onPress={() => { void inval(); }} />
            </> : null}
            <Botao titulo={link ? 'Gerar novo link' : 'Gerar link de assinatura'} variante={link ? 'secundario' : 'primario'} testID="ret-link-gerar" carregando={gerando} onPress={() => void gerarLink()} />
            <Botao titulo="Baixar PDF para assinatura manual" variante="secundario" icone="download-outline" testID="ret-pdf-manual" carregando={baixando} onPress={() => void baixarManual()} />
          </Cartao>
          {erro ? <Erro mensagem={erro} /> : null}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Botao titulo="Cancelar" variante="secundario" onPress={() => setAberto(false)} style={{ flex: 1 }} />
            <Botao titulo="Confirmar retirada" onPress={() => { setErro(null); retirar.mutate(); }} carregando={retirar.isPending} testID="confirmar-retirada" style={{ flex: 1 }} />
          </View>
        </View> : null}
      </>}
      {!aberto && erro ? <Erro mensagem={erro} /> : null}{ok ? <Sucesso mensagem={ok} /> : null}
    </Cartao>
  );
}
