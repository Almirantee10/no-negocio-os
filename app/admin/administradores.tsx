import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useTheme } from '../../src/lib/useTheme';
import { PAPEIS, useAdminAcao, useAdminRpc } from '../../src/lib/queries/admin';
import { BotaoMini, Caixa, Estado, Opcoes, Pagina, Painel, Retorno, Selo, TabelaAdmin, fDataHora } from '../../src/components/admin/ui';

const DESCR: Record<string, string> = { super: 'Acesso total, inclusive administradores e financeiro.', comercial: 'Empresas, contato, liberações, comercial e comunicação. Sem dados financeiros.', financeiro: 'Financeiro da plataforma, planos e cobranças. Sem contatos pessoais.', suporte: 'Consulta de empresas, contato e redefinição de senha. Sem alterar assinaturas.', analista: 'Somente leitura: empresas, relatórios e histórico, sem contatos pessoais nem financeiro.', tecnico: 'Empresas, relatórios, histórico e suporte técnico (acesso assistido), sem financeiro.' };
export default function Administradores() {
  const t = useTheme(); const q = useAdminRpc<any[]>('admins', 'admin_admins'); const salvar = useAdminAcao('admin_admin_salvar'); const [email, setEmail] = useState(''); const [nome, setNome] = useState(''); const [papel, setPapel] = useState('comercial'); const [msg, setMsg] = useState<any>(null);
  const gravar = async (e: string, p: string, n: string, a: boolean) => { setMsg(null); try { await salvar.mutateAsync({ p_email: e, p_papel: p, p_nome: n, p_ativo: a } as any); setMsg({ ok: 'Administrador salvo.' }); setEmail(''); setNome(''); } catch (x: any) { setMsg({ erro: x.message }); } };
  return (
    <Pagina titulo="Administradores" sub="Quem acessa o painel da plataforma e o que cada perfil pode ver e fazer. Independente de qualquer empresa cliente.">
      <Painel titulo="Adicionar ou alterar administrador">
        <Text style={{ color: t.muted, fontSize: 13 }}>A pessoa precisa já ter uma conta (e-mail cadastrado no aplicativo).</Text>
        <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}><Caixa rotulo="E-mail" valor={email} onChange={setEmail} testID="adm-email" /><Caixa rotulo="Nome" valor={nome} onChange={setNome} /></View>
        <Opcoes opcoes={Object.entries(PAPEIS).map(([id, rotulo]) => ({ id, rotulo }))} valor={papel} onChange={setPapel} /><Text style={{ color: t.muted, fontSize: 13 }}>{DESCR[papel]}</Text>
        <Retorno msg={msg} /><BotaoMini titulo="Salvar administrador" ativo onPress={() => gravar(email, papel, nome, true)} testID="adm-salvar" /></Painel>
      <Estado carregando={q.isLoading} erro={q.error}><TabelaAdmin linhas={(q.data ?? []).map((a) => ({ ...a, id: a.user_id }))} colunas={[
        { id: 'e', titulo: 'E-mail', largura: 240, render: (r: any) => r.email, valor: (r: any) => r.email }, { id: 'n', titulo: 'Nome', largura: 160, render: (r: any) => r.nome ?? '—' }, { id: 'p', titulo: 'Perfil', largura: 170, render: (r: any) => PAPEIS[r.papel] },
        { id: 's', titulo: 'Situação', render: (r: any) => <Selo texto={r.ativo ? 'Ativo' : 'Desativado'} tom={r.ativo ? 'ok' : 'erro'} /> }, { id: 'u', titulo: 'Último acesso', largura: 150, render: (r: any) => fDataHora(r.ultimo_acesso) },
        { id: 'a', titulo: '', largura: 130, render: (r: any) => <BotaoMini titulo={r.ativo ? 'Desativar' : 'Ativar'} perigo={r.ativo} onPress={() => gravar(r.email, r.papel, r.nome ?? '', !r.ativo)} /> }]} /></Estado>
    </Pagina>
  );
}
