import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../supabase';
import { uuid } from '../uuid';
import { useSessao } from './sessao';

export type DadosPagamento = { id: string; apelido: string; beneficiario: string | null; doc: string | null; banco: string | null; codigo_banco: string | null; agencia: string | null; conta: string | null; tipo_conta: 'corrente' | 'poupanca' | 'pagamento' | null; pix_tipo: string | null; pix_chave: string | null; pix_qr: boolean; padrao: boolean; ativa: boolean };

export function useDadosPagamento() {
  const { empresa, pode } = useSessao();
  return useQuery({ queryKey: ['dados-pagamento', empresa?.id], enabled: !!empresa && (pode('config.editar') || pode('financeiro.ver')), queryFn: async () => {
    const { data, error } = await supabase.from('dados_pagamento').select('*').order('padrao', { ascending: false }).order('criado_em'); if (error) throw error; return (data ?? []) as DadosPagamento[]; } });
}
export function useUrlArquivo(path: string | null | undefined) {
  return useQuery({ queryKey: ['url-arquivo', path], enabled: !!path, staleTime: 30 * 60_000, queryFn: async () => { const { data } = await supabase.storage.from('midias').createSignedUrl(path!, 3600); return data?.signedUrl ?? null; } });
}
const MIME_OK: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/jpg': 'jpg' };
export function useNegocioMut() {
  const qc = useQueryClient(); const { empresa, recarregar } = useSessao();
  const inval = async () => { await recarregar(); for (const k of ['dados-pagamento', 'url-arquivo', 'equipe', 'meu-membro']) void qc.invalidateQueries({ queryKey: [k] }); };
  async function enviar(uri: string, mime: string | undefined, pasta: string) {
    const ext = MIME_OK[(mime ?? '').toLowerCase()]; if (!ext) throw new Error('Use uma imagem PNG ou JPG.');
    const buf = await (await fetch(uri)).arrayBuffer(); if (buf.byteLength > 5 * 1024 * 1024) throw new Error('A imagem passa de 5 MB. Escolha uma menor.');
    const path = `${empresa!.id}/${pasta}/${uuid()}.${ext}`; const up = await supabase.storage.from('midias').upload(path, buf, { contentType: mime ?? 'image/jpeg' });
    if (up.error) throw new Error('Falha ao enviar a imagem.'); return path;
  }
  return {
    salvarEmpresa: useMutation({ mutationFn: async (patch: Record<string, unknown>) => { const { error } = await supabase.from('empresas').update(patch).eq('id', empresa!.id); if (error) throw new Error('Não foi possível salvar. Verifique os dados e tente novamente.'); }, onSuccess: inval }),
    logo: useMutation({ mutationFn: async (v: { uri: string; mime?: string } | null) => {
      const path = v ? await enviar(v.uri, v.mime, 'logo') : null;
      const { error } = await supabase.from('empresas').update({ logo_path: path }).eq('id', empresa!.id); if (error) throw new Error('Não foi possível salvar o logotipo.'); }, onSuccess: inval }),
    foto: useMutation({ mutationFn: async (v: { uri: string; mime?: string } | null) => {
      const path = v ? await enviar(v.uri, v.mime, 'perfil') : null;
      const { error } = await supabase.rpc('meu_perfil_foto', { p_empresa: empresa!.id, p_path: path }); if (error) throw new Error('Não foi possível salvar a foto.'); }, onSuccess: inval }),
    salvarConta: useMutation({ mutationFn: async (c: Partial<DadosPagamento> & { apelido: string }) => {
      const dados = { ...c, empresa_id: empresa!.id }; const { error } = c.id ? await supabase.from('dados_pagamento').update(dados).eq('id', c.id) : await supabase.from('dados_pagamento').insert(dados);
      if (error) throw new Error('Não foi possível salvar a conta.'); }, onSuccess: inval }),
    removerConta: useMutation({ mutationFn: async (id: string) => { const { error } = await supabase.from('dados_pagamento').delete().eq('id', id); if (error) throw new Error('Não foi possível remover.'); }, onSuccess: inval }),
  };
}
