import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { Link } from 'expo-router';
import { supabase } from '../../src/lib/supabase';
import { useTheme } from '../../src/lib/useTheme';
import { AuthBotao, AuthCampo, AuthLink, AuthMsg, AuthTela } from '../../src/components/AuthUi';

export default function Entrar() {
  const t = useTheme();
  const [email, setEmail] = useState(''); const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<string | null>(null); const [carregando, setCarregando] = useState(false);
  async function entrar() {
    if (carregando) return; setErro(null);
    if (!email.trim() || !senha) { setErro('Informe e-mail (ou login) e senha.'); return; }
    setCarregando(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.includes('@') ? email.trim() : `${email.trim().toLowerCase()}@usuarios.nonegocio.app`, password: senha });
    setCarregando(false);
    if (error) setErro(error.message === 'Invalid login credentials' ? 'Login/e-mail ou senha incorretos.' : error.message);
  }
  return (
    <AuthTela titulo="Acesse sua conta" descricao="Bem-vindo ao NO NEGÓCIO O.S. Informe suas credenciais para acessar o sistema.">
      <AuthCampo rotulo="E-mail ou login" placeholder="Digite seu e-mail…" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="username" textContentType="username" returnKeyType="next" testID="email" />
      <AuthCampo rotulo="Senha" placeholder="Digite sua senha…" senha value={senha} onChangeText={setSenha} autoCapitalize="none" autoComplete="current-password" textContentType="password" returnKeyType="go" onSubmitEditing={entrar} testID="senha" />
      <View style={{ marginTop: -6, marginBottom: 16 }}><AuthLink href="/(auth)/recuperar" align="right">Esqueceu sua senha?</AuthLink></View>
      {erro ? <AuthMsg tipo="erro" texto={erro} /> : null}
      <AuthBotao titulo="Entrar" onPress={entrar} carregando={carregando} testID="entrar" />
      <View style={{ height: 1, backgroundColor: t.border, marginTop: 22, marginBottom: 18 }} />
      <Text style={{ color: t.muted, fontSize: 14, textAlign: 'center' }}>Não possui uma conta? <Link href="/(auth)/cadastro" accessibilityRole="link"><Text style={{ color: t.primary, fontWeight: '700' }}>Cadastre-se</Text></Link></Text>
    </AuthTela>
  );
}
