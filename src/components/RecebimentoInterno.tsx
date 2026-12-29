import { CampoFotos } from './AbaFotosOs';
import React, { useEffect, useState } from 'react';
import { Linking, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useTheme } from '../lib/useTheme';
import { useAssinaturaEntrada, useModelos, useRecebimento, useRecebimentoMut } from '../lib/queries/recebimento';
import { useCadastro, useSemearCadastros, useTiposAtivos, useVinculos } from '../lib/queries/cadastros';
import { textoAcessorios, type AcessorioRec } from '../lib/cadastros';
import { ESTADOS, itensDoModelo, mensagemRecebimento, resumoItens, validaRecebimento, type EstadoItem, type ItemChecklist } from '../lib/recebimento';
import { whatsappLink } from '../lib/schemas/cliente';
import { Botao, Campo, Cartao, Carregando, Chip, Erro, Sucesso, Texto, Titulo } from './ui';
import { Seletor } from './Seletor';
import { AssinaturaCanvas } from './AssinaturaCanvas';
import { EtiquetaAparelho } from './EtiquetaAparelho';
import { AcoesPdf } from './AcoesPdf';
import { EquipamentosAdicionais } from './EquipamentosAdicionais';
import { consumirPreRec } from '../lib/preRecebimento';

type OsRec = { id: string; status: string; clientes: { nome: string; whatsapp: string | null } };
// Recebimento do equipamento (assistência interna): protocolo, acessórios, checklist de entrada. Nunca guarda senha de aparelho.
export function RecebimentoInterno({ os, empresaNome, equipamento, editavel, midias }: { os: OsRec; empresaNome: string; equipamento: string; editavel: boolean; midias?: any[] }) {
  useSemearCadastros(); const [modalAc, setModalAc] = useState(false); const t = useTheme(); const rec = useRecebimento(os.id); const assinar = useAssinaturaEntrada(os.id); const modelos = useModelos(); const { tipos: tiposCad } = useTiposAtivos(); const acCad = useCadastro('acessorios'); const tiposTodos = useCadastro('tipos_equipamento'); const [acSel, setAcSel] = useState<AcessorioRec[]>([]); const vinc = useVinculos(); const [semAc, setSemAc] = useState(false); const catsQ = useCadastro('categorias_equipamento'); const marcasQ = useCadastro('marcas_equipamento'); const modelosQ = useCadastro('modelos_equipamento'); const [catSel, setCatSel] = useState<string | null>(null); const [marca, setMarca] = useState<string | null>(null); const [modelo, setModelo] = useState<string | null>(null); const { salvar } = useRecebimentoMut();
  const [conf, setConf] = useState<null | (() => void)>(null);
  const [tipo, setTipo] = useState<string | null>(null); const [acess, setAcess] = useState(''); const [bloq, setBloq] = useState(false); const [obsB, setObsB] = useState(''); const [geral, setGeral] = useState('');
  const [itens, setItens] = useState<ItemChecklist[]>([]); const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null); const [pronto, setPronto] = useState(false);
  useEffect(() => {
    if (rec.isLoading || pronto || modelos.isLoading) return;
    if (rec.data) { setTipo(rec.data.tipo_equipamento); setSemAc(rec.data.acessorios === 'Nenhum acessório recebido'); setAcess(rec.data.acessorios_itens?.length || rec.data.acessorios === 'Nenhum acessório recebido' ? '' : (rec.data.acessorios ?? '')); setAcSel((rec.data.acessorios_itens ?? []) as AcessorioRec[]); setMarca(rec.data.marca ?? null); setModelo(rec.data.modelo ?? null); setBloq(rec.data.bloqueio_tela); setObsB(rec.data.obs_bloqueio ?? ''); setGeral(rec.data.estado_geral ?? ''); setItens(rec.data.assinatura_path ? rec.data.itens : (rec.data.itens ?? []).filter((x: any) => x.item !== 'Registro fotográfico')); setPronto(true); }
    else {
      const pre = consumirPreRec(os.id);
      if (pre && modelos.data) { setCatSel(pre.cat); setTipo(pre.tipo); setItens(itensDoModelo(modelos.data.mapa[pre.tipo] ?? [])); setMarca(pre.marca); setModelo(pre.modelo); if (pre.acessorios.length) setAcSel(pre.acessorios as AcessorioRec[]); }
      setPronto(true);
    }
  }, [rec.isLoading, rec.data, pronto, modelos.data]);
  if (rec.isLoading || modelos.isLoading) return <Carregando />;
  if (rec.error) return <Erro mensagem="Não foi possível carregar o recebimento." onTentar={() => rec.refetch()} />;

  const preenchido = !rec.data && (acSel.length > 0 || itens.some((i) => i.estado !== 'nao_testado' || !!i.obs));
  const pedir = (fn: () => void) => { if (preenchido) setConf(() => fn); else fn(); };
  const escolherTipo = (v: string | null) => { if (!v || v === tipo) return; pedir(() => { setTipo(v); setAcSel([]); setSemAc(false); if (!rec.data) setItens(itensDoModelo(modelos.data?.mapa[v] ?? [])); }); };
  const mudaItem = (i: number, p: Partial<ItemChecklist>) => setItens((l) => l.map((x, k) => (k === i ? { ...x, ...p } : x)));
  const avarias = itens.filter((i) => i.estado === 'avaria').map((i) => `${i.item}${i.obs ? `: ${i.obs}` : ''}`);
  async function gravar() {
    setErro(null); setOk(null);
    const e = validaRecebimento({ tipo_equipamento: tipo ?? '', itens, bloqueio_tela: bloq }); if (e) return setErro(e);
    try { await salvar.mutateAsync({ os_id: os.id, existe: !!rec.data, tipo_equipamento: tipo!, acessorios: semAc ? 'Nenhum acessório recebido' : textoAcessorios(acSel, acess), acessorios_itens: semAc ? [] : acSel, marca, modelo, bloqueio_tela: bloq, obs_bloqueio: obsB.trim() || null, estado_geral: geral.trim() || null, itens }); setOk('Recebimento salvo.'); }
    catch (x: any) { setErro(x.message); }
  }
  const r = resumoItens(itens);
  return (
    <View style={{ gap: 10 }} testID="recebimento-interno">
      <Titulo>Recebimento do equipamento</Titulo>
      {rec.data ? <Cartao testID="protocolo"><Texto muted>Protocolo de recebimento</Texto><Text style={{ color: t.fg, fontSize: 22, fontWeight: '800' }}>{rec.data.protocolo}</Text><Texto muted>Recebido em {new Date(rec.data.recebido_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</Texto></Cartao> : <Texto muted>O protocolo é gerado quando você salvar o recebimento.</Texto>}
      {(() => {
        const tc = tiposTodos.data ?? []; const catDoTipo = tc.find((x) => x.nome === tipo)?.categoria_id ?? null; const catsComTipos = (catsQ.data ?? []).filter((c) => c.ativo && tiposCad.some((x) => x.categoria_id === c.id));
        const catUnica = catsComTipos.length === 1 ? catsComTipos[0].id : null; const cat = catUnica ?? catSel ?? catDoTipo;
        const tipoIdSel = tc.find((x) => x.nome === tipo)?.id ?? null;
        const marcasDaCat = (marcasQ.data ?? []).filter((x) => x.ativo && x.categoria_id === cat && (x.nome === marca || (!!tipoIdSel && ((x as any).tipos_ids ?? []).includes(tipoIdSel)))); const marcaId = marcasDaCat.find((x) => x.nome === marca)?.id ?? null;
        const modelosDaMarca = (modelosQ.data ?? []).filter((x) => x.ativo && x.marca_id === marcaId);
        return (<>
          {catsComTipos.length ? (catUnica ? <View testID="rec-categoria" style={{ gap: 2 }}><Texto muted>Categoria</Texto><Texto style={{ fontWeight: '800' }}>{catsComTipos[0].nome}</Texto></View> : <Seletor rotulo="Categoria" titulo="Categoria" opcoes={catsComTipos.map((c) => ({ id: c.id, rotulo: c.nome }))} valor={cat} onChange={(v) => { if (v === cat) return; pedir(() => { setCatSel(v); if (v !== catDoTipo && !rec.data) { setTipo(null); setItens([]); setAcSel([]); } setMarca(null); setModelo(null); }); }} testID="rec-categoria"/>) : null}
          {conf ? <Cartao testID="rec-confirma-troca"><Texto>Trocar a seleção vai substituir acessórios e checklist já preenchidos. Continuar?</Texto><View style={{ flexDirection: 'row', gap: 8 }}><Botao titulo="Cancelar" variante="secundario" onPress={() => setConf(null)} style={{ flex: 1 }} /><Botao titulo="Trocar" onPress={() => { conf(); setConf(null); }} testID="rec-confirma-ok" style={{ flex: 1 }} /></View></Cartao> : null}
          <Seletor rotulo="Tipo de equipamento *" titulo="Tipo de equipamento" opcoes={tiposCad.filter((x) => !catsComTipos.length || x.categoria_id === cat).map((x) => ({ id: x.nome, rotulo: x.nome }))} valor={tipo} onChange={escolherTipo} testID="rec-tipo" />
          {tipo && marcasDaCat.length ? <Seletor rotulo="Marca (opcional)" titulo="Marca" opcoes={marcasDaCat.map((x) => ({ id: x.nome, rotulo: x.nome }))} valor={marca} onChange={(v) => { setMarca(v); setModelo(null); }} placeholder="Não informar" testID="rec-marca" /> : null}
          {tipo && marca && modelosDaMarca.length ? <Seletor rotulo="Modelo (opcional)" titulo="Modelo" opcoes={modelosDaMarca.map((x) => ({ id: x.nome, rotulo: x.nome }))} valor={modelo} onChange={setModelo} placeholder="Não informar" testID="rec-modelo" /> : null}
        </>); })()}
      {tipo ? <>
        <Texto style={{ fontWeight: '800' }}>Acessórios recebidos</Texto>
        {(() => {
          const tid = tiposTodos.data?.find((x) => x.nome === tipo)?.id; const ids = (vinc.data ?? []).filter((v) => v.tipo_id === tid).sort((p, q) => p.ordem - q.ordem).map((v) => v.acessorio_id);
          const lista = ids.map((id) => (acCad.data ?? []).find((x) => x.id === id)).filter((x): x is NonNullable<typeof x> => !!x && x.ativo);
          if (!lista.length) return <Texto muted>Este equipamento não tem acessórios vinculados. Use o campo livre abaixo, se precisar.</Texto>;
          const alt = (a: { id: string; nome: string }) => setAcSel((l) => (l.some((x) => x.id === a.id) ? l.filter((x) => x.id !== a.id) : [...l, { id: a.id, nome: a.nome, qtd: 1 }]));
          const Bola = ({ on, tid, rotulo, onPress }: { on: boolean; tid: string; rotulo: string; onPress: () => void }) => (
            <Pressable testID={tid} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={rotulo} onPress={onPress}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1, borderColor: on ? '#16A34A' : t.border, backgroundColor: on ? '#16A34A14' : t.card }}>
              <View style={{ width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: on ? '#16A34A' : t.muted, backgroundColor: on ? '#16A34A' : '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
                {on ? <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 16 }}>✓</Text> : null}</View>
              <Text style={{ color: t.fg, fontSize: 16, flex: 1, fontWeight: on ? '700' : '500' }}>{rotulo}</Text>
              {on ? <Text style={{ color: '#16A34A', fontWeight: '800', fontSize: 13 }}>Ativado</Text> : null}
            </Pressable>);
          return (<>
            <Pressable testID="rec-acessorios-abrir" accessibilityRole="button" onPress={() => setModalAc(true)} style={{ minHeight: 56, borderRadius: 14, borderWidth: 1, borderColor: semAc || acSel.length ? '#16A34A' : t.border, backgroundColor: t.card, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1 }}><Text style={{ color: t.fg, fontWeight: '800', fontSize: 16 }}>Selecionar acessórios</Text>
                <Text style={{ color: t.muted, fontSize: 13 }}>{semAc ? 'Nenhum acessório recebido' : acSel.length ? acSel.map((x) => x.nome).join(', ') : 'Nada selecionado (nada vem marcado)'}</Text></View>
              {acSel.length ? <View style={{ minWidth: 28, height: 28, borderRadius: 14, backgroundColor: '#16A34A', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 }}><Text style={{ color: '#FFFFFF', fontWeight: '800' }}>{acSel.length}</Text></View> : null}
              <Text style={{ color: t.muted, fontSize: 22 }}>›</Text>
            </Pressable>
            <Modal visible={modalAc} transparent animationType="fade" onRequestClose={() => setModalAc(false)}>
              <View style={{ flex: 1, backgroundColor: '#000000AA', justifyContent: 'center', padding: 16 }}>
                <View style={{ maxHeight: '88%', borderRadius: 18, backgroundColor: t.card, padding: 16, gap: 10, borderWidth: 1, borderColor: t.border }}>
                  <Text style={{ color: t.fg, fontSize: 20, fontWeight: '800' }}>Acessórios recebidos</Text>
                  <Text style={{ color: t.muted }}>Toque no círculo para marcar o que veio junto. Toque de novo para desmarcar.</Text>
                  <ScrollView contentContainerStyle={{ gap: 8 }}>
                    <Bola on={semAc} tid="rec-sem-acessorios" rotulo="Nenhum acessório recebido" onPress={() => { setSemAc(!semAc); setAcSel([]); setAcess(''); }} />
                    {lista.map((a) => <Bola key={a.id} on={acSel.some((x) => x.id === a.id)} tid={`rec-ac-${a.nome}`} rotulo={a.nome} onPress={() => { setSemAc(false); alt(a); }} />)}
                  </ScrollView>
                  <Botao titulo={`Concluir${acSel.length ? ` (${acSel.length})` : ''}`} onPress={() => setModalAc(false)} testID="rec-ac-concluir" />
                </View>
              </View>
            </Modal></>); })()}
        {acSel.map((a) => (<Cartao key={a.id}><Texto style={{ fontWeight: '700' }}>{a.nome}</Texto>
          <View style={{ flexDirection: 'row', gap: 8 }}><View style={{ width: 90 }}><Campo rotulo="Qtd." value={String(a.qtd)} keyboardType="number-pad" onChangeText={(v) => setAcSel((l) => l.map((x) => (x.id === a.id ? { ...x, qtd: Math.max(1, Math.min(999, parseInt(v.replace(/\D/g, '') || '1', 10))) } : x)))} /></View>
            <View style={{ flex: 1 }}><Campo rotulo="Observação" value={a.obs ?? ''} onChangeText={(v) => setAcSel((l) => l.map((x) => (x.id === a.id ? { ...x, obs: v } : x)))} /></View></View></Cartao>))}
        <Campo rotulo="Outros acessórios (texto livre)" value={acess} onChangeText={setAcess} multiline testID="rec-acessorios" />
        <Chip rotulo={bloq ? '✔ Aparelho com bloqueio de tela/senha' : 'Aparelho sem bloqueio informado'} ativo={bloq} onPress={() => setBloq(!bloq)} />
        {bloq ? <><Texto muted>Por segurança, NÃO anote a senha ou o código de desbloqueio aqui. Combine com o cliente como será liberado para o teste.</Texto>
          <Campo rotulo="Como o bloqueio será liberado (sem escrever a senha)" value={obsB} onChangeText={setObsB} multiline /></> : null}
        <Texto style={{ fontWeight: '800' }}>Checklist de recebimento</Texto>
        <Texto muted>Boas: {r.boa} · Avarias: {r.avaria} · Não testado: {r.nao_testado} · N/A: {r.nao_se_aplica}</Texto>
        {itens.map((it, i) => (
          <Cartao key={it.item} testID={`rec-item-${i}`}>
            <Texto style={{ fontWeight: '700' }}>{it.item}</Texto>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{ESTADOS.map((s) => <Chip key={s.id} rotulo={s.rotulo} ativo={it.estado === s.id} onPress={() => mudaItem(i, { estado: s.id as EstadoItem })} />)}</View>
            {it.estado === 'avaria' ? <Campo rotulo="Descreva a avaria *" value={it.obs ?? ''} onChangeText={(v) => mudaItem(i, { obs: v })} testID={`rec-avaria-${i}`} /> : null}
          </Cartao>))}
        <Campo rotulo="Estado geral / observações do recebimento" value={geral} onChangeText={setGeral} multiline />
        <CampoFotos osId={os.id} midias={midias ?? []} editavel={editavel} momento="antes" titulo="Fotos de antes" />
        {erro ? <Erro mensagem={erro} /> : null}{ok ? <Sucesso mensagem={ok} /> : null}
        {editavel ? <Botao titulo={rec.data ? 'Atualizar recebimento' : 'Salvar recebimento e gerar protocolo'} onPress={gravar} carregando={salvar.isPending} testID="rec-salvar" /> : null}
        {rec.data ? <Botao titulo="Enviar comprovante por WhatsApp" variante="secundario" testID="rec-whats" onPress={() => Linking.openURL(whatsappLink(os.clientes.whatsapp ?? '', mensagemRecebimento({ cliente: os.clientes.nome, empresa: empresaNome, protocolo: rec.data!.protocolo, equipamento, avarias, acessorios: acess })))} /> : null}
        {rec.data ? <EquipamentosAdicionais osId={os.id} editavel={editavel} /> : null}
        {rec.data ? <Cartao testID="recibo-entrada">
          <Texto style={{ fontWeight: '800' }}>Recibo de entrada</Texto>
          {rec.data.assinatura_em ? <Texto testID="entrada-assinada" style={{ fontWeight: '700' }}>✔ Cliente assinou em {new Date(rec.data.assinatura_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</Texto> : <Texto muted>Assinatura do cliente na entrada é opcional.</Texto>}
          {editavel ? <AssinaturaCanvas titulo="Assinatura do cliente na entrada (opcional)" assinada={!!rec.data.assinatura_path} carregando={assinar.isPending} onSalvar={(svg) => { setErro(null); assinar.mutate(svg, { onSuccess: () => setOk('Assinatura da entrada salva.'), onError: (x: any) => setErro(x.message) }); }} /> : null}
          <AcoesPdf tipo="entrada" id={os.id} rotulo={`Recibo de entrada - ${rec.data.protocolo}`} whatsapp={os.clientes.whatsapp} cliente={os.clientes.nome} numero={rec.data.protocolo} empresa={empresaNome} />
        </Cartao> : null}
        {rec.data ? <EtiquetaAparelho osId={os.id} /> : null}
      </> : null}
    </View>
  );
}
