import React, { useCallback, useEffect, useState } from 'react';
import { Linking, Platform, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useTheme } from '../src/lib/useTheme';
import { AuthBotao, AuthLink, AuthMsg, AuthTela } from '../src/components/AuthUi';
import { reenviarAtivacao, statusContratacao } from '../src/lib/contratarApi';

const WHATS = process.env.EXPO_PUBLIC_WHATSAPP ?? '5563992966374';

// Tela após o pagamento: acompanha a confirmação (o servidor valida direto com o Asaas, nunca esta tela).
export default function Contratacao() {
  const t = useTheme(); const { t: tk } = useLocalSearchParams<{ t?: string }>();
  const [token, setToken] = useState<string | null>(tk ?? null);
  const [st, setSt] = useState<{ pagamento: string; ativacao: string; email: string } | null>(null);
  const [msg, setMsg] = useState<string | null>(null); const [erro, setErro] = useState<string | null>(null); const [env, setEnv] = useState(false);
  useEffect(() => { if (!token && Platform.OS === 'web') { try { setToken(window.localStorage.getItem('ctr_token')); } catch { /* sem storage */ } } }, [token]);
  const carregar = useCallback(async () => { if (!token) return; try { setSt(await statusContratacao(token)); } catch { /* tenta de novo */ } }, [token]);
  useEffect(() => { void carregar(); const i = setInterval(() => void carregar(), 5000); return () => clearInterval(i); }, [carregar]);
  async function reenviar() { if (!token || env) return; setEnv(true); setErro(null); try { await reenviarAtivacao(token); setMsg('Se o pagamento estiver confirmado, enviamos um novo e-mail de ativação.'); } catch (e) { setErro((e as Error).message); } setTimeout(() => setEnv(false), 30000); }
  const pago = st?.pagamento === 'confirmado';
  const ajuda = () => Linking.openURL(`https://wa.me/${WHATS.replace(/\D/g, '')}?text=${encodeURIComponent('Olá! Preciso de ajuda com a ativação da minha conta do NO NEGÓCIO O.S.')}`);
  return (
    <AuthTela titulo={pago ? 'Pagamento confirmado!' : 'Aguardando o pagamento'} descricao={pago ? 'Sua assinatura do NO NEGÓCIO O.S. foi ativada com sucesso.' : 'Estamos aguardando a confirmação do seu pagamento.'}>
      {pago ? (
        <Text style={{ color: t.fg, fontSize: 15, lineHeight: 22, marginBottom: 14 }}>Enviamos um link para {st?.email ?? 'o seu e-mail'}. Acesse sua caixa de entrada e cadastre sua senha para começar a utilizar o sistema.</Text>
      ) : (
        <Text style={{ color: t.fg, fontSize: 15, lineHeight: 22, marginBottom: 14 }}>Assim que ele for confirmado, você receberá um e-mail para ativar sua conta e cadastrar sua senha. Esta tela atualiza sozinha.{st?.pagamento === 'recusado' ? ' Seu pagamento foi recusado: volte e tente outra forma de pagamento.' : ''}</Text>
      )}
      {!token ? <AuthMsg tipo="erro" texto="Não encontramos a sua contratação neste aparelho. Se você já pagou, use 'Já contratou e ainda não ativou sua conta?' na tela de login." /> : null}
      {msg ? <AuthMsg tipo="ok" texto={msg} /> : null}
      {erro ? <AuthMsg tipo="erro" texto={erro} /> : null}
      {pago ? <AuthBotao titulo={env ? 'E-mail reenviado' : 'Reenviar e-mail de ativação'} onPress={reenviar} testID="reenviar-ativacao" /> : null}
      <View style={{ marginTop: 14, gap: 10 }}>
        <AuthLink href="/(auth)/entrar" align="center">Ir para a tela de login</AuthLink>
        <Text accessibilityRole="link" onPress={ajuda} style={{ color: t.primary, fontWeight: '700', textAlign: 'center' }}>Preciso de ajuda</Text>
      </View>
      <Text style={{ color: t.muted, fontSize: 13, textAlign: 'center', marginTop: 14 }}>Não recebeu o e-mail? Confira sua caixa de spam ou lixo eletrônico. Se ainda precisar de ajuda, entre em contato conosco pelo WhatsApp.</Text>
    </AuthTela>
  );
}
