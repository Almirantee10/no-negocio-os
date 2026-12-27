import { createClient } from 'jsr:@supabase/supabase-js@2';
import { PDFDocument, StandardFonts, rgb } from 'npm:pdf-lib@1.17.1';
import QRCode from 'npm:qrcode@1.5.4';

// Etiqueta do aparelho (80 x 50 mm) com QR que abre a O.S. no sistema (exige login). Sem senhas, valores ou dados sensiveis.
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type, authorization, apikey, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const seguro = (s: string) => s.replace(/[\u2013\u2014]/g, '-').replace(/[^\x09\x0A\x20-\x7E\u00A0-\u00FF]/g, '?');
const data = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '');

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return json({ erro: 'metodo nao permitido' }, 405);
  const auth = req.headers.get('Authorization'); if (!auth) return json({ erro: 'nao autenticado' }, 401);
  let b: { id?: string; base?: string }; try { b = await req.json(); } catch { return json({ erro: 'requisicao invalida' }, 400); }
  if (!/^[0-9a-f-]{36}$/i.test(b.id ?? '')) return json({ erro: 'requisicao invalida' }, 400);
  const url = Deno.env.get('SUPABASE_URL')!;
  const user = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  const { data: u } = await user.auth.getUser(auth.replace(/^Bearer\s+/i, '')); if (!u?.user) return json({ erro: 'nao autenticado' }, 401);

  // Leitura pela RLS do usuario: outra empresa => 403
  const { data: o } = await user.from('ordens_servico').select('id,empresa_id,numero,tipo_negocio,clientes(nome), equipamentos(nome,marca,modelo)').eq('id', b.id).maybeSingle();
  if (!o) return json({ erro: 'sem acesso' }, 403);
  if (o.tipo_negocio !== 'interna') return json({ erro: 'a etiqueta e da assistencia tecnica' }, 409);
  const { data: r } = await user.from('os_recebimento').select('protocolo,tipo_equipamento,recebido_em').eq('os_id', o.id).maybeSingle();
  if (!r) return json({ erro: 'registre o recebimento antes de gerar a etiqueta' }, 409);
  const { data: emp } = await user.from('empresas').select('nome,nome_comercial').eq('id', o.empresa_id).single();

  const base = /^https?:\/\/[A-Za-z0-9.\-]+(:\d+)?$/.test(b.base ?? '') ? b.base! : null;
  const conteudo = base ? `${base}/os/${o.id}` : `${r.protocolo}`;
  const pdf = await PDFDocument.create(); const font = await pdf.embedFont(StandardFonts.Helvetica); const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const W = 227, H = 142;
  const nomeCli = String((o as any).clientes?.nome ?? '').trim().split(/\s+/); const cli = nomeCli.length > 1 ? `${nomeCli[0]} ${nomeCli[nomeCli.length - 1][0]}.` : nomeCli[0] ?? '';
  const eq: any = (o as any).equipamentos;
  const { data: extras } = await user.from('os_equipamentos_extra').select('tipo_equipamento,marca,modelo,ordem').eq('os_id', o.id).order('ordem');
  // Uma etiqueta por equipamento: o principal e os adicionais da mesma O.S. (mesmo protocolo e mesmo QR).
  const lista = [{ tipo: r.tipo_equipamento ?? '', mm: eq ? (`${eq.marca ?? ''} ${eq.modelo ?? ''}`.trim() || eq.nome) : '' }, ...(extras ?? []).map((x: any) => ({ tipo: x.tipo_equipamento ?? '', mm: `${x.marca ?? ''} ${x.modelo ?? ''}`.trim() }))];
  lista.forEach((it, idx) => {
    const pg = pdf.addPage([W, H]);
    const q: any = QRCode.create(conteudo, { errorCorrectionLevel: 'M' }); const n = q.modules.size; const lado = 104; const k = lado / (n + 4); const x0 = 8, y0 = (H - lado) / 2;
    for (let rr = 0; rr < n; rr++) for (let c = 0; c < n; c++) if (q.modules.get(rr, c)) pg.drawRectangle({ x: x0 + (c + 2) * k, y: y0 + lado - (rr + 3) * k, width: k + 0.15, height: k + 0.15, color: rgb(0, 0, 0) });
    const tx = x0 + lado + 6, max = W - tx - 6;
    const linha = (t: string, y: number, sz: number, f = font) => { let txt = seguro(t); while (txt.length > 1 && f.widthOfTextAtSize(txt, sz) > max) txt = txt.slice(0, -1); pg.drawText(txt, { x: tx, y, size: sz, font: f }); };
    linha(emp?.nome_comercial || emp?.nome || '', H - 20, 8, bold);
    linha(r.protocolo, H - 40, 11, bold);
    linha(lista.length > 1 ? `O.S. #${o.numero} - Equip. ${idx + 1}/${lista.length}` : `O.S. #${o.numero}`, H - 56, lista.length > 1 ? 8.5 : 10, bold);
    linha(cli, H - 72, 9);
    linha(it.tipo, H - 86, 9);
    if (it.mm) linha(it.mm, H - 99, 8);
    linha(`Entrada ${data(r.recebido_em)}`, H - 113, 8);
    linha('Escaneie para abrir a O.S.', H - 128, 6.5);
  });
  const bytes = await pdf.save();

  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  { const lim = await admin.rpc('limite_pub', { p_chave: `etq-u:${u.user.id}`, p_max: 60, p_janela_seg: 600 }); if (!lim.error && lim.data === false) return json({ erro: 'Muitas solicitações em pouco tempo. Aguarde alguns minutos e tente novamente.' }, 429); }   // limite por usuário (se o banco falhar, não bloqueia)
  const path = `${o.empresa_id}/pdf/etiqueta-${r.protocolo}-${Date.now()}.pdf`;
  const up = await admin.storage.from('midias').upload(path, bytes, { contentType: 'application/pdf' }); if (up.error) return json({ erro: 'falha ao gerar o arquivo' }, 500);
  const { data: s } = await admin.storage.from('midias').createSignedUrl(path, 600);
  return json({ url: s?.signedUrl, nome: `etiqueta-${r.protocolo}.pdf`, expira_em_s: 600 });
});
