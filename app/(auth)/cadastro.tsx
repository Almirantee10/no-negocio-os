import React, { useState } from 'react';
import { View } from 'react-native';
import { Logo } from '../../src/components/Logo';
import { Link, useLocalSearchParams } from 'expo-router';
import { segmentoInicial } from '../../src/lib/solucoes';
import { rotuloTipo } from '../../src/lib/tiposNegocio';
import { supabase } from '../../src/lib/supabase';
import { Botao, Campo, Erro, Sucesso, Texto, Tela, Titulo } from '../../src/components/ui';

export default function Cadastro() {
  const { segmento } = useLocalSearchParams<{ segmento?: string }>(); const seg = segmentoInicial(segmento);
  const [email, setEmail] = useState(''); const [senha, setSenha] = useState(''); const [conf, setConf] = useState('');
  const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState(false); const [carregando, setCarregando] = useState(false);
  async function criar() {
    setErro(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setErro('Informe um e-mail válido.');
    if (senha.length < 8) return setErro('A senha precisa ter pelo menos 8 caracteres.');
    if (senha !== conf) return setErro('As senhas não conferem.');
    setCarregando(true);
    const { data, error } = await supabase.auth.signUp({ email: email.trim(), password: senha, options: seg ? { data: { tipo_negocio_inicial: seg } } : undefined });
    setCarregando(false);
    if (error) return setErro(error.message);
    if (!data.session) setOk(true); // confirmacao de e-mail ativa
  }
  return (
    <Tela>
      <View style={{ marginTop: 12, alignItems: 'center' }}><Logo variante="vertical" largura={200} /></View>
      <Titulo>Criar conta</Titulo>
      <Texto muted>7 dias grátis para testar tudo, com os limites do plano PRO (4 usuários e 10 fotos por O.S.). Depois: PRO R$ 99,90/mês ou MASTER R$ 189,90/mês. Sem cartão.</Texto>
      {seg ? <Texto testID="segmento-escolhido" style={{ fontWeight: '700' }}>Solução escolhida: {rotuloTipo(seg)}. Você poderá mudar na próxima etapa.</Texto> : null}
      <Campo rotulo="E-mail" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" testID="email" />
      <Campo rotulo="Senha (mín. 8 caracteres)" value={senha} onChangeText={setSenha} secureTextEntry testID="senha" />
      <Campo rotulo="Confirmar senha" value={conf} onChangeText={setConf} secureTextEntry testID="conf" />
      {erro ? <Erro mensagem={erro} /> : null}
      {ok ? <Sucesso mensagem="Enviamos um link de confirmação para o seu e-mail. Confirme e depois entre." /> : null}
      <Botao titulo="Criar conta" onPress={criar} carregando={carregando} />
      <Link href="/(auth)/entrar"><Texto>Já tenho conta. <Texto style={{ fontWeight: '700' }}>Entrar</Texto></Texto></Link>
    </Tela>
  );
}
