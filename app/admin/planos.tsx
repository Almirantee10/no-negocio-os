import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useTheme } from '../../src/lib/useTheme';
import { pode, useAdminAcao, useAdminPerm, useAdminRpc } from '../../src/lib/queries/admin';
import { usePlanosPublicos } from '../../src/components/PlanosCards';
import { formatBRL } from '../../src/lib/money';
import { BotaoMini, Caixa, Estado, GradeAuto, Pagina, Painel, Par, Retorno, Selo, TabelaAdmin, fData } from '../../src/components/admin/ui';

export default function Planos() {
  const t = useTheme(); const perm = useAdminPerm(); const edita = pode(perm.data, 'planos.gerenciar'); const q = useAdminRpc<any>('planos', 'admin_planos');
  const pl = usePlanosPublicos(); const salvar = useAdminAcao('admin_plano_salvar'); const criar = useAdminAcao('admin_cupom_criar'); const criarPromo = useAdminAcao('admin_cupom_promo_criar'); const ativo = useAdminAcao('admin_cupom_ativo');
  const [f, setF] = useState({ nome: '', preco: '', usuarios: '', trial: '', tol: '', recursos: '' }); const [msg, setMsg] = useState<any>(null); const [cup, setCup] = useState({ codigo: '', pct: '10', ate: '', max: '' });
  useEffect(() => { const d = q.data; if (d) setF({ nome: d.plano.nome, preco: String(d.plano.preco_mensal).replace('.', ','), usuarios: String(d.plano.max_usuarios), trial: String(d.trial_dias), tol: String(d.tolerancia_dias), recursos: (d.plano.recursos ?? []).join('\n') }); }, [q.data]);
  const gravar = async () => { setMsg(null); try { await salvar.mutateAsync({ p: { nome: f.nome, preco_mensal: Number(f.preco.replace(',', '.')), max_usuarios: Number(f.usuarios), recursos: f.recursos.split('\n').map((x) => x.trim()).filter(Boolean) }, p_trial: Number(f.trial), p_tolerancia: Number(f.tol) } as any); setMsg({ ok: 'Plano salvo. Contratos já ativos mantêm o valor contratado.' }); } catch (e: any) { setMsg({ erro: e.message }); } };
  const novoCupomPromo = async () => { setMsg(null); try { await criarPromo.mutateAsync({ p_codigo: cup.codigo, p_valido_ate: cup.ate ? new Date(`${cup.ate}T23:59:59-03:00`).toISOString() : null, p_max_usos: cup.max ? Number(cup.max) : null } as any); setCup({ codigo: '', pct: '10', ate: '', max: '' }); setMsg({ ok: 'Cupom de 1º mês promocional criado.' }); } catch (e: any) { setMsg({ erro: e.message ?? 'Não foi possível criar o cupom.' }); } };
  const novoCupom = async () => { setMsg(null); try { await criar.mutateAsync({ p_codigo: cup.codigo, p_pct: Number(cup.pct.replace(',', '.')), p_valido_ate: cup.ate ? new Date(`${cup.ate}T23:59:59-03:00`).toISOString() : null, p_max_usos: cup.max ? Number(cup.max) : null } as any); setCup({ codigo: '', pct: '10', ate: '', max: '' }); setMsg({ ok: 'Cupom criado.' }); } catch (e: any) { setMsg({ erro: e.message }); } };
  const d = q.data;
  return (
    <Pagina titulo="Planos e preços" sub="Planos PRO e MASTER (mesmas funcionalidades; muda a capacidade de usuários e fotos por O.S.). Alterações de preço valem para novas contratações; clientes já assinantes mantêm o valor contratado.">
      <Estado carregando={q.isLoading} erro={q.error} onTentar={() => q.refetch()}>{d ? <>
        <Retorno msg={msg} />
        <GradeAuto min={380}>
          <Painel titulo="Plano vigente">
            {edita ? <><Caixa rotulo="Nome do plano" valor={f.nome} onChange={(v) => setF({ ...f, nome: v })} /><Caixa rotulo="Valor mensal (R$)" valor={f.preco} onChange={(v) => setF({ ...f, preco: v })} teclado="decimal-pad" testID="plano-preco" />
              <Caixa rotulo="Usuários incluídos (proprietário + equipe)" valor={f.usuarios} onChange={(v) => setF({ ...f, usuarios: v })} teclado="numeric" /><Caixa rotulo="Dias de teste grátis" valor={f.trial} onChange={(v) => setF({ ...f, trial: v })} teclado="numeric" />
              <Caixa rotulo="Tolerância após vencimento (dias)" valor={f.tol} onChange={(v) => setF({ ...f, tol: v })} teclado="numeric" /><Caixa rotulo="Recursos (um por linha)" valor={f.recursos} onChange={(v) => setF({ ...f, recursos: v })} multiline />
              <BotaoMini titulo={salvar.isPending ? 'Salvando…' : 'Salvar plano'} ativo onPress={gravar} testID="plano-salvar" /></> : <><Par r="Plano" v={d.plano.nome} /><Par r="Valor mensal" v={formatBRL(Number(d.plano.preco_mensal))} /><Par r="Usuários" v={d.plano.max_usuarios} /><Par r="Teste grátis" v={`${d.trial_dias} dias`} /></>}
            <Text style={{ color: t.muted, fontSize: 12 }}>{d.contratos_com_valor_diferente} contrato(s) com valor diferente do preço atual (mantidos até acordo comercial).</Text></Painel>
          <Painel titulo="Planos ofertados">
            {(pl.data ?? []).map((p) => <Par key={p.codigo} r={`${p.nome} · ${p.codigo}`} v={`${formatBRL(p.preco_mensal)} · ${p.max_usuarios} usuários · ${p.max_fotos_os} fotos/O.S.`} />)}
            <Text style={{ color: t.muted, fontSize: 12 }}>O formulário ao lado edita o plano PRO vigente. Valores de assinaturas já contratadas não mudam sozinhos.</Text></Painel>
          <Painel titulo="Cupons e descontos">
            {edita ? <><View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}><Caixa rotulo="Código" valor={cup.codigo} onChange={(v) => setCup({ ...cup, codigo: v })} testID="cupom-codigo" /><Caixa rotulo="Desconto (%)" valor={cup.pct} onChange={(v) => setCup({ ...cup, pct: v })} teclado="decimal-pad" /></View>
              <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}><Caixa rotulo="Validade (AAAA-MM-DD)" valor={cup.ate} onChange={(v) => setCup({ ...cup, ate: v })} /><Caixa rotulo="Máx. de usos" valor={cup.max} onChange={(v) => setCup({ ...cup, max: v })} teclado="numeric" /></View>
              <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}><BotaoMini titulo="Criar cupom de 1º mês promocional" ativo onPress={novoCupomPromo} testID="cupom-promo-criar" /><BotaoMini titulo="Criar cupom de desconto (%)" onPress={novoCupom} testID="cupom-criar" /></View>
              <Text style={{ color: t.muted, fontSize: 12 }}>Cupom de 1º mês: PRO R$ 49,99 e MASTER R$ 79,89 só na primeira mensalidade; depois, preço normal. Quem não usa cupom paga o preço normal. O campo "Desconto" só vale para o cupom de desconto (%).</Text></> : null}
            <TabelaAdmin tamanho={8} linhas={d.cupons} vazio="Nenhum cupom criado." colunas={[{ id: 'c', titulo: 'Código', render: (r: any) => r.codigo }, { id: 'p', titulo: 'Tipo', render: (r: any) => (r.tipo === 'primeiro_mes' ? '1º mês promo' : `${r.desconto_pct}%`) }, { id: 'u', titulo: 'Usos', render: (r: any) => `${r.usos}${r.max_usos ? `/${r.max_usos}` : ''}` }, { id: 'v', titulo: 'Validade', render: (r: any) => fData(r.valido_ate) },
              { id: 'a', titulo: '', largura: 120, render: (r: any) => edita ? <BotaoMini titulo={r.ativo ? 'Desativar' : 'Ativar'} onPress={() => ativo.mutate({ p_id: r.id, p_ativo: !r.ativo } as any)} /> : <Selo texto={r.ativo ? 'ativo' : 'inativo'} /> }]} /></Painel>
        </GradeAuto></> : null}
      </Estado>
    </Pagina>
  );
}
