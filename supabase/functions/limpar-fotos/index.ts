import { createClient } from 'jsr:@supabase/supabase-js@2';

// Retenção de fotos: 8 meses depois da finalização (ou cancelamento) da O.S. Apaga só as FOTOS (atendimento e odômetro do KM).
// A O.S., valores, assinaturas e documentos permanecem. Executada todos os dias pelo agendador do banco (pg_cron).
// Só remove o que já venceu: a regra do prazo fica no banco (fotos_expiradas / fotos_expiradas_confirmar), não em quem chama.
const BUCKET = 'midias';
Deno.serve(async () => {
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data, error } = await sb.rpc('fotos_expiradas', { p_lote: 100 });
  if (error) return new Response(JSON.stringify({ erro: 'consulta' }), { status: 500 });
  let os = 0, arquivos = 0, falhas = 0;
  for (const l of (data ?? []) as { os_id: string; caminhos: string[] }[]) {
    const caminhos = (l.caminhos ?? []).filter(Boolean);
    if (caminhos.length) {
      const r = await sb.storage.from(BUCKET).remove(caminhos);
      if (r.error) { falhas++; continue; } // não confirma: tenta de novo amanhã
      arquivos += caminhos.length;
    }
    const c = await sb.rpc('fotos_expiradas_confirmar', { p_os: l.os_id });
    if (c.error) falhas++; else os++;
  }
  return new Response(JSON.stringify({ os, arquivos, falhas }), { headers: { 'Content-Type': 'application/json' } });
});
