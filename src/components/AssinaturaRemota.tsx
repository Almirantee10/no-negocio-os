import React, { useEffect, useState } from 'react';
import { Linking, Platform, Pressable, Share, Text, TextInput, View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { assinaturaOsUrl } from '../lib/links';
import { whatsappLink } from '../lib/schemas/cliente';
import { baixarPdf, gerarPdf } from '../lib/pdf';
import { useTheme } from '../lib/useTheme';
import { Icone } from './Icone';
import { Botao, Erro } from './ui';

// O link fica guardado só neste aparelho (nunca no servidor, que guarda apenas o hash). Só é reaproveitado se ainda estiver dentro da validade
// e se a O.S. não mudou desde que foi gerado (mesma versão); gerar um novo link em outro aparelho revoga o anterior.
const chaveLink = (id: string) => `assin-link:${id}`;
const lerLink = (id: string, ver: string): { url: string; em: number } | null => { try { if (Platform.OS !== 'web') return null; const v = JSON.parse((globalThis as any).localStorage?.getItem(chaveLink(id)) ?? 'null'); return v && v.ver === ver && Date.now() - v.em < VALIDADE_MS ? { url: v.url, em: v.em } : null; } catch { return null; } };
const gravarLink = (id: string, ver: string, l: { url: string; em: number }) => { try { if (Platform.OS === 'web') (globalThis as any).localStorage?.setItem(chaveLink(id), JSON.stringify({ ...l, ver })); } catch { /* sem armazenamento */ } };
const VALIDADE_MS = 7 * 86400000 - 3600000; // reutiliza o link só enquanto ainda falta mais de 1 h para os 7 dias vencerem

export function mensagemAssinatura(nome: string, numero: number, link: string, empresa?: string) {
  return `Olá, ${nome}!\n\nSua ordem de serviço nº ${numero} está disponível para conferência e assinatura.\n\nAcesse o link abaixo para visualizar e assinar:\n\n${link}\n\nO link é válido por 7 dias.\n\nAtenciosamente,\n${empresa ?? ''}`.trimEnd();
}

// Assinatura remota: o cliente abre o link no celular, vê o relatório final e assina sem criar conta (link de 7 dias).
export function AssinaturaRemota({ os, empresa }: { os: { id: string; numero: number; atualizado_em?: string | null; clientes: { nome: string; whatsapp: string | null } }; empresa?: string }) {
  const t = useTheme(); const qc = useQueryClient();
  const ver = os.atualizado_em ?? ''; const [link, setLink] = useState<{ url: string; em: number } | null>(() => lerLink(os.id, ver)); const [erro, setErro] = useState<string | null>(null); const [aviso, setAviso] = useState<string | null>(null);
  const [baixando, setBaixando] = useState(false); const [info, setInfo] = useState(false); const [fone, setFone] = useState(''); const [pedeFone, setPedeFone] = useState(false);
  const criar = useMutation({ mutationFn: async () => {
    const { data, error } = await supabase.rpc('criar_token_portal', { p_escopo: 'os_assinar', p_alvo: os.id, p_dias: 7 }); if (error || !data) throw new Error('Não foi possível gerar o link de assinatura.'); return { url: assinaturaOsUrl(String(data)), em: Date.now() }; } });
  // Reaproveita o link desta sessão enquanto estiver válido; senão gera um novo.
  async function obter(): Promise<string | null> {
    if (link && Date.now() - link.em < VALIDADE_MS) return link.url;
    try { setErro(null); const n = await criar.mutateAsync(); setLink(n); gravarLink(os.id, ver, n); return n.url; } catch (e: any) { setErro(e.message); return null; }
  }
  // Com um link em aberto, confere a O.S. a cada 10 s: quando o cliente assina, este cartão some e o da assinatura do cliente mostra "Assinatura realizada".
  useEffect(() => { if (!link) return; const h = setInterval(() => { void qc.invalidateQueries({ queryKey: ['os'] }); }, 10000); return () => clearInterval(h); }, [link, qc]);
  const ok = (m: string) => { setAviso(m); setTimeout(() => setAviso(null), 2500); };
  async function gerar() { const u = await obter(); if (u) ok('Link gerado.'); }
  async function copiar() { const u = await obter(); if (!u) return; try { if (Platform.OS === 'web' && (navigator as any).clipboard) { await (navigator as any).clipboard.writeText(u); ok('Link copiado.'); } else await Share.share({ message: u }); } catch { setErro('Não foi possível copiar o link.'); } }
  async function compartilhar() { const u = await obter(); if (!u) return; const m = mensagemAssinatura(os.clientes.nome, os.numero, u, empresa); try { if (Platform.OS === 'web' && (navigator as any).share) await (navigator as any).share({ text: m }); else await Share.share({ message: m }); } catch { /* cancelado pelo usuário */ } }
  async function whats(numero?: string) {
    const alvo = numero ?? os.clientes.whatsapp; if (!alvo) { setPedeFone(true); return; }
    if (alvo.replace(/\D/g, '').length < 10) { setErro('Informe o número com DDD.'); return; }
    const u = await obter(); if (!u) return; setPedeFone(false);
    void Linking.openURL(whatsappLink(alvo, mensagemAssinatura(os.clientes.nome, os.numero, u, empresa)));
  }
  const borda = { borderWidth: 1, borderColor: t.border, backgroundColor: t.card, borderRadius: 12, padding: 14, gap: 10 } as const;
  return (
    <View testID="assinatura-remota" style={borda}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: t.claro ? '#E5EFE8' : '#1F3A2A', alignItems: 'center', justifyContent: 'center' }}><Icone nome="Lightning" tamanho={20} cor={t.claro ? '#143D2C' : '#86EFAC'} /></View>
        <View style={{ flex: 1 }}><Text style={{ color: t.fg, fontWeight: '800', fontSize: 15 }}>Assinatura remota</Text><Text style={{ color: t.muted, fontSize: 12 }}>Link válido por 7 dias.</Text></View>
        <Pressable testID="assin-info" accessibilityRole="button" accessibilityLabel="Como funciona" onPress={() => setInfo(!info)} style={{ minWidth: 40, minHeight: 40, alignItems: 'center', justifyContent: 'center' }}><Icone nome="Info" tamanho={20} cor={t.muted} /></Pressable>
      </View>
      {info ? <Text style={{ color: t.muted, fontSize: 13 }}>O cliente abre o link no celular, confere serviços, peças e valor total e assina sem criar conta.</Text> : null}
      <Botao titulo="Enviar pelo WhatsApp" testID="assin-whats" onPress={() => void whats()} carregando={criar.isPending} />
      {pedeFone ? (
        <View style={{ gap: 8 }}>
          <Text style={{ color: t.muted, fontSize: 13 }}>O cliente não tem telefone cadastrado. Informe o número ou compartilhe o link.</Text>
          <TextInput testID="assin-fone" value={fone} onChangeText={(v) => setFone(v.replace(/[^\d()\s-]/g, ''))} keyboardType="phone-pad" placeholder="(00) 00000-0000" placeholderTextColor={t.muted} style={{ borderWidth: 1, borderColor: t.border, borderRadius: 10, padding: 10, color: t.fg, backgroundColor: t.campo, minHeight: 44 }} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Botao titulo="Abrir WhatsApp" variante="secundario" onPress={() => void whats(fone)} style={{ flex: 1, minWidth: 0 }} />
            <Botao titulo="Compartilhar" variante="secundario" testID="assin-compartilhar" onPress={() => void compartilhar()} style={{ flex: 1, minWidth: 0 }} />
          </View>
        </View>) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Botao titulo="Gerar link" variante="secundario" testID="assin-gerar" onPress={() => void gerar()} carregando={criar.isPending} style={{ flexGrow: 1, flexBasis: 140 }} />
        <Botao titulo="Baixar PDF" variante="secundario" icone="download-outline" testID="assin-pdf-manual" carregando={baixando} style={{ flexGrow: 1, flexBasis: 140 }}
          onPress={async () => { setBaixando(true); setErro(null); try { const { url, nome } = await gerarPdf('os', os.id); await baixarPdf(url, nome); } catch (e: any) { setErro(e.message ?? 'Falha ao gerar o PDF.'); } finally { setBaixando(false); } }} />
      </View>
      {link ? (
        <View style={{ gap: 8, backgroundColor: t.claro ? '#EEF3EF' : '#20372A', borderRadius: 10, padding: 10 }}>
          <Text testID="assin-link" selectable style={{ color: t.fg, fontSize: 12 }}>{link.url}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Botao titulo="Copiar link" variante="secundario" testID="assin-copiar" onPress={() => void copiar()} style={{ flexGrow: 1, flexBasis: 100 }} />
            <Botao titulo="Compartilhar" variante="secundario" testID="assin-compartilhar-link" onPress={() => void compartilhar()} style={{ flexGrow: 1, flexBasis: 100 }} />
            <Botao titulo="Atualizar status" variante="secundario" testID="assin-atualizar" onPress={() => { void qc.invalidateQueries({ queryKey: ['os'] }); }} style={{ flexGrow: 1, flexBasis: 100 }} />
          </View>
        </View>) : null}
      {aviso ? <Text testID="assin-aviso-ok" style={{ color: t.claro ? '#15803D' : '#86EFAC', fontSize: 13, fontWeight: '600' }}>{aviso}</Text> : null}
      {erro ? <Erro mensagem={erro} /> : null}
    </View>
  );
}
