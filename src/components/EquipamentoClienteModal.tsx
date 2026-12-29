import React, { useState } from 'react';
import { Modal, ScrollView, Text, View } from 'react-native';
import { useTheme } from '../lib/useTheme';
import { uuid } from '../lib/uuid';
import { useSalvarEquipamento } from '../lib/queries/clientes';
import { useCadastro, useSemearCadastros, useTiposAtivos } from '../lib/queries/cadastros';
import { Seletor } from './Seletor';
import { Botao, Campo, Erro } from './ui';

// Cadastro de equipamento do cliente em janela sobreposta (sem sair da tela de origem). Categoria, tipo, marca e modelo vêm dos cadastros da empresa.
export function EquipamentoClienteModal({ clienteId, aberto, onFechar, onSalvo, categoriaInicial }: { categoriaInicial?: string | null; clienteId: string; aberto: boolean; onFechar: () => void; onSalvo: (id: string) => void }) {
  useSemearCadastros(); const t = useTheme(); const salvarEq = useSalvarEquipamento(clienteId);
  const { tipos } = useTiposAtivos(); const tiposTodos = useCadastro('tipos_equipamento'); const catsQ = useCadastro('categorias_equipamento'); const marcasQ = useCadastro('marcas_equipamento'); const modelosQ = useCadastro('modelos_equipamento');
  const [cat, setCat] = useState<string | null>(null); const [tipo, setTipo] = useState<string | null>(null); const [marca, setMarca] = useState<string | null>(null); const [modelo, setModelo] = useState<string | null>(null);
  const [serie, setSerie] = useState(''); const [ident, setIdent] = useState(''); const [ano, setAno] = useState(''); const [local, setLocal] = useState(''); const [erro, setErro] = useState<string | null>(null);
  const catsOk = (catsQ.data ?? []).filter((c) => c.ativo && tipos.some((x) => x.categoria_id === c.id));
  const marcasDaCat = (marcasQ.data ?? []).filter((x) => x.ativo && x.categoria_id === cat && !!tipo && ((x as any).tipos_ids ?? []).includes(tipo)); const marcaId = marcasDaCat.find((x) => x.nome === marca)?.id ?? null;
  const modelosDaMarca = (modelosQ.data ?? []).filter((x) => x.ativo && x.marca_id === marcaId);
  React.useEffect(() => { if (!cat && categoriaInicial && catsOk.some((c) => c.id === categoriaInicial)) setCat(categoriaInicial); else if (catsOk.length === 1 && !cat) setCat(catsOk[0].id); }, [categoriaInicial, aberto]);
  React.useEffect(() => { if (false) setCat(null); }, [catsOk.map((c) => c.id).join(',')]);
  const tiposDaCat = tipos.filter((x) => !catsOk.length || x.categoria_id === cat);
  function limpar() { setCat(null); setTipo(null); setMarca(null); setModelo(null); setSerie(''); setIdent(''); setAno(''); setLocal(''); setErro(null); }
  async function salvar() {
    setErro(null);
    const tp = (tiposTodos.data ?? []).find((x) => x.id === tipo); if (!tp) return setErro('Escolha o tipo de equipamento.');
    const anoN = ano.trim() ? Number(ano) : null; if (anoN !== null && (!Number.isInteger(anoN) || anoN < 1950 || anoN > new Date().getFullYear() + 1)) return setErro('Ano de fabricação inválido.');
    const id = uuid();
    try {
      await salvarEq.mutateAsync({ id, nome: ident.trim() || tp.nome, categoria: catsQ.data?.find((c) => c.id === (cat ?? tp.categoria_id))?.nome ?? null, tipo_equipamento_id: tp.id, categoria_equipamento_id: cat ?? tp.categoria_id ?? null, marca, modelo, serie: serie.trim() || null, ano_fabricacao: anoN, local_instalacao: local.trim() || null });
      limpar(); onSalvo(id);
    } catch { setErro('Não foi possível salvar o equipamento.'); }
  }
  return (
    <Modal visible={aberto} transparent animationType="fade" onRequestClose={() => { limpar(); onFechar(); }}>
      <View style={{ flex: 1, backgroundColor: '#000000AA', justifyContent: 'center', padding: 16 }}>
        <View style={{ maxHeight: '92%', borderRadius: 18, backgroundColor: t.card, padding: 16, gap: 10, borderWidth: 1, borderColor: t.border }} testID="modal-equipamento">
          <Text style={{ color: t.fg, fontSize: 20, fontWeight: '800' }}>Novo equipamento do cliente</Text>
          <ScrollView contentContainerStyle={{ gap: 10 }} keyboardShouldPersistTaps="handled">
            {catsOk.length ? <Seletor rotulo="Categoria" titulo="Categoria" opcoes={catsOk.map((c) => ({ id: c.id, rotulo: c.nome }))} valor={cat} onChange={(v) => { setCat(v); setTipo(null); setMarca(null); setModelo(null); }} placeholder="Selecionar categoria" testID="neq-categoria" /> : null}
            <Seletor rotulo="Tipo de equipamento *" titulo="Tipo de equipamento" opcoes={tiposDaCat.map((x) => ({ id: x.id, rotulo: x.nome }))} valor={tipo} onChange={(v) => { setTipo(v); setMarca(null); setModelo(null); }} placeholder={catsOk.length && !cat ? 'Escolha a categoria primeiro' : 'Selecionar equipamento'} testID="neq-tipo" />
            {tipo && marcasDaCat.length ? <Seletor rotulo="Marca (opcional)" titulo="Marca" opcoes={marcasDaCat.map((x) => ({ id: x.nome, rotulo: x.nome }))} valor={marca} onChange={(v) => { setMarca(v); setModelo(null); }} placeholder="Não informar" testID="neq-marca" /> : null}
            {tipo && marca && modelosDaMarca.length ? <Seletor rotulo="Modelo (opcional)" titulo="Modelo" opcoes={modelosDaMarca.map((x) => ({ id: x.nome, rotulo: x.nome }))} valor={modelo} onChange={setModelo} placeholder="Não informar" testID="neq-modelo" /> : null}
            <Campo rotulo="Número de série / chassi / IMEI" value={serie} onChangeText={setSerie} testID="neq-serie" />
            <Campo rotulo="Identificação personalizada (opcional)" value={ident} onChangeText={setIdent} testID="neq-ident" />
            <Campo rotulo="Ano de fabricação (opcional)" value={ano} onChangeText={setAno} keyboardType="number-pad" />
            <Campo rotulo="Local de instalação (opcional)" value={local} onChangeText={setLocal} />
            {erro ? <Erro mensagem={erro} /> : null}
          </ScrollView>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Botao titulo="Cancelar" variante="secundario" onPress={() => { limpar(); onFechar(); }} style={{ flex: 1 }} />
            <Botao titulo="Salvar equipamento" onPress={salvar} carregando={salvarEq.isPending} testID="neq-salvar" style={{ flex: 1 }} />
          </View>
        </View>
      </View>
    </Modal>
  );
}
