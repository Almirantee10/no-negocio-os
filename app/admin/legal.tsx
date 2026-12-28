import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useTheme } from '../../src/lib/useTheme';
import { useAdminAcao, useAdminPerm, useAdminRpc, pode } from '../../src/lib/queries/admin';
import { BotaoMini, Caixa, Estado, Pagina, Painel, Selo, fData } from '../../src/components/admin/ui';

const TIPOS: [string, string][] = [['privacidade', 'Política de Privacidade'], ['termos', 'Termos de Uso'], ['cancelamento', 'Cancelamento e Reembolso'], ['cookies', 'Política de Cookies']];
const CAMPOS: [string, string][] = [['razao_social', 'Razão social'], ['nome_fantasia', 'Nome fantasia'], ['cnpj', 'CPF ou CNPJ'], ['endereco', 'Endereço'], ['email_atendimento', 'E-mail de atendimento'], ['email_privacidade', 'E-mail de privacidade'], ['encarregado', 'Encarregado (DPO)'], ['whatsapp', 'WhatsApp']];
const STATUS: [string, string][] = [['recebida', 'Recebida'], ['em_analise', 'Em análise'], ['concluida', 'Concluída'], ['recusada', 'Recusada']];

// Documentos legais versionados: edita-se um RASCUNHO; publicar cria nova versão vigente e arquiva a anterior (nada é sobrescrito). Publicação exige dados oficiais e texto sem [DEFINIR]/[CONFIRMAR].
export default function Legal() {
  const t = useTheme(); const perm = useAdminPerm(); const q = useAdminRpc<any>('legal', 'admin_legal', {}, pode(perm.data, 'empresas.ver'));
  const salvarEmpresa = useAdminAcao<any>('admin_legal_empresa_salvar'); const salvarDoc = useAdminAcao<any>('admin_legal_salvar'); const publicar = useAdminAcao<any>('admin_legal_publicar'); const lgpd = useAdminAcao<any>('admin_lgpd_status');
  const [emp, setEmp] = useState<Record<string, string>>({}); const [tipo, setTipo] = useState('privacidade'); const [texto, setTexto] = useState(''); const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => { if (q.data?.empresa) setEmp(Object.fromEntries(CAMPOS.map(([k]) => [k, q.data.empresa[k] ?? '']))); }, [q.data?.empresa]);
  const docs = (q.data?.documentos ?? []).filter((d: any) => d.tipo === tipo); const edit = docs.find((d: any) => d.status === 'rascunho') ?? docs[0];
  useEffect(() => { setTexto(edit?.conteudo ?? ''); }, [edit?.id]);
  const exec = async (fn: () => Promise<any>, ok: string) => { setMsg(null); try { await fn(); setMsg(ok); } catch (e: any) { setMsg(e.message ?? 'Não foi possível concluir.'); } };
  return (
    <Pagina titulo="Documentos legais e privacidade" sub="Minutas em rascunho. A publicação é bloqueada até os dados oficiais da empresa estarem preenchidos e a revisão jurídica concluída.">
      <Estado carregando={q.isLoading} erro={q.error} onTentar={() => q.refetch()}>
        {msg ? <Text style={{ color: t.fg, fontWeight: '700' }}>{msg}</Text> : null}
        <Painel titulo="Dados oficiais da empresa (aparecem nos documentos e no rodapé do site)">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>{CAMPOS.map(([k, r]) => <Caixa key={k} rotulo={r} valor={emp[k] ?? ''} onChange={(v) => setEmp({ ...emp, [k]: v })} />)}</View>
          <BotaoMini titulo="Salvar dados da empresa" ativo onPress={() => exec(() => salvarEmpresa.mutateAsync({ p: emp }), 'Dados da empresa salvos.')} />
        </Painel>
        <Painel titulo="Documentos">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{TIPOS.map(([k, r]) => <BotaoMini key={k} titulo={r} ativo={tipo === k} onPress={() => setTipo(k)} />)}</View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{docs.map((d: any) => <Selo key={d.id} texto={`v${d.versao} · ${d.status}${d.publicado_em ? ' · ' + fData(d.publicado_em) : ''}`} tom={d.status === 'publicado' ? 'ok' : d.status === 'rascunho' ? 'aviso' : 'neutro'} />)}</View>
          <Caixa rotulo={`Texto (${edit?.status === 'publicado' ? 'versão publicada: ao salvar cria novo rascunho' : 'rascunho'})`} valor={texto} onChange={setTexto} multiline />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <BotaoMini titulo="Salvar rascunho" onPress={() => exec(() => salvarDoc.mutateAsync({ p_tipo: tipo, p_titulo: edit?.titulo ?? TIPOS.find((x) => x[0] === tipo)![1], p_conteudo: texto }), 'Rascunho salvo.')} />
            {edit?.status === 'rascunho' ? <BotaoMini titulo={`Publicar v${edit.versao}`} ativo onPress={() => exec(() => publicar.mutateAsync({ p_tipo: tipo, p_versao: edit.versao }), 'Versão publicada.')} /> : null}
          </View>
          <Text style={{ color: t.muted, fontSize: 12 }}>Prévia: depois de publicar, a página pública fica em /{tipo === 'privacidade' ? 'politica-de-privacidade' : tipo === 'termos' ? 'termos-de-uso' : tipo === 'cancelamento' ? 'cancelamento-e-reembolso' : 'politica-de-cookies'}. Versões anteriores ficam guardadas para comprovação.</Text>
        </Painel>
        <Painel titulo={`Registros de aceite (${(q.data?.aceites ?? []).length})`}>
          {(q.data?.aceites ?? []).slice(0, 30).map((a: any) => <Text key={a.id} style={{ color: t.fg, fontSize: 13 }}>{fData(a.aceito_em)} · {a.email} · Termos v{a.termos_versao ?? '—'} · Privacidade v{a.privacidade_versao ?? '—'}{a.versoes_publicadas ? '' : ' (minuta, não publicada)'}</Text>)}
          {!(q.data?.aceites ?? []).length ? <Text style={{ color: t.muted }}>Nenhum aceite registrado.</Text> : null}
        </Painel>
        <Painel titulo={`Solicitações de privacidade (LGPD) (${(q.data?.lgpd ?? []).length})`}>
          {(q.data?.lgpd ?? []).map((s: any) => <View key={s.id} style={{ gap: 6, borderTopWidth: 1, borderColor: t.border, paddingTop: 8 }}>
            <Text style={{ color: t.fg, fontWeight: '700' }}>{s.protocolo} · {s.tipo} · {fData(s.criado_em)}</Text>{s.detalhe ? <Text style={{ color: t.muted }}>{s.detalhe}</Text> : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{STATUS.map(([k, r]) => <BotaoMini key={k} titulo={r} ativo={s.status === k} onPress={() => exec(() => lgpd.mutateAsync({ p_id: s.id, p_status: k, p_resposta: s.resposta ?? '' }), 'Status atualizado.')} />)}</View></View>)}
          {!(q.data?.lgpd ?? []).length ? <Text style={{ color: t.muted }}>Nenhuma solicitação.</Text> : null}
        </Painel>
      </Estado>
    </Pagina>
  );
}
