import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { supabase } from '../../src/lib/supabase';
import { useTheme } from '../../src/lib/useTheme';
import { reenviarAtivacaoPorEmail } from '../../src/lib/contratarApi';
import { Captcha, useCaptcha } from '../../src/components/Captcha';
import { erroCaptcha } from '../../src/lib/captcha';
import { BotaoGoogle } from '../../src/components/BotaoGoogle';
import { AuthBotao, AuthCampo, AuthDivisor, AuthLink, AuthMsg, AuthTela } from '../../src/components/AuthUi';

export default function Entrar() {
  const t = useTheme(); const router = useRouter();
  const [email, setEmail] = useState(''); const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<string | null>(null); const [carregando, setCarregando] = useState(false);
  const cap = useCaptcha();
  const [reenv, setReenv] = useState(false); const [emailR, setEmailR] = useState(''); const [msgR, setMsgR] = useState<string | null>(null); const [carR, setCarR] = useState(false);
  async function reenviar() {
    if (carR) return; setMsgR(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailR.trim())) { setMsgR('Informe o e-mail usado na compra.'); return; }
    setCarR(true);
    try { const r = await reenviarAtivacaoPorEmail(emailR.trim().toLowerCase()); setMsgR(r.mensagem ?? 'Se existir uma contratação confirmada para este e-mail, enviaremos um novo link de ativação.'); } catch (e) { setMsgR((e as Error).message); }
    setCarR(false);
  }
  async function entrar() {
    if (carregando) return; setErro(null);
    if (!email.trim() || !senha) { setErro('Informe e-mail (ou login) e senha.'); return; }
    setCarregando(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.includes('@') ? email.trim() : `${email.trim().toLowerCase()}@usuarios.nonegocio.app`, password: senha, options: cap.token ? { captchaToken: cap.token } : undefined });
    setCarregando(false);
    const semToken = cap.ativo && !cap.token; if (cap.ativo) cap.reiniciar();
    if (error) setErro(erroCaptcha(error, semToken) ?? (error.message === 'Invalid login credentials' ? 'Login/e-mail ou senha incorretos.' : error.message));
  }
  return (
    <AuthTela titulo="Bem-vindo" descricao="Acesse sua conta para continuar.">
      <AuthCampo rotulo="E-mail ou login" icone="User" placeholder="Digite seu e-mail ou login" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="username" textContentType="username" returnKeyType="next" testID="email" />
      <AuthCampo rotulo="Senha" icone="LockKey" placeholder="Digite sua senha" senha value={senha} onChangeText={setSenha} autoCapitalize="none" autoComplete="current-password" textContentType="password" returnKeyType="go" onSubmitEditing={entrar} testID="senha" />
      <View style={{ marginTop: -2, marginBottom: 14 }}><AuthLink href="/(auth)/recuperar" align="right">Esqueci minha senha</AuthLink></View>
      {cap.ativo ? <Captcha {...cap.props} tema={t.claro ? 'light' : 'dark'} /> : null}
      {erro ? <AuthMsg tipo="erro" texto={erro} /> : null}
      <AuthBotao titulo="Entrar" onPress={entrar} carregando={carregando} testID="entrar" seta />
      <Text style={{ color: t.muted, fontSize: 13, textAlign: 'center', marginVertical: 12 }}>ou</Text>
      <BotaoGoogle onErro={setErro} />
      <AuthDivisor />
      <Text style={{ color: t.muted, fontSize: 13, textAlign: 'center', marginBottom: 10 }}>Ainda não tem uma conta?</Text>
      <AuthBotao titulo="Começar teste grátis" variante="secundario" onPress={() => router.push('/(auth)/cadastro')} testID="criar-conta" />
      <View style={{ marginTop: 16 }}>
        <Text accessibilityRole="link" onPress={() => setReenv(!reenv)} style={{ color: t.muted, fontSize: 13, textAlign: 'center' }} testID="ja-contratou">Já contratou? <Text style={{ color: t.primary, fontWeight: '500', textDecorationLine: 'underline' }}>Ative sua conta.</Text></Text>
        {reenv ? (<View style={{ marginTop: 12 }}>
          <AuthCampo rotulo="E-mail usado na compra" icone="User" value={emailR} onChangeText={setEmailR} autoCapitalize="none" keyboardType="email-address" testID="email-reenvio" />
          {msgR ? <AuthMsg tipo="ok" texto={msgR} /> : null}
          <AuthBotao titulo="Reenviar link de ativação" onPress={reenviar} carregando={carR} testID="reenviar-email" />
        </View>) : null}
      </View>
    </AuthTela>
  );
}
