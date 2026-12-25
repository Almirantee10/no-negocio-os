import React, { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { useTheme } from '../../src/lib/useTheme';
import { rpcAdmin, useAdminAcao, useAdminLinhas, useAdminRpc, useAdminPerm, pode } from '../../src/lib/queries/admin';
import { BotaoMini, Caixa, Estado, GradeAuto, Kpi, Pagina, Painel, Retorno, Selo, fDataHora } from '../../src/components/admin/ui';

const ROT: Record<string, string> = { solicitado: 'Aguardando autorização da empresa', autorizado: 'Autorizado', recusado: 'Recusado', encerrado: 'Encerrado', expirado: 'Expirado' };
export default function AcessoAssistido() {
  const t = useTheme(); const perm = useAdminPerm(); const hab = pode(perm.data, 'suporte'); const linhas = useAdminLinhas();
  const q = useAdminRpc<any[]>('acessos', 'admin_acesso_listar', {}, hab); const solicitar = useAdminAcao<any>('admin_acesso_solicitar'); const encerrar = useAdminAcao<any>('admin_acesso_encerrar');
  const [busca, setBusca] = useState(''); const [emp, setEmp] = useState<string | null>(null); const [motivo, setMotivo] = useState(''); const [min, setMin] = useState('30'); const [msg, setMsg] = useState<any>(null);
  const [resumo, setResumo] = useState<{ id: string; d: any } | null>(null);
  const nome = useMemo(() => new Map((linhas.data ?? []).map((l) => [l.id, l.nome_fantasia || l.nome])), [linhas.data]);
  const sug = busca.trim().length >= 2 ? (linhas.data ?? []).filter((l) => `${l.nome} ${l.nome_fantasia ?? ''}`.toLowerCase().includes(busca.trim().toLowerCase())).slice(0, 6) : [];
  async function pedir() {
    setMsg(null); if (!emp) return setMsg({ erro: 'Escolha a empresa.' });
    try { await solicitar.mutateAsync({ p_empresa: emp, p_motivo: motivo, p_minutos: Number(min) || 30 }); setMsg({ ok: 'Solicitação enviada. A empresa precisa autorizar dentro do aplicativo.' }); setMotivo(''); setEmp(null); setBusca(''); } catch (e: any) { setMsg({ erro: e.message }); }
  }
  async function abrir(id: string) { setMsg(null); try { setResumo({ id, d: await rpcAdmin('admin_assistido_resumo', { p_id: id }) }); } catch (e: any) { setMsg({ erro: e.message }); q.refetch(); } }
  return (
    <Pagina titulo="Acesso assistido" sub="Consulta somente leitura, autorizada pela empresa, com prazo curto e registro de tudo. Nunca pedimos a senha do cliente.">
      <Estado carregando={q.isLoading} erro={q.error} onTentar={() => q.refetch()}>
        <Retorno msg={msg} />
        {resumo ? <Painel titulo="SESSÃO DE SUPORTE EM ANDAMENTO · SOMENTE LEITURA" direita={<BotaoMini titulo="Encerrar sessão" perigo onPress={async () => { try { await encerrar.mutateAsync({ p_id: resumo.id }); setResumo(null); setMsg({ ok: 'Sessão encerrada.' }); } catch (e: any) { setMsg({ erro: e.message }); } }} />} style={{ borderColor: '#D97706', borderWidth: 2 }}>
          <Text style={{ color: t.fg, fontWeight: '700' }}>Motivo: {resumo.d.motivo}</Text><Text style={{ color: t.muted }}>Expira em {fDataHora(resumo.d.expira_em)}. Toda consulta é registrada.</Text>
          <GradeAuto min={140}><Kpi rotulo="Usuários ativos" valor={String(resumo.d.usuarios)} /><Kpi rotulo="Clientes" valor={String(resumo.d.clientes)} /><Kpi rotulo="Equipamentos" valor={String(resumo.d.equipamentos)} /><Kpi rotulo="Orçamentos" valor={String(resumo.d.orcamentos)} /></GradeAuto>
          <Text style={{ color: t.fg, fontWeight: '700' }}>O.S. por situação</Text><Text style={{ color: t.muted }}>{(resumo.d.os_status as any[]).map((s) => `${String(s.status).replace(/_/g, ' ')}: ${s.n}`).join(' · ') || 'Nenhuma O.S.'}</Text>
          <Text style={{ color: t.fg, fontWeight: '700' }}>Últimas O.S. (sem dados de clientes finais, valores, fotos ou assinaturas)</Text>
          {(resumo.d.os_recentes as any[]).map((o) => <Text key={o.numero} style={{ color: t.muted }}>#{o.numero} · {String(o.status).replace(/_/g, ' ')} · criada em {fDataHora(o.criado_em)}{o.finalizado_em ? ` · finalizada em ${fDataHora(o.finalizado_em)}` : ''}</Text>)}
        </Painel> : null}
        <Painel titulo="Solicitar acesso">
          <Caixa rotulo="Empresa (digite o nome)" valor={busca} onChange={(v) => { setBusca(v); setEmp(null); }} testID="aa-busca" />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{sug.map((l) => <BotaoMini key={l.id} titulo={l.nome_fantasia || l.nome} ativo={emp === l.id} onPress={() => { setEmp(l.id); setBusca(l.nome_fantasia || l.nome); }} />)}</View>
          <Caixa rotulo="Motivo do acesso (obrigatório, mínimo 10 caracteres)" valor={motivo} onChange={setMotivo} multiline testID="aa-motivo" />
          <View style={{ maxWidth: 200 }}><Caixa rotulo="Duração (10 a 120 min)" valor={min} onChange={(v) => setMin(v.replace(/\D/g, ''))} teclado="number-pad" /></View>
          <BotaoMini titulo="Solicitar autorização à empresa" ativo icone="eye-outline" onPress={pedir} testID="aa-solicitar" />
        </Painel>
        <Painel titulo="Solicitações e sessões">
          {(q.data ?? []).length ? (q.data ?? []).map((a) => (
            <View key={a.id} style={{ borderTopWidth: 1, borderTopColor: t.border, paddingVertical: 8, gap: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}><Text style={{ color: t.fg, fontWeight: '800' }}>{nome.get(a.empresa_id) ?? '—'}</Text><Selo texto={ROT[a.status] ?? a.status} tom={a.status === 'autorizado' ? 'ok' : a.status === 'solicitado' ? 'aviso' : 'neutro'} /></View>
              <Text style={{ color: t.muted }}>{a.motivo} · solicitado em {fDataHora(a.solicitado_em)}{a.admin_nome ? ` por ${a.admin_nome}` : ''}</Text>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {a.status === 'autorizado' ? <BotaoMini titulo="Abrir (somente leitura)" ativo onPress={() => abrir(a.id)} /> : null}
                {['solicitado', 'autorizado'].includes(a.status) ? <BotaoMini titulo={a.status === 'solicitado' ? 'Cancelar' : 'Encerrar'} perigo onPress={async () => { try { await encerrar.mutateAsync({ p_id: a.id }); if (resumo?.id === a.id) setResumo(null); } catch (e: any) { setMsg({ erro: e.message }); } }} /> : null}
              </View>
            </View>)) : <Text style={{ color: t.muted }}>Nenhuma solicitação ainda.</Text>}
        </Painel>
      </Estado>
    </Pagina>
  );
}
