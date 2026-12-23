import React, { useState } from 'react';
import { Logo } from '../../src/components/Logo';
import { Link } from 'expo-router';
import { View } from 'react-native';
import { supabase } from '../../src/lib/supabase';
import { Botao, Campo, Erro, Texto, Tela, Titulo } from '../../src/components/ui';
import { MARCA } from '../../src/lib/theme';

export default function Entrar() {
  const [email, setEmail] = useState(''); const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<string | null>(null); const [carregando, setCarregando] = useState(false);
  async function entrar() {
    setErro(null);
    if (!email.trim() || !senha) { setErro('Informe e-mail (ou login) e senha.'); return; }
    setCarregando(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.includes('@') ? email.trim() : `${email.trim().toLowerCase()}@usuarios.nonegocio.app`, password: senha });
    setCarregando(false);
    if (error) setErro(error.message === 'Invalid login credentials' ? 'Login/e-mail ou senha incorretos.' : error.message);
  }
  return (
    <Tela>
      <View style={{ gap: 8, marginTop: 28, marginBottom: 14, alignItems: 'center' }}><Logo variante="vertical" largura={240} testID="logo-entrar" /></View>
      <Campo rotulo="E-mail ou login" value={email} onChangeText={setEmail} autoCapitalize="none" testID="email" />
      <Campo rotulo="Senha" value={senha} onChangeText={setSenha} secureTextEntry testID="senha" onSubmitEditing={entrar} />
      {erro ? <Erro mensagem={erro} /> : null}
      <Botao titulo="Entrar" onPress={entrar} carregando={carregando} />
      <Link href="/(auth)/cadastro"><Texto>Ainda não tem conta? <Texto style={{ fontWeight: '700' }}>Criar conta grátis</Texto></Texto></Link>
    </Tela>
  );
}
