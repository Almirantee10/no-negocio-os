import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useTheme } from '../../src/lib/useTheme';
import { useAdminAcao, useAdminRpc } from '../../src/lib/queries/admin';
import { BotaoMini, Caixa, Estado, GradeAuto, Opcoes, Pagina, Painel, Retorno, TabelaAdmin, fDataHora } from '../../src/components/admin/ui';

const GRUPOS = [{ id: 'todos', rotulo: 'Todos os clientes' }, { id: 'teste', rotulo: 'Em teste' }, { id: 'teste_vencendo', rotulo: 'Testes perto de vencer' }, { id: 'teste_expirado', rotulo: 'Testes expirados' }, { id: 'ativos', rotulo: 'Assinantes ativos' }, { id: 'inadimplentes', rotulo: 'Inadimplentes' }, { id: 'cancelados', rotulo: 'Cancelados' }, { id: 'segmento', rotulo: 'Por segmento' }];
const SEGS = ['urbano', 'agro', 'interna', 'assistencia'];

export default function Comunicacao() {
  const t = useTheme(); const q = useAdminRpc<any>('comunicacao', 'admin_comunicacao'); const enviar = useAdminAcao('admin_comunicar'); const modelo = useAdminAcao('admin_modelo_salvar'); const apagar = useAdminAcao('admin_modelo_excluir');
  const [grupo, setGrupo] = useState('teste_vencendo'); const [seg, setSeg] = useState('urbano'); const [canal, setCanal] = useState<'app' | 'email'>('app'); const [titulo, setTitulo] = useState(''); const [corpo, setCorpo] = useState(''); const [msg, setMsg] = useState<any>(null);
  const mandar = async () => { setMsg(null); try { const n = await enviar.mutateAsync({ p_grupo: grupo, p_segmento: grupo === 'segmento' ? seg : null, p_canal: canal, p_titulo: titulo, p_corpo: corpo } as any); setMsg({ ok: `Enviado para ${n} empresa(s).` }); setTitulo(''); setCorpo(''); } catch (e: any) { setMsg({ erro: e.message }); } };
  const salvarModelo = async () => { setMsg(null); try { await modelo.mutateAsync({ p: { nome: titulo, assunto: titulo, corpo, canal } } as any); setMsg({ ok: 'Modelo salvo.' }); } catch (e: any) { setMsg({ erro: e.message }); } };
  return (
    <Pagina titulo="Comunicação" sub="Avisos no aplicativo e e-mails para grupos de clientes. Conversa por WhatsApp é aberta individualmente na ficha de cada cliente.">
      <Estado carregando={q.isLoading} erro={q.error} onTentar={() => q.refetch()}>
        <GradeAuto min={420}>
          <Painel titulo="Novo comunicado">
            <Text style={{ color: t.muted, fontSize: 13 }}>Destinatários</Text><Opcoes opcoes={GRUPOS} valor={grupo} onChange={setGrupo} />
            {grupo === 'segmento' ? <Opcoes opcoes={SEGS.map((s) => ({ id: s, rotulo: s }))} valor={seg} onChange={setSeg} /> : null}
            <Text style={{ color: t.muted, fontSize: 13 }}>Canal</Text><Opcoes opcoes={[{ id: 'app', rotulo: 'Aviso no aplicativo' }, { id: 'email', rotulo: 'E-mail (fila de envio)' }]} valor={canal} onChange={(v) => setCanal(v as any)} />
            {canal === 'email' ? <Text style={{ color: t.muted, fontSize: 12 }}>O e-mail entra na fila; o envio efetivo depende da configuração de e-mail (SMTP) da plataforma, ainda não ativada.</Text> : null}
            <Caixa rotulo="Título" valor={titulo} onChange={setTitulo} testID="com-titulo" /><Caixa rotulo="Mensagem" valor={corpo} onChange={setCorpo} multiline testID="com-corpo" /><Retorno msg={msg} />
            <View style={{ flexDirection: 'row', gap: 8 }}><BotaoMini titulo={enviar.isPending ? 'Enviando…' : 'Enviar agora'} ativo onPress={mandar} testID="com-enviar" /><BotaoMini titulo="Salvar como modelo" onPress={salvarModelo} /></View></Painel>
          <Painel titulo="Modelos de mensagem">{(q.data?.modelos ?? []).map((m: any) => <View key={m.id} style={{ borderTopWidth: 1, borderTopColor: t.border, paddingVertical: 8, gap: 4 }}><Text style={{ color: t.fg, fontWeight: '700' }}>{m.nome}</Text><Text style={{ color: t.muted, fontSize: 13 }} numberOfLines={2}>{m.corpo}</Text>
            <View style={{ flexDirection: 'row', gap: 6 }}><BotaoMini titulo="Usar" onPress={() => { setTitulo(m.assunto ?? m.nome); setCorpo(m.corpo); }} /><BotaoMini titulo="Excluir" perigo onPress={() => apagar.mutate({ p_id: m.id } as any)} /></View></View>)}</Painel>
        </GradeAuto>
        <Painel titulo="Histórico de comunicados"><TabelaAdmin tamanho={10} linhas={q.data?.comunicados ?? []} vazio="Nenhum comunicado enviado." colunas={[{ id: 'd', titulo: 'Data', render: (r: any) => fDataHora(r.criado_em), valor: (r: any) => r.criado_em }, { id: 'g', titulo: 'Grupo', largura: 170, render: (r: any) => r.grupo }, { id: 'c', titulo: 'Canal', render: (r: any) => r.canal }, { id: 't', titulo: 'Título', largura: 240, render: (r: any) => r.titulo }, { id: 'n', titulo: 'Empresas', render: (r: any) => String(r.total) }]} /></Painel>
      </Estado>
    </Pagina>
  );
}
