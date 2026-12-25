import React, { useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTheme } from '../../src/lib/useTheme';
import { useAdminAcao, useAdminRpc, useAdminPerm, pode } from '../../src/lib/queries/admin';
import { BotaoMini, Estado, GradeAuto, Kpi, Pagina, Painel, Retorno, Selo, fDataHora } from '../../src/components/admin/ui';

const ROT: Record<string, string> = { aberto: 'Novo chamado', em_andamento: 'Em atendimento', resolvido: 'Resolvido' };
export default function Suporte() {
  const t = useTheme(); const perm = useAdminPerm(); const q = useAdminRpc<any[]>('chamados', 'admin_chamados', {}, pode(perm.data, 'empresas.ver')); const mut = useAdminAcao<{ p_id: string; p_status: string }>('admin_chamado_status');
  const [f, setF] = useState<string | null>('aberto'); const [msg, setMsg] = useState<{ ok?: string; erro?: string } | null>(null);
  const todos = q.data ?? []; const vis = todos.filter((c) => !f || c.status === f);
  const mudar = (id: string, s: string) => mut.mutate({ p_id: id, p_status: s }, { onSuccess: () => setMsg({ ok: 'Chamado atualizado.' }), onError: (e: any) => setMsg({ erro: e.message }) });
  return (
    <Pagina titulo="Central de suporte" sub="Chamados abertos pelas empresas no aplicativo">
      <Estado carregando={q.isLoading} erro={q.error} onTentar={() => q.refetch()}>
        <GradeAuto min={160}>{Object.entries(ROT).map(([s, r]) => <Kpi key={s} rotulo={r} valor={String(todos.filter((c) => c.status === s).length)} tom={s === 'aberto' && todos.some((c) => c.status === s) ? 'aviso' : 'neutro'} onPress={() => setF(f === s ? null : s)} />)}</GradeAuto>
        <Retorno msg={msg} />
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}><BotaoMini titulo="Todos" ativo={!f} onPress={() => setF(null)} />{Object.entries(ROT).map(([s, r]) => <BotaoMini key={s} titulo={r} ativo={f === s} onPress={() => setF(s)} />)}</View>
        {vis.length ? vis.map((c) => (
          <Painel key={c.id} titulo={c.assunto} direita={<Selo texto={ROT[c.status] ?? c.status} tom={c.status === 'resolvido' ? 'ok' : c.status === 'aberto' ? 'aviso' : 'neutro'} />}>
            <Text style={{ color: t.muted }}>{c.empresa}{c.solicitante ? ` · ${c.solicitante}` : ''} · {fDataHora(c.criado_em)}</Text>
            <Text style={{ color: t.fg }}>{c.mensagem}</Text>
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
              {c.status !== 'em_andamento' ? <BotaoMini titulo="Em atendimento" onPress={() => mudar(c.id, 'em_andamento')} /> : null}
              {c.status !== 'resolvido' ? <BotaoMini titulo="Marcar como resolvido" icone="checkmark-circle-outline" onPress={() => mudar(c.id, 'resolvido')} /> : <BotaoMini titulo="Reabrir" onPress={() => mudar(c.id, 'aberto')} />}
              {c.whatsapp ? <BotaoMini titulo="WhatsApp" icone="logo-whatsapp" onPress={() => { void Linking.openURL(`https://wa.me/55${String(c.whatsapp).replace(/\D/g, '').replace(/^55/, '')}`); }} /> : null}
              <BotaoMini titulo="Ver empresa" onPress={() => router.push(`/admin/empresa/${c.empresa_id}` as any)} />
            </View>
          </Painel>)) : <Text style={{ color: t.muted }}>Nenhum chamado nesta situação.</Text>}
      </Estado>
    </Pagina>
  );
}
