import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../src/lib/supabase';
import { useSessao } from '../../src/lib/queries/sessao';
import { tiposDaEmpresa } from '../../src/lib/tiposNegocio';
import { unidadesPermitidas } from '../../src/lib/sugestoes';
import { mover, paraNumero, validaServico, type FormServico } from '../../src/lib/servicosCatalogo';
import { useEstruturaCatalogo, useProvisionar, useSalvarServicoCat, type ServicoCat } from '../../src/lib/queries/catalogoServicos';
import { Seletor } from '../../src/components/Seletor';
import { Botao, Cabecalho, Campo, Cartao, Carregando, Chip, Erro, EstadoVazio, Sucesso, Tela, Texto } from '../../src/components/ui';

const vazio: FormServico = { nome: '', categoria_id: '', descricao: '', tipos_ids: [], unidade: 'servico', valor: '', custo: '', garantia: '' };
const brl = (n: number) => 'R$ ' + n.toFixed(2).replace('.', ',');

export default function Servicos() {
  const { empresa, pode } = useSessao(); const qc = useQueryClient(); const podeEditar = pode('catalogo.gerenciar') || pode('config.editar');
  const tiposEmp = tiposDaEmpresa(empresa); const unidades = unidadesPermitidas(tiposEmp);
  const { data, isLoading, error, refetch } = useEstruturaCatalogo(); const salvar = useSalvarServicoCat(); const prov = useProvisionar();
  const [busca, setBusca] = useState(''); const [cat, setCat] = useState<string | null>(null); const [inativos, setInativos] = useState(false);
  const [f, setF] = useState<(FormServico & { id?: string; ativo?: boolean; ordem?: number }) | null>(null); const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null);
  const catNome = useMemo(() => new Map((data?.categorias ?? []).map((c) => [c.id, c.nome])), [data]);
  const lista = useMemo(() => (data?.servicos ?? []).filter((s) => (inativos || s.ativo) && (!cat || s.categoria_id === cat) && (!busca.trim() || (s.nome + ' ' + (catNome.get(s.categoria_id) ?? '')).toLowerCase().includes(busca.trim().toLowerCase()))), [data, busca, cat, inativos, catNome]);
  const refresh = () => qc.invalidateQueries({ queryKey: ['estrutura-cat'] });
  function editar(s: ServicoCat) { setOk(null); setErro(null); setF({ id: s.id, ativo: s.ativo, ordem: s.ordem, nome: s.nome, categoria_id: s.categoria_id, descricao: s.descricao ?? '', tipos_ids: s.tipos_ids, unidade: s.unidade, valor: String(s.valor_padrao).replace('.', ','), custo: s.custo_estimado == null ? '' : String(s.custo_estimado).replace('.', ','), garantia: String(s.garantia_dias) }); }
  async function enviar() {
    if (!f) return; setErro(null); setOk(null);
    const e = validaServico(f, tiposEmp, data?.servicos ?? [], f.id); if (e) return setErro(e);
    try {
      await salvar.mutateAsync({ id: f.id, ativo: f.ativo ?? true, ordem: f.ordem ?? (data?.servicos.length ?? 0), nome: f.nome.trim(), categoria_id: f.categoria_id, descricao: f.descricao.trim() || null, tipos_ids: f.tipos_ids, unidade: f.unidade, valor_padrao: paraNumero(f.valor), custo_estimado: f.custo.trim() === '' ? null : paraNumero(f.custo), garantia_dias: f.garantia.trim() === '' ? 0 : Number(f.garantia) });
      setF(null); setOk('Serviço salvo.');
    } catch (x: any) { setErro(x.message); }
  }
  async function alternar(s: ServicoCat) { const { error } = await supabase.from('servicos_catalogo').update({ ativo: !s.ativo }).eq('id', s.id); if (error) setErro('Não foi possível alterar.'); else refresh(); }
  async function mudar(s: ServicoCat, d: -1 | 1) {
    const grupo = (data?.servicos ?? []).filter((x) => x.categoria_id === s.categoria_id); const mv = mover(grupo, s.id, d);
    for (const m of mv) await supabase.from('servicos_catalogo').update({ ordem: m.ordem }).eq('id', m.id); refresh();
  }
  async function sugerir() { setErro(null); setOk(null); try { const r = await prov.mutateAsync({ tipos: tiposEmp }); setOk(`Sugestões adicionadas: ${r.tipos} tipos, ${r.categorias} categorias, ${r.servicos} serviços. O que já existia foi mantido.`); } catch (x: any) { setErro(x.message); } }
  return (
    <Tela>
      <Cabecalho titulo="Serviços específicos" />
      <Texto muted>Serviços que você mais executa. Ao escolher um deles na O.S., descrição, valor e garantia já vêm preenchidos (você pode alterar).</Texto>
      <Campo rotulo="Buscar serviço ou categoria" value={busca} onChangeText={setBusca} testID="srv-busca" />
      <Seletor rotulo="Categoria" valor={cat} onChange={setCat} opcoes={(data?.categorias ?? []).filter((c) => c.ativo).map((c) => ({ id: c.id, rotulo: c.nome }))} placeholder="Todas as categorias" testID="srv-filtro-cat" />
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}><Chip rotulo={inativos ? 'Mostrando inativos' : 'Mostrar inativos'} ativo={inativos} onPress={() => setInativos((v) => !v)} /></View>
      {podeEditar ? <><Botao titulo="+ Novo serviço" onPress={() => { setOk(null); setErro(null); setF({ ...vazio, categoria_id: cat ?? '' }); }} testID="srv-novo" /><Botao titulo="Adicionar serviços sugeridos para o meu segmento" variante="secundario" onPress={sugerir} carregando={prov.isPending} testID="srv-sugerir" /></> : null}
      {ok ? <Sucesso mensagem={ok} /> : null}{!f && erro ? <Erro mensagem={erro} /> : null}
      {f ? (
        <Cartao>
          <Campo rotulo="Nome do serviço *" value={f.nome} onChangeText={(v) => setF({ ...f, nome: v })} testID="srv-nome" />
          <Seletor rotulo="Categoria" obrigatorio valor={f.categoria_id || null} onChange={(v) => setF({ ...f, categoria_id: v ?? '' })} opcoes={(data?.categorias ?? []).filter((c) => c.ativo || c.id === f.categoria_id).map((c) => ({ id: c.id, rotulo: c.nome }))} testID="srv-categoria" />
          <Seletor rotulo="Tipos de atendimento compatíveis (vazio = todos)" multiplo valor={f.tipos_ids} onChange={(v) => setF({ ...f, tipos_ids: v })} opcoes={(data?.tipos ?? []).filter((t) => t.ativo).map((t) => ({ id: t.id, rotulo: t.nome }))} testID="srv-tipos" />
          <Campo rotulo="Descrição" value={f.descricao} onChangeText={(v) => setF({ ...f, descricao: v })} multiline testID="srv-desc" />
          {unidades.length > 1 ? <View style={{ flexDirection: 'row', gap: 8 }}><Chip rotulo="Valor fechado" ativo={f.unidade === 'servico'} onPress={() => setF({ ...f, unidade: 'servico' })} /><Chip rotulo="Por hora" ativo={f.unidade === 'hora'} onPress={() => setF({ ...f, unidade: 'hora' })} /></View> : <Texto muted>Cobrança por serviço (sem hora).</Texto>}
          <Campo rotulo={f.unidade === 'hora' ? 'Valor da hora (R$)' : 'Valor padrão (R$)'} value={f.valor} onChangeText={(v) => setF({ ...f, valor: v })} keyboardType="decimal-pad" testID="srv-valor" />
          <Campo rotulo="Custo estimado (R$, opcional)" value={f.custo} onChangeText={(v) => setF({ ...f, custo: v })} keyboardType="decimal-pad" />
          <Campo rotulo="Garantia padrão (dias)" value={f.garantia} onChangeText={(v) => setF({ ...f, garantia: v })} keyboardType="number-pad" testID="srv-garantia" />
          {erro ? <Erro mensagem={erro} /> : null}
          <Botao titulo="Salvar serviço" onPress={enviar} carregando={salvar.isPending} testID="srv-salvar" />
          <Botao titulo="Cancelar" variante="secundario" onPress={() => { setF(null); setErro(null); }} />
        </Cartao>) : null}
      {isLoading ? <Carregando /> : error ? <Erro mensagem="Não foi possível carregar os serviços." onTentar={() => refetch()} /> : !lista.length ? <EstadoVazio titulo="Nenhum serviço" texto="Cadastre um serviço ou adicione os sugeridos para o seu segmento." /> :
        lista.map((s) => (
          <Cartao key={s.id} testID={`srv-${s.nome}`}>
            <Texto style={{ fontWeight: '700', opacity: s.ativo ? 1 : 0.5 }}>{s.nome}{s.ativo ? '' : ' (inativo)'}</Texto>
            <Texto muted>{catNome.get(s.categoria_id)} · {brl(s.valor_padrao)}{s.unidade === 'hora' ? '/h' : ''}{s.garantia_dias ? ` · garantia ${s.garantia_dias} dias` : ''}</Texto>
            {podeEditar ? <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              <Botao titulo="Editar" variante="secundario" onPress={() => editar(s)} style={{ minHeight: 40 }} />
              <Botao titulo={s.ativo ? 'Desativar' : 'Ativar'} variante="secundario" onPress={() => alternar(s)} style={{ minHeight: 40 }} />
              <Botao titulo="↑" variante="secundario" onPress={() => mudar(s, -1)} style={{ minHeight: 40, minWidth: 48 }} />
              <Botao titulo="↓" variante="secundario" onPress={() => mudar(s, 1)} style={{ minHeight: 40, minWidth: 48 }} />
            </View> : null}
          </Cartao>))}
    </Tela>
  );
}
