import React, { useState } from 'react';
import { MSG_SENHAS_DIFERENTES, DICA_SENHA, erroSenhaSupabase, validarSenha, validarSenhaCompleta } from '../src/lib/senha';
import { supabase } from '../src/lib/supabase';
import { Botao, Cabecalho, Campo, Erro, Sucesso, Tela, Texto } from '../src/components/ui';

// Segurança: qualquer usuário troca a própria senha (a senha nunca é exibida nem armazenada em texto).
export default function Seguranca() {
  const [atual, setAtual] = useState(''); const [s1, setS1] = useState(''); const [s2, setS2] = useState(''); const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null); const [carregando, setCarregando] = useState(false);
  async function salvar() {
    setErro(null); setOk(null);
    if (!atual) return setErro('Informe a sua senha atual.');
    const inv = await validarSenhaCompleta(s1); if (inv) return setErro(inv);
    if (s1 === atual) return setErro('A nova senha precisa ser diferente da senha atual.');
    if (s1 !== s2) return setErro(MSG_SENHAS_DIFERENTES);
    setCarregando(true); const { error } = await supabase.auth.updateUser({ password: s1, current_password: atual }); setCarregando(false);
    if (error) return setErro(erroSenhaSupabase(error, 'Não foi possível alterar a senha. Tente novamente.'));
    setAtual(''); setS1(''); setS2(''); setOk('Senha alterada com sucesso.');
  }
  return (
    <Tela>
      <Cabecalho titulo="Segurança" />
      <Texto muted>{DICA_SENHA}</Texto>
      <Campo rotulo="Senha atual" value={atual} onChangeText={setAtual} secureTextEntry testID="seg-atual" />
      <Campo rotulo="Nova senha" value={s1} onChangeText={setS1} secureTextEntry testID="seg-senha" />
      <Campo rotulo="Confirmar nova senha" value={s2} onChangeText={setS2} secureTextEntry erro={s2 && s1 !== s2 ? MSG_SENHAS_DIFERENTES : undefined} testID="seg-confirma" />
      {erro ? <Erro mensagem={erro} /> : null}{ok ? <Sucesso mensagem={ok} /> : null}
      <Botao titulo="Alterar senha" onPress={salvar} carregando={carregando} testID="seg-salvar" />
    </Tela>
  );
}
