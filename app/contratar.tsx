import React, { useEffect, useState } from 'react';
import { Linking, Platform, Pressable, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useTheme } from '../src/lib/useTheme';
import { AuthBotao, AuthCampo, AuthLink, AuthMsg, AuthTela } from '../src/components/AuthUi';
import { Chip } from '../src/components/ui';
import { segmentoInicial } from '../src/lib/solucoes';
import { iniciarContratacao } from '../src/lib/contratarApi';
import { cnpjValido, cpfValido, soDigitos } from '../src/lib/schemas/empresa';

const PLANOS: Record<string, { nome: string; preco: string }> = { pro: { nome: 'PRO', preco: 'R$ 99,99/mês' }, master: { nome: 'MASTER', preco: 'R$ 189,99/mês' } };

// Contratação direta: sem conta, sem senha e sem cadastro da empresa antes do pagamento.
export default function Contratar() {
  const t = useTheme(); const { plano: p, segmento } = useLocalSearchParams<{ plano?: string; segmento?: string }>();
  const [plano, setPlano] = useState<'pro' | 'master'>(p === 'master' ? 'master' : 'pro');
  const [nome, setNome] = useState(''); const [email, setEmail] = useState(''); const [doc, setDoc] = useState('');
  const [forma, setForma] = useState<'PIX' | 'CREDIT_CARD'>('PIX');
  const [aceite, setAceite] = useState(false);
  const [erro, setErro] = useState<string | null>(null); const [carregando, setCarregando] = useState(false);
  useEffect(() => { if (p === 'master' || p === 'pro') setPlano(p); }, [p]);
  useEffect(() => { if (Platform.OS === 'web' && typeof window !== 'undefined' && segmentoInicial(segmento)) { try { window.localStorage.setItem('ctr_segmento', String(segmento)); } catch { /* sem storage */ } } }, [segmento]);
  async function pagar() {
    if (carregando) return; setErro(null);
    const d = soDigitos(doc);
    if (nome.trim().length < 3) return setErro('Informe seu nome completo.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) return setErro('Informe um e-mail válido.');
    if (!(d.length === 11 ? cpfValido(d) : d.length === 14 ? cnpjValido(d) : false)) return setErro('CPF ou CNPJ inválido. Confira os números.');
    if (!aceite) return setErro('Para continuar, leia e aceite os Termos de Uso e a Política de Privacidade.');
    setCarregando(true);
    try {
      const utm: Record<string, string> = {};
      if (Platform.OS === 'web' && typeof window !== 'undefined') new URLSearchParams(window.location.search).forEach((v, k) => { if (k.startsWith('utm_')) utm[k] = v.slice(0, 120); });
      const r = await iniciarContratacao({ plano, nome: nome.trim(), email: email.trim().toLowerCase(), doc: d, forma, aceite, utm });
      if (Platform.OS === 'web' && typeof window !== 'undefined') { try { window.localStorage.setItem('ctr_token', r.token); } catch { /* sem storage */ } window.location.href = r.url; }
    } catch (e) { setErro((e as Error).message); setCarregando(false); }
  }
  const pl = PLANOS[plano];
  return (
    <AuthTela titulo="Contratar agora" descricao="Pague e receba por e-mail o link para ativar sua conta.">
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
        <Chip rotulo="MASTER · R$ 189,99" ativo={plano === 'master'} onPress={() => setPlano('master')} testID="plano-master" />
        <Chip rotulo="PRO · R$ 99,99" ativo={plano === 'pro'} onPress={() => setPlano('pro')} testID="plano-pro" />
      </View>
      <AuthCampo rotulo="Nome completo" value={nome} onChangeText={setNome} autoComplete="name" testID="ctr-nome" />
      <AuthCampo rotulo="E-mail" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" testID="ctr-email" />
      <View style={{ backgroundColor: t.card, borderColor: t.border, borderWidth: 1, borderRadius: 10, padding: 10, marginTop: -4, marginBottom: 14 }}>
        <Text style={{ color: t.fg, fontSize: 13, lineHeight: 18 }}><Text style={{ fontWeight: '800' }}>Atenção:</Text> este será o mesmo e-mail utilizado para acessar o NO NEGÓCIO O.S. Confira se está correto antes de concluir sua compra.</Text>
        <Text style={{ color: t.muted, fontSize: 13, lineHeight: 18, marginTop: 6 }}>Assim que seu pagamento for confirmado, você receberá neste e-mail um link para ativar sua conta e cadastrar sua senha.</Text>
      </View>
      <AuthCampo rotulo="CPF ou CNPJ (para a cobrança)" value={doc} onChangeText={setDoc} keyboardType="numeric" placeholder="Somente números" testID="ctr-doc" />
      <Text style={{ color: t.muted, fontSize: 13, fontWeight: '700', marginBottom: 6 }}>Forma de pagamento</Text>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
        <Chip rotulo="Pix" ativo={forma === 'PIX'} onPress={() => setForma('PIX')} testID="ctr-pix" />
        <Chip rotulo="Cartão de crédito" ativo={forma === 'CREDIT_CARD'} onPress={() => setForma('CREDIT_CARD')} testID="ctr-cartao" />
      </View>
      <Pressable onPress={() => setAceite(!aceite)} accessibilityRole="checkbox" accessibilityState={{ checked: aceite }} testID="ctr-aceite" style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginBottom: 14, minHeight: 44 }}>
        <View style={{ width: 22, height: 22, borderRadius: 5, borderWidth: 2, borderColor: aceite ? t.primary : t.border, backgroundColor: aceite ? t.primary : 'transparent', alignItems: 'center', justifyContent: 'center', marginTop: 1 }}>{aceite ? <Text style={{ color: '#fff', fontWeight: '900', fontSize: 14 }}>✓</Text> : null}</View>
        <Text style={{ color: t.fg, fontSize: 13, lineHeight: 19, flex: 1 }}>Li e aceito os <Text style={{ color: t.primary, fontWeight: '700', textDecorationLine: 'underline' }} onPress={() => void Linking.openURL('https://nonegocioos.com.br/termos-de-uso')}>Termos de Uso</Text> e declaro estar ciente da <Text style={{ color: t.primary, fontWeight: '700', textDecorationLine: 'underline' }} onPress={() => void Linking.openURL('https://nonegocioos.com.br/politica-de-privacidade')}>Política de Privacidade</Text>. Garantia de 7 dias: veja a <Text style={{ color: t.primary, fontWeight: '700', textDecorationLine: 'underline' }} onPress={() => void Linking.openURL('https://nonegocioos.com.br/cancelamento-e-reembolso')}>Política de Cancelamento e Reembolso</Text>.</Text>
      </Pressable>
      {erro ? <AuthMsg tipo="erro" texto={erro} /> : null}
      <AuthBotao titulo={`IR PARA O PAGAMENTO · ${pl.nome} ${pl.preco}`} onPress={pagar} carregando={carregando} testID="ctr-pagar" />
      <Text style={{ color: t.muted, fontSize: 12, textAlign: 'center', marginTop: 12 }}>Pagamento seguro pelo Asaas. Os dados do cartão são digitados na página do Asaas, nunca aqui.</Text>
      <View style={{ marginTop: 14 }}><AuthLink href="/(auth)/entrar" align="center">Já tenho conta · Entrar</AuthLink></View>
    </AuthTela>
  );
}
