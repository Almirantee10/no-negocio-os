import { createClient } from 'jsr:@supabase/supabase-js@2';
import { Doc, brl, dh, data, hm, mostra, pad, slugNome, VERDE, VERMELHO, AMARELO, CINZA, type Celula } from './layout.ts';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type, authorization, apikey, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const TIPOS: Record<string, string> = { servico: 'Serviço', peca: 'Peça', material: 'Material', deslocamento: 'Deslocamento', despesa: 'Despesa' };
const r2 = (n: number) => Math.round(n * 100) / 100;
// Fotos do odômetro (aba KM) têm seção própria no PDF e não se misturam com as fotos do atendimento.
const MOMENTO: Record<string, string> = { antes: 'Antes', outro: 'Durante', depois: 'Depois' };
const kmTxt = (n: any) => (n == null ? '-' : `${Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} km`);
const qtdF = (q: number) => Number(q).toLocaleString('pt-BR', { maximumFractionDigits: 4 });
function totais(itens: any[], desc: number, acr = 0) { const sub = itens.reduce((a, i) => a + r2(Number(i.qtd) * Number(i.valor_unit)), 0); return { sub, total: Math.max(sub - Number(desc || 0) + Number(acr || 0), 0) }; }
const linhasItens = (itens: any[]): Celula[][] => itens.map((i, k) => [String(k + 1), `${TIPOS[i.tipo] ?? i.tipo}: ${i.descricao}`, qtdF(i.qtd), brl(i.valor_unit), brl(r2(i.qtd * i.valor_unit))]);
const COLS_ITENS = [{ t: 'Item', w: 5, a: 'c' as const }, { t: 'Descrição', w: 50 }, { t: 'Qtd', w: 8, a: 'r' as const }, { t: 'Valor unit.', w: 15, a: 'r' as const }, { t: 'Total', w: 15, a: 'r' as const }];
const COR_RECEB: Record<string, [string, any]> = { boa: ['Conforme', VERDE], avaria: ['Não conforme', VERMELHO], nao_testado: ['Não testado', AMARELO], nao_se_aplica: ['Não se aplica', CINZA] };
const COR_QUAL: Record<string, [string, any]> = { ok: ['Aprovado', VERDE], falha: ['Reprovado', VERMELHO], pendente: ['Não testado', AMARELO], nao_se_aplica: ['Não se aplica', CINZA] };
const STATUS_OS: Record<string, string> = { aberta: 'Aberta', agendada: 'Agendada', em_andamento: 'Em andamento', pausada: 'Pausada', concluida: 'Concluída', finalizada: 'Concluída', cancelada: 'Cancelada' };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return json({ erro: 'método não permitido' }, 405);
  const auth = req.headers.get('Authorization'); if (!auth) return json({ erro: 'não autenticado' }, 401);
  let b: { tipo?: string; id?: string; modo?: string }; try { b = await req.json(); } catch { return json({ erro: 'requisição inválida' }, 400); }
  if (!['os', 'orcamento', 'recibo', 'retirada', 'entrada'].includes(b.tipo ?? '') || !/^[0-9a-f-]{36}$/i.test(b.id ?? '')) return json({ erro: 'requisição inválida' }, 400);

  const url = Deno.env.get('SUPABASE_URL')!;
  // Chamada interna da página pública do orçamento (função "portal"): só com a chave de serviço e só para orçamento, depois de o portal validar o link.
  const servico = auth.replace(/^Bearer\s+/i, '') === Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') && b.tipo === 'orcamento';
  const user = servico ? createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } }) : createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  if (!servico) { const { data: u } = await user.auth.getUser(auth.replace(/^Bearer\s+/i, '')); if (!u?.user) return json({ erro: 'não autenticado' }, 401); }

  // Toda leitura passa pela RLS do usuário: outra empresa / sem permissão => não encontrado (403)
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const baixarDe = async (empId: string, path?: string | null) => {
    if (!path || !String(path).startsWith(`${empId}/`)) return null;
    const { data: f } = await admin.storage.from('midias').download(path); return f ? new Uint8Array(await f.arrayBuffer()) : null;
  };
  const contaPara = async (empId: string, escolhida?: string | null) => {
    const q = admin.from('dados_pagamento').select('*').eq('empresa_id', empId).eq('ativa', true);
    const { data: d } = escolhida ? await q.eq('id', escolhida).maybeSingle() : await q.eq('padrao', true).maybeSingle(); return d;
  };
  const svgTxt = async (empId: string, path?: string | null) => { const by = await baixarDe(empId, path); return by ? new TextDecoder().decode(by) : null; };
  const novoDoc = async (emp: any, meta: any) => Doc.novo(emp, meta, await baixarDe(emp.id, emp.logo_path), emp.logo_path);
  const fotosDe = async (doc: Doc, empId: string, ms: any[], rotulo: string) => {
    const out: { img: any; legenda: string }[] = [];
    for (const m of ms.slice(0, 20)) { const by = await baixarDe(empId, m.path); const img = by ? await doc.embutir(by, m.path) : null; out.push({ img, legenda: `${rotulo} · ${dh(m.criado_em)}${m.legenda ? ' · ' + m.legenda : ''}` }); }
    return out;
  };

  let empresaId = '', nome = '', doc!: Doc, rod: any = null; let previa = false; let previaId = '';
  const cliente = (cl: any): [string, any][] => [['Cliente', cl?.nome], ['CPF/CNPJ', cl?.doc], ['Telefone', cl?.whatsapp || cl?.telefone], ['E-mail', cl?.email], ['Endereço', cl?.localizacao && typeof cl.localizacao === 'string' ? cl.localizacao : null]];

  if (b.tipo === 'os') {
    const { data: o } = await user.from('ordens_servico').select('*, clientes(nome,whatsapp,telefone,doc,email), equipamentos(nome,marca,modelo,serie,categoria,campos)').eq('id', b.id).maybeSingle();
    if (!o) return json({ erro: 'sem acesso' }, 403);
    const { data: emp0 } = await user.from('empresas').select('*').eq('id', o.empresa_id).single();
    const snap = o.documento_empresa; const emp = snap?.empresa ?? emp0; const pag = snap ? snap.pagamento : await contaPara(o.empresa_id, o.dados_pagamento_id);
    const { data: tm } = await admin.from('membros').select('nome').eq('empresa_id', o.empresa_id).eq('user_id', o.tecnico_id ?? '00000000-0000-0000-0000-000000000000').maybeSingle(); const tecnicoNome = tm?.nome ?? emp.responsavel ?? null;
    const { data: ta } = o.tipo_id ? await user.from('tipos_atendimento').select('nome').eq('id', o.tipo_id).maybeSingle() : { data: null };
    const { data: itens } = await user.from('os_itens').select('tipo,descricao,qtd,valor_unit').eq('os_id', o.id).order('criado_em');
    const { data: desl } = await user.from('os_deslocamentos').select('veiculo,km_ini,km_fim,km_total,criado_em,foto_ini_path,foto_ini_em,foto_fim_path,foto_fim_em').eq('os_id', o.id).order('criado_em');
    const { data: midiasOs } = await user.from('os_midias').select('path,fase,tipo,legenda,criado_em').eq('os_id', o.id).eq('tipo', 'foto').order('criado_em');
    const midias = midiasOs ?? [];
    empresaId = o.empresa_id; nome = `OS-${pad(o.numero, 5)}-${slugNome(o.clientes?.nome)}`;
    doc = await novoDoc(emp, { titulo: 'ORDEM DE SERVIÇO', numero: pad(o.numero, 5) + (o.versao > 1 ? ` (v${o.versao})` : ''), status: ['concluida', 'cancelada'].includes(o.status) ? (STATUS_OS[o.status] ?? o.status) : 'PRÉVIA - ainda não finalizada nem assinada', idDoc: `O.S. ${pad(o.numero, 5)}` });
    previa = !['concluida', 'cancelada'].includes(o.status);
    const eq: any = o.equipamentos; const itensL = itens ?? [];
    doc.secao('Identificação do cliente'); doc.campos(cliente(o.clientes), 2);
    if (eq) { doc.secao('Identificação do equipamento'); doc.campos([['Categoria', eq.categoria], ['Equipamento', eq.nome], ['Marca', eq.marca], ['Modelo', eq.modelo], ['Nº de série', eq.serie], ...Object.entries(eq.campos ?? {}).filter(([, v]) => typeof v === 'string' || typeof v === 'number').slice(0, 6).map(([k, v]) => [k.replace(/_/g, ' '), v] as [string, any])], 3); }
    doc.secao('Informações do atendimento');
    doc.campos([['Técnico responsável', tecnicoNome], ['Tipo de atendimento', ta?.nome], ['Abertura', data(o.criado_em)], ['Início', dh(o.iniciado_em)], ['Conclusão', dh(o.encerrado_em ?? o.finalizado_em)]], 3);
    doc.secao('Relatório técnico', 90);
    doc.bloco('Defeito relatado', o.defeito || o.descricao); doc.bloco('Observações iniciais', o.obs_iniciais); doc.bloco('Diagnóstico', o.diagnostico); doc.bloco('Serviços realizados', o.servico);
    doc.bloco('Peças substituídas', o.pecas_trocadas); doc.bloco('Materiais utilizados', o.materiais_usados); doc.bloco('Serviços adicionais identificados', o.servicos_adicionais);
    doc.bloco('Relatório', o.relatorio); doc.bloco('Observações técnicas', o.obs_tecnicas); doc.bloco('Recomendações', o.recomendacoes);
    // Mão de obra e deslocamento (somente o que se aplica à modalidade)
    const mh = o.modo_horas ?? 'automatico'; const fim = o.encerrado_em ? new Date(o.encerrado_em).getTime() : null;
    const decorrido = o.iniciado_em && fim ? (fim - new Date(o.iniciado_em).getTime()) / 1000 : null; const ant = o.horas_anteriores_seg ?? 0;
    const efetivas = mh === 'manual_total' ? o.horas_manual_seg : mh === 'sem' ? null : decorrido === null ? (ant > 0 ? ant : null) : Math.max(0, decorrido - (o.pausa_total_seg ?? 0)) + ant;
    const mos = itensL.filter((i: any) => String(i.descricao).startsWith('Mão de obra (horas trabalhadas)'));
    const dls = itensL.filter((i: any) => String(i.descricao).startsWith('Deslocamento (km percorridos)'));
    const mostraH = o.usa_fluxo && emp.pdf_mostrar_horas !== false && mh !== 'sem' && efetivas; const dlsOk = o.modo_km !== 'sem' && emp.pdf_mostrar_km !== false && (desl ?? []).length;
    if (mostraH || dlsOk) {
      doc.secao('Mão de obra e deslocamento', 80);
      if (mostraH) doc.campos([['Horas trabalhadas', hm(efetivas) + (mh === 'manual_total' ? ' (manual)' : '')], ['Pausas', o.pausa_total_seg ? hm(o.pausa_total_seg) : null], ['Valor por hora', mos.length === 1 ? brl(mos[0].valor_unit) : mos.length ? 'conforme apontamento' : null], ['Mão de obra', mos.length ? brl(mos.reduce((a: number, i: any) => a + r2(i.qtd * i.valor_unit), 0)) : null]], 4);
      // Equipe técnica: quem realmente apontou horas (responsável + técnicos adicionais), sem expor valores internos.
      const { data: tmp } = await user.from('os_tempos_tecnico').select('tecnico_id,trabalhado_seg').eq('os_id', o.id).not('encerrado_em', 'is', null);
      if (mostraH && (tmp ?? []).length) {
        const por = new Map<string, number>(); for (const x of tmp!) por.set(x.tecnico_id, (por.get(x.tecnico_id) ?? 0) + Number(x.trabalhado_seg ?? 0));
        const { data: nms } = await admin.from('membros').select('user_id,nome').eq('empresa_id', o.empresa_id).in('user_id', [...por.keys()]);
        const nomeDe = (id: string) => (nms ?? []).find((m: any) => m.user_id === id)?.nome ?? 'Técnico';
        const linhas: [string, number][] = [[tecnicoNome ?? 'Técnico responsável', Number(efetivas)], ...[...por.entries()].filter(([id]) => id !== o.tecnico_id).map(([id, seg]) => [nomeDe(id), seg] as [string, number])];
        const totalEq = linhas.reduce((a, [, sg]) => a + sg, 0);
        doc.tabela([{ t: 'Equipe técnica que realizou o atendimento', w: 60 }, { t: 'Horas trabalhadas', w: 40, a: 'r' }], [...linhas.map(([n, sg]) => [n, hm(sg)]), ['Total da equipe', hm(totalEq)]]);
      }
      if (dlsOk) {
        const tk = desl!.reduce((a: number, d: any) => a + Number(d.km_total), 0);
        doc.tabela([{ t: 'Veículo', w: 30 }, { t: 'KM inicial', w: 18, a: 'r' }, { t: 'KM final', w: 18, a: 'r' }, { t: 'Percorrido', w: 18, a: 'r' }],
          desl!.filter((x: any) => !(x.km_ini != null && x.km_fim == null)).map((d: any) => [d.veiculo || '-', d.km_ini != null ? Number(d.km_ini).toLocaleString('pt-BR') : '-', d.km_fim != null ? Number(d.km_fim).toLocaleString('pt-BR') : '-', `${Number(d.km_total).toLocaleString('pt-BR')} km`]));
        doc.campos([['Total percorrido', `${tk.toLocaleString('pt-BR')} km`], ['Valor por km', dls.length === 1 ? brl(dls[0].valor_unit) : dls.length ? 'conforme deslocamento' : null], ['Deslocamento', dls.length ? brl(dls.reduce((a: number, i: any) => a + r2(i.qtd * i.valor_unit), 0)) : null]], 3);
      }
    }
    if (itensL.length) { doc.secao('Peças e serviços', 80); doc.tabela(COLS_ITENS, linhasItens(itensL)); }
    // Resumo financeiro: só o que foi usado
    const soma = (f: (i: any) => boolean) => itensL.filter(f).reduce((a: number, i: any) => a + r2(i.qtd * i.valor_unit), 0);
    const t = totais(itensL, o.desconto, o.acrescimo); const linhasR: [string, number, boolean?][] = [];
    const vMo = soma((i) => String(i.descricao).startsWith('Mão de obra (horas trabalhadas)')); const vDl = soma((i) => String(i.descricao).startsWith('Deslocamento (km percorridos)'));
    const vServ = soma((i) => i.tipo === 'servico') - vMo; const vPec = soma((i) => i.tipo === 'peca' || i.tipo === 'material'); const vDes = soma((i) => i.tipo === 'despesa'); const vDlT = soma((i) => i.tipo === 'deslocamento') - vDl + vDl;
    for (const [r, v] of [['Mão de obra', vMo], ['Serviços', vServ], ['Peças e materiais', vPec], ['Deslocamento', vDlT], ['Despesas adicionais', vDes]] as [string, number][]) if (v > 0) linhasR.push([r, v]);
    if (Number(o.desconto) > 0) linhasR.push(['Descontos', Number(o.desconto), true]); if (Number(o.acrescimo) > 0) linhasR.push(['Acréscimos', Number(o.acrescimo)]);
    if (itensL.length) { doc.secao('Resumo financeiro', 120); doc.resumo(linhasR, ['VALOR TOTAL', t.total]); }
    {
      const FORMA_P: Record<string, string> = { pix: 'PIX', dinheiro: 'Dinheiro', credito: 'Cartão de crédito', debito: 'Cartão de débito', boleto: 'Boleto', transferencia: 'Transferência bancária', outros: 'Outros', a_definir: 'A definir' };
      const COND_P: Record<string, string> = { a_vista: 'À vista', a_prazo: 'A prazo', parcelado: 'Parcelado', a_definir: 'A definir' };
      if (o.condicao_pagamento || o.forma_pagamento) {
        const np = o.condicao_pagamento === 'parcelado' ? Number(o.parcelas_pagamento ?? 1) : 1; const vp = np > 0 ? Math.round((t.total / np) * 100) / 100 : t.total;
        doc.secao('Pagamento da O.S.', 80);
        doc.campos([['Forma de pagamento', FORMA_P[o.forma_pagamento] ?? o.forma_pagamento], ['Condição', COND_P[o.condicao_pagamento] ?? null], ['Vencimento', o.venc_pagamento ? data(o.venc_pagamento + 'T12:00:00Z') : null], ['Parcelas', np > 1 ? `${np}x de ${brl(vp)}` : null], ['Valor total', brl(t.total)]], 3);
        doc.bloco('Observações sobre o pagamento', o.obs_pagamento);
      }
      if (o.status === 'concluida') {
        const { data: hp } = await user.from('os_pagamento_hist').select('em,anterior,novo').eq('os_id', o.id).order('em');
        const rs = (j: any) => `${FORMA_P[j?.forma] ?? j?.forma ?? '-'}, ${COND_P[j?.condicao] ?? '-'}${j?.vencimento ? `, venc. ${data(j.vencimento + 'T12:00:00Z')}` : ''}${j?.condicao === 'parcelado' ? `, ${j?.parcelas}x` : ''}`;
        if (hp?.length) { doc.secao('Condições de pagamento renegociadas após a finalização', 80); doc.tabela([{ t: 'Data', w: 22 }, { t: 'Condição anterior', w: 39 }, { t: 'Nova condição', w: 39 }], hp.map((h: any) => [dh(h.em), rs(h.anterior), rs(h.novo)])); }
      }
    }
    if (o.garantia_dias) doc.bloco('Garantia', `${o.garantia_dias} dias. ${emp.garantia_padrao ?? ''}`);
    {
      // REGISTRO FOTOGRÁFICO DO DESLOCAMENTO: KM inicial e final lado a lado, sempre por deslocamento; total de km logo abaixo.
      const comFoto = (desl ?? []).filter((d: any) => d.foto_ini_path || d.foto_fim_path);
      if (comFoto.length) {
        const itensKm: { img: any | null; legenda: string; vazio?: string }[] = []; let totalKm = 0;
        for (const [k, d] of comFoto.entries()) {
          const pref = comFoto.length > 1 ? `Deslocamento ${k + 1} · ` : ''; totalKm += Number(d.km_total) || 0;
          for (const [rot, caminho, km, em] of [['KM inicial', d.foto_ini_path, d.km_ini, d.foto_ini_em], ['KM final', d.foto_fim_path, d.km_fim, d.foto_fim_em]] as const) {
            if (!caminho) { itensKm.push({ img: null, legenda: `${pref}${rot} · ${kmTxt(km)}`, vazio: 'Sem foto do odômetro' }); continue; }
            const by = await baixarDe(empresaId, caminho); const img = by ? await doc.embutir(by, caminho) : null;
            itensKm.push({ img, legenda: `${pref}${rot} · ${kmTxt(km)} · ${dh(em ?? d.criado_em)}` });
          }
        }
        await doc.fotos('Registro fotográfico do deslocamento', itensKm);
        doc.bloco('Deslocamento total', kmTxt(Math.round(totalKm * 10) / 10));
      }
      // REGISTRO FOTOGRÁFICO DO SERVIÇO: três grupos independentes (antes, durante, depois); grupo sem fotos não aparece. O limite de 20 fotos vale para o conjunto.
      const GRUPOS: [string, string][] = [['antes', 'Fotos de antes do serviço'], ['outro', 'Fotos durante o serviço'], ['depois', 'Fotos de depois do serviço']];
      let restam = 20;
      for (const [fase, titulo] of GRUPOS) {
        const fs = midias.filter((m: any) => (fase === 'antes' ? !['outro', 'depois'].includes(m.fase) : m.fase === fase)).sort((a: any, b: any) => new Date(a.criado_em).getTime() - new Date(b.criado_em).getTime()).slice(0, restam);
        if (!fs.length) continue; restam -= fs.length;
        const itens: { img: any | null; legenda: string }[] = [];
        for (const m of fs) { const by = await baixarDe(empresaId, m.path); const img = by ? await doc.embutir(by, m.path) : null; itens.push({ img, legenda: `${dh(m.criado_em)}${m.legenda ? ' · ' + m.legenda : ''}` }); }
        await doc.fotos(titulo, itens);
      }
    }
    const assin: any[] = []; const sc = await svgTxt(empresaId, o.assinatura_cliente_path); const st = await svgTxt(empresaId, o.assinatura_tecnico_path);
    if (o.tipo_negocio === 'interna') {
      // Assistencia interna: somente dois blocos (responsavel pela retirada e tecnico). Na previa os blocos aparecem em branco ate serem coletados.
      const cpfF = (d?: string | null) => { const n = String(d ?? '').replace(/\D/g, ''); return n.length === 11 ? n.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4') : null; };
      const nomeResp = (o.assinatura_cliente_nome ?? '').trim(); const cpfResp = cpfF(o.assinatura_cliente_doc);
      let nomeTec = tecnicoNome; if (o.assinatura_tecnico_por) { const { data: tp } = await admin.from('membros').select('nome').eq('empresa_id', o.empresa_id).eq('user_id', o.assinatura_tecnico_por).maybeSingle(); if (tp?.nome) nomeTec = tp.nome; }
      assin.push({ svg: sc, titulo: `Respons\u00e1vel pela retirada${nomeResp ? `: ${nomeResp}` : ''}`, sub: cpfResp ? `CPF: ${cpfResp}` : null, quando: sc ? dh(o.assinatura_cliente_em) : null });
      assin.push({ svg: st, titulo: `T\u00e9cnico respons\u00e1vel${nomeTec ? `: ${nomeTec}` : ''}`, quando: st ? dh(o.assinatura_tecnico_em) : null });
    } else {
      if (sc) assin.push({ svg: sc, titulo: `Cliente: ${o.clientes?.nome ?? ''}`, quando: dh(o.assinatura_cliente_em) });
      if (st) assin.push({ svg: st, titulo: `T\u00e9cnico: ${tecnicoNome ?? ''}`, quando: dh(o.assinatura_tecnico_em) });
    }
    if (assin.length) doc.assinaturas(assin);
    previaId = o.id;
    rod = { emp, pag, total: t.total, cond: o.condicoes_pagamento, txid: `OS${o.numero}` };
  } else if (b.tipo === 'orcamento') {
    const { data: o } = await user.from('orcamentos').select('*, clientes(nome,doc,whatsapp,telefone,email)').eq('id', b.id).maybeSingle();
    if (!o) return json({ erro: 'sem acesso' }, 403);
    const { data: emp0 } = await user.from('empresas').select('*').eq('id', o.empresa_id).single();
    const snap = o.documento_empresa; const emp = snap?.empresa ?? emp0; const pag = snap ? snap.pagamento : await contaPara(o.empresa_id, o.dados_pagamento_id);
    const { data: itens } = await user.from('orcamento_itens').select('tipo,descricao,qtd,valor_unit').eq('orcamento_id', o.id).order('id'); const itensL = itens ?? [];
    const { data: eq } = o.equipamento_id ? await user.from('equipamentos').select('nome,marca,modelo,serie,categoria').eq('id', o.equipamento_id).maybeSingle() : { data: null };
    const { data: os } = o.os_id ? await user.from('ordens_servico').select('numero').eq('id', o.os_id).maybeSingle() : { data: null };
    empresaId = o.empresa_id; nome = `Orcamento-${pad(o.numero, 4)}-${slugNome(o.clientes?.nome)}`;
    doc = await novoDoc(emp, { titulo: 'ORÇAMENTO DE SERVIÇO', numero: pad(o.numero, 4) + (o.versao > 1 ? ` (v${o.versao})` : ''), vinculo: os ? `O.S. ${pad(os.numero, 5)}` : null, idDoc: `Orçamento ${pad(o.numero, 4)}` });
    doc.secao('Cliente'); doc.campos(cliente(o.clientes), 2);
    if (eq) { doc.secao('Equipamento'); doc.campos([['Categoria', eq.categoria], ['Equipamento', eq.nome], ['Marca', eq.marca], ['Modelo', eq.modelo], ['Nº de série', eq.serie]], 3); }
    doc.campos([['Validade', o.validade ? data(o.validade + 'T12:00:00Z') : null], ['Prazo estimado', o.prazo_execucao]], 2);
    if (o.descricao) { doc.secao('Descrição'); doc.bloco('', String(o.descricao)); }
    const serv = itensL.filter((i: any) => i.tipo === 'servico' || i.tipo === 'deslocamento' || i.tipo === 'despesa'); const pec = itensL.filter((i: any) => i.tipo === 'peca' || i.tipo === 'material');
    if (serv.length) { doc.secao('Serviços', 80); doc.tabela(COLS_ITENS, linhasItens(serv)); }
    if (pec.length) { doc.secao('Peças e materiais', 80); doc.tabela(COLS_ITENS, linhasItens(pec)); }
    const t = totais(itensL, o.desconto, o.acrescimo); const lin: [string, number, boolean?][] = [['Subtotal', t.sub]]; if (Number(o.desconto) > 0) lin.push(['Descontos', Number(o.desconto), true]); if (Number(o.acrescimo) > 0) lin.push(['Acréscimos', Number(o.acrescimo)]);
    doc.resumo(lin.length > 1 ? lin : [], ['TOTAL DO ORÇAMENTO', t.total]);
    doc.bloco('Garantia', o.garantia); doc.bloco('Observações', o.obs);
    if (o.aprovado_em && o.status !== 'recusado' && !(b.modo === 'manual' && !o.assinatura_forma)) {
      const FORMA: Record<string, string> = { presencial: 'presencial, com assinatura', whatsapp: 'por WhatsApp', telefone: 'por telefone', portal: 'pelo link enviado ao cliente' };
      const CANAL: Record<string, string> = { presencial: 'Presencial', whatsapp: 'WhatsApp', telefone: 'Telefone' };
      const ASSIN: Record<string, string> = { eletronica: 'Assinatura eletrônica por link', presencial: 'Assinatura presencial no dispositivo', manual: 'Assinatura manual em documento impresso (comprovante anexado)' };
      doc.secao('Aprovação do cliente', 90);
      doc.bloco('', `Aprovado${o.decidido_por_nome ? ` por ${o.decidido_por_nome}` : ''} em ${dh(o.aprovado_em)}${o.aprovacao_forma ? ` (${FORMA[o.aprovacao_forma] ?? o.aprovacao_forma})` : ''}, versão ${o.aprovado_versao ?? o.versao}.${o.aprovacao_obs ? ` Registro: ${o.aprovacao_obs}` : ''}`);
      if (o.assinatura_forma) {
        doc.campos([['Responsável', o.assinatura_nome], ['CPF', o.assinatura_doc ? String(o.assinatura_doc).replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4') : null], ['Data e horário', o.assinatura_em ? dh(o.assinatura_em) : null], ['Forma de assinatura', ASSIN[o.assinatura_forma] ?? o.assinatura_forma], ['Canal da autorização', o.aprovacao_canal ? CANAL[o.aprovacao_canal] : null], ['Identificador do registro', o.assinatura_ref], ['Versão aprovada', String(o.assinatura_versao ?? o.versao)], ['Verificação (SHA-256)', o.assinatura_hash ? String(o.assinatura_hash).slice(0, 16) + '…' : null]], 2);
        if (o.assinatura_consentimento) doc.bloco('Declaração', o.assinatura_consentimento);
        if (o.assinatura_forma === 'eletronica') doc.aviso('Assinatura eletrônica simples coletada pelo aplicativo NO NEGÓCIO O.S.; não é assinatura digital certificada ICP-Brasil.');
      }
      const sa = await svgTxt(o.empresa_id, o.assinatura_path ?? o.aprovacao_assinatura_path); if (sa) doc.assinaturas([{ svg: sa, titulo: `Cliente: ${o.assinatura_nome ?? o.decidido_por_nome ?? o.clientes?.nome ?? ''}`, quando: dh(o.assinatura_em ?? o.aprovado_em) }], 'Assinatura da aprovação');
    } else if (b.modo === 'manual') {
      // Área de aprovação para assinatura em papel: em branco, sem nenhuma assinatura fictícia.
      doc.secao('Aprovação do cliente', 150);
      doc.bloco('Declaração', 'Declaro que li e aprovo os serviços e valores apresentados neste orçamento.');
      doc.bloco('', 'Nome do responsável: ______________________________________________________________');
      doc.bloco('', 'CPF (opcional): ______________________________      Data da aprovação: ____ / ____ / ________');
      doc.assinaturas([{ svg: null, titulo: 'Assinatura do responsável pela aprovação' }], 'Assinatura');
    }
    doc.aviso('Valores sujeitos a alteração mediante nova avaliação técnica. Este orçamento não substitui nota fiscal.');
    rod = { emp, pag, total: t.total, cond: o.condicoes_pagamento, txid: `ORC${o.numero}` };
  } else if (b.tipo === 'entrada') {
    // Checklist de recebimento: id = id da O.S. (assistência interna).
    const { data: o } = await user.from('ordens_servico').select('id,empresa_id,numero,descricao,defeito,documento_empresa,clientes(nome,doc,whatsapp,telefone,email), equipamentos(nome,marca,modelo,serie,categoria)').eq('id', b.id).maybeSingle();
    if (!o) return json({ erro: 'sem acesso' }, 403);
    const { data: r } = await user.from('os_recebimento').select('protocolo,tipo_equipamento,acessorios,bloqueio_tela,obs_bloqueio,estado_geral,itens,recebido_em,recebido_por,assinatura_path,assinatura_em,acessorios_itens,marca,modelo').eq('os_id', o.id).maybeSingle();
    if (!r) return json({ erro: 'o recebimento ainda não foi registrado' }, 409);
    const { data: emp0 } = await user.from('empresas').select('*').eq('id', o.empresa_id).single(); const emp = o.documento_empresa?.empresa ?? emp0;
    const recUuid = /^[0-9a-f-]{36}$/i.test(String(r.recebido_por ?? ''));
    const { data: rm } = r.recebido_por && recUuid ? await admin.from('membros').select('nome').eq('empresa_id', o.empresa_id).eq('user_id', r.recebido_por).maybeSingle() : { data: null };
    empresaId = o.empresa_id; const cl: any = o.clientes; const eq: any = o.equipamentos;
    nome = `Recebimento-${pad(o.numero, 5)}-${slugNome(cl?.nome)}`;
    doc = await novoDoc(emp, { titulo: 'CHECKLIST DE RECEBIMENTO', numero: pad(o.numero, 5), vinculo: r.protocolo ? `Protocolo ${r.protocolo}` : null, idDoc: `Recebimento O.S. ${pad(o.numero, 5)}` });
    doc.secao('Cliente e equipamento');
    doc.campos([...cliente(cl).slice(0, 3), ['Equipamento', [r.tipo_equipamento, eq?.nome].filter(Boolean).join(' - ')], ['Marca', r.marca || eq?.marca], ['Modelo', r.modelo || eq?.modelo], ['Nº de série', eq?.serie], ['Recebimento', dh(r.recebido_em)], ['Recebido por', rm?.nome ?? (!recUuid ? r.recebido_por : null)]], 3);
    doc.bloco('Defeito relatado', o.defeito || o.descricao);
    const acs = ((r.acessorios_itens ?? []) as any[]).map((a) => `${a.nome}${a.qtd > 1 ? ` (x${a.qtd})` : ''}`); if (!acs.length && r.acessorios?.trim()) acs.push(r.acessorios.trim());
    doc.bloco('Acessórios recebidos', acs.length ? acs.join(', ') : 'Nenhum informado');
    if (r.bloqueio_tela) doc.bloco('Bloqueio de tela/senha', `Sim${r.obs_bloqueio ? ` - ${r.obs_bloqueio}` : ''} (a senha não é registrada)`);
    const tabelaChk = (itens: any[]) => doc.tabela([{ t: 'Item verificado', w: 40 }, { t: 'Condição', w: 20 }, { t: 'Observações', w: 40 }], itens.map((it) => { const c = COR_RECEB[it.estado] ?? [String(it.estado), CINZA]; return [it.item, { t: c[0], dot: c[1] }, it.obs || '-'] as Celula[]; }));
    // Item legado 'Registro fotografico' (substituido pelos campos de fotos): omitido nos documentos ainda nao assinados; recebimentos assinados ficam como emitidos.
    const semFoto = (l: any[]) => (r.assinatura_path ? l : l.filter((it: any) => it.item !== 'Registro fotogr\u00e1fico'));
    doc.secao('Checklist de recebimento', 90); tabelaChk(semFoto((r.itens ?? []) as any[]));
    if (r.estado_geral) doc.bloco('Estado geral', r.estado_geral);
    const { data: extras } = await user.from('os_equipamentos_extra').select('ordem,tipo_equipamento,marca,modelo,acessorios_itens,itens,estado_geral').eq('os_id', o.id).order('ordem');
    for (const x of (extras ?? []) as any[]) {
      doc.secao(`Equipamento ${x.ordem + 1}: ${x.tipo_equipamento}${x.marca ? ` - ${x.marca}` : ''}${x.modelo ? ` ${x.modelo}` : ''}`, 90);
      const a2 = ((x.acessorios_itens ?? []) as any[]).map((a) => `${a.nome}${a.qtd > 1 ? ` (x${a.qtd})` : ''}`).join(', '); doc.bloco('Acessórios recebidos', a2 || 'Nenhum informado'); tabelaChk(semFoto((x.itens ?? []) as any[])); if (x.estado_geral) doc.bloco('Estado geral', x.estado_geral);
    }
    const { data: midias } = await user.from('os_midias').select('path,fase,tipo,legenda,criado_em').eq('os_id', o.id).eq('tipo', 'foto').eq('fase', 'antes').order('criado_em');
    if (midias?.length) await doc.fotos('Fotos de antes (recebimento)', await fotosDe(doc, empresaId, midias, 'Antes'));
    doc.aviso('Este documento é o comprovante de recebimento do equipamento para análise. Não é aprovação de orçamento nem nota fiscal. O diagnóstico e o valor serão informados antes de qualquer serviço.');
    const se = await svgTxt(empresaId, r.assinatura_path); if (se) doc.assinaturas([{ svg: se, titulo: `Cliente: ${cl?.nome ?? ''}`, quando: r.assinatura_em ? dh(r.assinatura_em) : null }]);
    rod = { emp: { ...emp, doc_mostrar: { ...(emp.doc_mostrar ?? {}), pagamento: false } }, pag: null };
  } else if (b.tipo === 'retirada') {
    const { data: o } = await user.from('ordens_servico').select('id,empresa_id,numero,descricao,servico,garantia_dias,criado_em,tecnico_id,documento_empresa,clientes(nome,doc,whatsapp,telefone,email), equipamentos(nome,marca,modelo,serie,categoria)').eq('id', b.id).maybeSingle();
    if (!o) return json({ erro: 'sem acesso' }, 403);
    const { data: r } = await user.from('os_retirada').select('pronto_em,retirado_em,retirado_por_nome,retirado_documento,estado_conferido,obs,assinatura_path,assinatura_remota_path,assinatura_remota_nome,assinatura_remota_em').eq('os_id', o.id).maybeSingle();
    if (!r?.pronto_em) return json({ erro: 'a retirada ainda não foi registrada' }, 409);
    const pendenteR = !r.retirado_em; // antes do registro: termo em branco para assinatura manual
    const { data: emp0 } = await user.from('empresas').select('*').eq('id', o.empresa_id).single(); const emp = o.documento_empresa?.empresa ?? emp0;
    const { data: dg } = await user.from('os_diagnostico').select('defeito_constatado,solucao_proposta').eq('os_id', o.id).maybeSingle();
    const { data: ql } = await user.from('os_qualidade').select('itens,obs').eq('os_id', o.id).maybeSingle();
    const { data: rec } = await user.from('os_recebimento').select('acessorios,acessorios_itens').eq('os_id', o.id).maybeSingle();
    const { data: tm } = await admin.from('membros').select('nome').eq('empresa_id', o.empresa_id).eq('user_id', o.tecnico_id ?? '00000000-0000-0000-0000-000000000000').maybeSingle();
    empresaId = o.empresa_id; const cl: any = o.clientes; const eq: any = o.equipamentos; nome = `Retirada-${pad(o.numero, 5)}-${slugNome(cl?.nome)}`;
    doc = await novoDoc(emp, { titulo: 'CHECKLIST DE RETIRADA / ENTREGA', numero: pad(o.numero, 5), idDoc: `Retirada O.S. ${pad(o.numero, 5)}` });
    doc.secao('Cliente e equipamento');
    doc.campos([...cliente(cl).slice(0, 3), ['Equipamento', eq ? [eq.nome, eq.marca, eq.modelo].filter(Boolean).join(' ') : null], ['Nº de série', eq?.serie], ['Técnico responsável', tm?.nome], ['Pronto em', dh(r.pronto_em)], ['Retirada', pendenteR ? 'Data: ____/____/______' : dh(r.retirado_em)]], 3);
    const resumo = o.servico || dg?.solucao_proposta; doc.bloco('Resumo dos serviços realizados', resumo);
    const testes = ((ql?.itens ?? []) as any[]); if (testes.length) { doc.secao('Testes de funcionamento', 90); doc.tabela([{ t: 'Teste', w: 60 }, { t: 'Resultado', w: 25 }, { t: 'Obs.', w: 35 }], testes.map((it) => { const c = COR_QUAL[it.estado] ?? [String(it.estado), CINZA]; return [it.item, { t: c[0], dot: c[1] }, it.obs || '-'] as Celula[]; })); }
    const acs = ((rec?.acessorios_itens ?? []) as any[]).map((a) => `${a.nome}${a.qtd > 1 ? ` (x${a.qtd})` : ''}`); if (!acs.length && rec?.acessorios?.trim()) acs.push(rec.acessorios.trim());
    if (acs.length) doc.bloco('Acessórios devolvidos', acs.join(', '));
    doc.bloco('Condições finais do equipamento', ql?.obs); doc.bloco('Observações', r.obs);
    if (o.garantia_dias) doc.bloco('Garantia', `${o.garantia_dias} dias. ${emp.garantia_padrao ?? ''}`);
    const { data: midias } = await user.from('os_midias').select('path,fase,tipo,legenda,criado_em').eq('os_id', o.id).eq('tipo', 'foto').eq('fase', 'depois').order('criado_em');
    if (midias?.length) await doc.fotos('Fotos de depois (entrega)', await fotosDe(doc, empresaId, midias, 'Depois'));
    doc.secao('Declaração de retirada', 150);
    doc.bloco('', `Declaro que retirei o equipamento acima descrito${pendenteR ? ' em ____/____/______' : ` em ${dh(r.retirado_em)}`}, que conferi o seu estado e recebi tudo o que foi entregue à assistência.`);
    doc.bloco('Retirado por', pendenteR ? '______________________________   Documento: ____________________' : `${r.retirado_por_nome}${r.retirado_documento ? `  ·  Documento: ${r.retirado_documento}` : ''}`);
    const sd = await svgTxt(empresaId, r.assinatura_path); const sr = await svgTxt(empresaId, r.assinatura_remota_path);
    if (pendenteR) doc.assinaturas([{ svg: null, titulo: 'Assinatura de quem retirou' }], 'Assinatura');
    else if (sd || sr) doc.assinaturas([{ svg: sd ?? sr, titulo: `Retirado por: ${r.retirado_por_nome}`, quando: sd ? dh(r.retirado_em) : dh(r.assinatura_remota_em ?? r.retirado_em) }], 'Assinatura');
    doc.aviso('Este documento é um termo de retirada e não é nota fiscal.');
    rod = { emp: { ...emp, doc_mostrar: { ...(emp.doc_mostrar ?? {}), pagamento: false } }, pag: null };
  } else {
    const { data: pg } = await user.from('pagamentos').select('id,valor,forma,pago_em,empresa_id,parcelas(numero,valor,contas_receber(descricao,clientes(nome,doc),ordens_servico(numero)))').eq('id', b.id).maybeSingle();
    if (!pg) return json({ erro: 'sem acesso' }, 403);
    const { data: emp } = await user.from('empresas').select('*').eq('id', pg.empresa_id).single();
    empresaId = pg.empresa_id; const par: any = (pg as any).parcelas; const cr = par?.contas_receber; const cod = pg.id.slice(0, 8).toUpperCase(); nome = `Recibo-${cod}-${slugNome(cr?.clientes?.nome)}`;
    doc = await novoDoc(emp, { titulo: 'RECIBO DE PAGAMENTO', numero: cod, vinculo: cr?.ordens_servico ? `O.S. ${pad(cr.ordens_servico.numero, 5)}` : null, idDoc: `Recibo ${cod}` });
    doc.secao('Pagamento recebido');
    doc.campos([['Recebemos de', cr?.clientes?.nome], ['CPF/CNPJ', cr?.clientes?.doc], ['Data do pagamento', data(pg.pago_em)], ['Forma', pg.forma], ['Referente a', `${cr?.descricao ?? 'serviço prestado'}${par?.numero ? ` - parcela ${par.numero}` : ''}`]], 2);
    doc.destaque('VALOR RECEBIDO', Number(pg.valor));
    doc.assinaturas([{ svg: null, titulo: emp.responsavel || emp.nome }], 'Assinatura');
    doc.aviso('Este documento é um recibo de pagamento e não é nota fiscal.');
    rod = { emp: { ...emp, doc_mostrar: { ...(emp.doc_mostrar ?? {}), pagamento: false } }, pag: null };
  }
  if (rod) doc.pagamento(rod);
  const bytes = await doc.bytes();

  // Prévia: um único arquivo por O.S., sobrescrito a cada geração (não acumula documentos).
  const path = previa ? `${empresaId}/pdf/previa-${previaId}.pdf` : `${empresaId}/pdf/${nome}-${Date.now()}.pdf`;
  const up = await admin.storage.from('midias').upload(path, bytes, { contentType: 'application/pdf', upsert: previa });
  if (up.error) return json({ erro: 'falha ao gerar o arquivo' }, 500);
  const { data: s } = await admin.storage.from('midias').createSignedUrl(path, 600);
  return json({ url: s?.signedUrl, nome: `${nome}.pdf`, expira_em_s: 600 });
});
