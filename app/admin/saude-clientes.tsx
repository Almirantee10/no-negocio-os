import React, { useMemo, useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTheme } from '../../src/lib/useTheme';
import { useAdminLinhas, useAdminRpc, useAdminPerm, pode } from '../../src/lib/queries/admin';
import { CRITERIOS_PADRAO, classificarSaude, type Criterios, type Saude } from '../../src/lib/adminCentral';
import { BotaoMini, Caixa, Estado, GradeAuto, Kpi, Pagina, Painel, Selo, TabelaAdmin, fData } from '../../src/components/admin/ui';
import type { Tom } from '../../src/lib/admin';

const TOM: Record<Saude, Tom> = { Ativo: 'ok', 'Baixa utilização': 'aviso', Inativo: 'erro', 'Em implantação': 'neutro', 'Em risco': 'erro' };
const CHAVE = 'nno_admin_criterios_saude';
const ler = (): Criterios => { try { return { ...CRITERIOS_PADRAO, ...JSON.parse((globalThis as any).localStorage?.getItem(CHAVE) ?? '{}') }; } catch { return CRITERIOS_PADRAO; } };
export default function SaudeClientes() {
  const t = useTheme(); const perm = useAdminPerm(); const linhas = useAdminLinhas(); const impl = useAdminRpc<{ id: string; etapas: boolean[] }[]>('implantacao', 'admin_implantacao', {}, pode(perm.data, 'empresas.ver'));
  const [crit, setCrit] = useState<Criterios>(ler); const [f, setF] = useState<Saude | null>(null); const [cfg, setCfg] = useState(false);
  const salvar = (c: Criterios) => { setCrit(c); try { (globalThis as any).localStorage?.setItem(CHAVE, JSON.stringify(c)); } catch { /* sem armazenamento */ } };
  const etapas = useMemo(() => new Map((impl.data ?? []).map((x) => [x.id, x.etapas])), [impl.data]);
  const rows = useMemo(() => (linhas.data ?? []).filter((l) => !['cancelada', 'teste_expirado'].includes(l.status)).map((l) => ({ id: l.id, l, ...classificarSaude(l, etapas.get(l.id), crit) })), [linhas.data, etapas, crit]);
  const vis = rows.filter((r) => !f || r.saude === f); const n = (s: Saude) => rows.filter((r) => r.saude === s).length;
  const num = (k: keyof Criterios, rot: string) => <View style={{ minWidth: 180 }}><Caixa rotulo={rot} valor={String(crit[k])} teclado="number-pad" onChange={(v) => { const x = Math.max(1, Number(v.replace(/\D/g, '')) || 1); salvar({ ...crit, [k]: x }); }} /></View>;
  return (
    <Pagina titulo="Saúde dos clientes" sub="Classificação automática do nível de utilização. Empresa inativa não é considerada cancelada." acoes={<BotaoMini titulo="Critérios" icone="options-outline" ativo={cfg} onPress={() => setCfg(!cfg)} />}>
      <Estado carregando={linhas.isLoading || impl.isLoading} erro={linhas.error || impl.error} onTentar={() => { linhas.refetch(); impl.refetch(); }}>
        {cfg ? <Painel titulo="Critérios (salvos neste navegador)"><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>{num('inativoDias', 'Inativo após (dias sem acessar)')}{num('riscoDias', 'Em risco após (dias sem acessar)')}{num('baixaAcoes', 'Baixa utilização: menos de (ações em 30 dias)')}{num('implantacaoDias', 'Implantação: até (dias do cadastro)')}</View></Painel> : null}
        <GradeAuto min={150}>
          {(['Ativo', 'Baixa utilização', 'Em risco', 'Inativo', 'Em implantação'] as Saude[]).map((s) => <Kpi key={s} rotulo={s} valor={String(n(s))} tom={TOM[s]} onPress={() => setF(f === s ? null : s)} />)}
        </GradeAuto>
        {f ? <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}><Text style={{ color: t.muted }}>Filtro:</Text><BotaoMini titulo={`${f} ✕`} ativo onPress={() => setF(null)} /></View> : null}
        <TabelaAdmin testID="tabela-saude" linhas={vis} onAbrir={(r: any) => router.push(`/admin/empresa/${r.id}` as any)} vazio="Nenhuma empresa nesta classificação." colunas={[
          { id: 'nome', titulo: 'Empresa', largura: 200, render: (r) => r.l.nome_fantasia || r.l.nome, valor: (r) => r.l.nome },
          { id: 'saude', titulo: 'Saúde', largura: 150, render: (r) => <Selo texto={r.saude} tom={TOM[r.saude as Saude]} />, valor: (r) => r.saude },
          { id: 'mot', titulo: 'Motivo', largura: 320, render: (r) => <Text style={{ color: t.fg }}>{r.motivos.join('; ')}</Text> },
          { id: 'ult', titulo: 'Último acesso', largura: 120, render: (r) => fData(r.l.ultimo_acesso), valor: (r) => r.l.ultimo_acesso },
          { id: 'acoes', titulo: 'Ações 30 dias', largura: 110, render: (r) => String(r.l.acoes_30d ?? 0), valor: (r) => r.l.acoes_30d ?? 0 },
          { id: 'ct', titulo: 'Contato', largura: 110, render: (r) => r.l.whatsapp ? <BotaoMini titulo="WhatsApp" icone="logo-whatsapp" onPress={() => { void Linking.openURL(`https://wa.me/55${r.l.whatsapp!.replace(/\D/g, '').replace(/^55/, '')}?text=${encodeURIComponent(`Olá! Aqui é do NO NEGÓCIO O.S. Podemos ajudar você a aproveitar melhor o sistema?`)}`); }} /> : <Text style={{ color: t.muted }}>—</Text> },
        ]} />
      </Estado>
    </Pagina>
  );
}
