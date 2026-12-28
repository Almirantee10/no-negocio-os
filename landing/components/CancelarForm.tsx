'use client';
import { useEffect, useState } from 'react';
import { SUPABASE_KEY, SUPABASE_URL } from '@/lib/crm';

// Cancelamento sem acesso à conta: o cliente confirma pelo e-mail da contratação (link pessoal, 1 hora, uso único).
async function chamar(body: Record<string, unknown>) {
  const r = await fetch(`${SUPABASE_URL}/functions/v1/cancelamento`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j?.erro ?? 'Não foi possível concluir agora. Tente novamente.'); return j;
}
const brl = (n: number) => 'R$ ' + Number(n).toFixed(2).replace('.', ',');
export function CancelarForm() {
  const [token, setToken] = useState(''); const [email, setEmail] = useState(''); const [motivo, setMotivo] = useState('');
  const [info, setInfo] = useState<{ plano: string; valor: number; dentro_garantia: boolean; prazo_fim: string } | null>(null);
  const [msg, setMsg] = useState<string | null>(null); const [erro, setErro] = useState<string | null>(null); const [ocupado, setOcupado] = useState(false); const [fim, setFim] = useState<{ protocolo?: string; mensagem?: string; status?: string } | null>(null);
  useEffect(() => {
    const t = new URLSearchParams(window.location.hash.slice(1)).get('t'); if (!t) return; setToken(t); window.history.replaceState(null, '', window.location.pathname);
    chamar({ acao: 'publico_info', token: t }).then(setInfo).catch((e) => setErro(e.message));
  }, []);
  async function pedir(e: React.FormEvent) { e.preventDefault(); setErro(null); setOcupado(true); try { const r = await chamar({ acao: 'publico_pedir', email: email.trim() }); setMsg(r.mensagem); } catch (x) { setErro((x as Error).message); } finally { setOcupado(false); } }
  async function confirmar() { setErro(null); setOcupado(true); try { setFim(await chamar({ acao: 'publico_confirmar', token, motivo: motivo.trim() })); } catch (x) { setErro((x as Error).message); } finally { setOcupado(false); } }
  if (fim) return (<div className="caixa-garantia"><h2>Pedido recebido</h2><p>{fim.mensagem ?? 'Sua assinatura foi cancelada e não haverá novas cobranças.'}</p>{fim.protocolo ? <p>Protocolo: <strong>{fim.protocolo}</strong></p> : null}{fim.status === 'reembolso_processando' ? <p>O reembolso integral está sendo processado. Enviaremos um e-mail quando for concluído.</p> : null}</div>);
  if (token && info) return (<div className="caixa-garantia"><h2>{info.dentro_garantia ? 'Cancelar e receber o reembolso integral' : 'Cancelar assinatura'}</h2>
    <p>Plano {info.plano.toUpperCase()} · {brl(info.valor)}</p>
    <p>{info.dentro_garantia ? `Você está dentro da garantia de 7 dias (até ${new Date(info.prazo_fim).toLocaleDateString('pt-BR')}) e receberá 100% do valor pago, sem taxas.` : 'O prazo da garantia de 7 dias terminou. Você pode cancelar a assinatura para impedir novas cobranças.'}</p>
    <label style={{ display: 'grid', gap: 6, margin: '12px 0' }}>Motivo (opcional)<textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={300} rows={3} /></label>
    {erro ? <p className="ruim">{erro}</p> : null}
    <button className="btn btn-primario" disabled={ocupado} onClick={confirmar}>{ocupado ? 'Enviando…' : info.dentro_garantia ? 'Confirmar cancelamento e solicitar reembolso' : 'Confirmar cancelamento'}</button></div>);
  return (<form className="caixa-garantia" onSubmit={pedir}><h2>Solicitar cancelamento</h2>
    <p>Informe o e-mail usado na contratação. Enviaremos um link pessoal para você confirmar o pedido. Não é preciso ter ativado a conta.</p>
    <label style={{ display: 'grid', gap: 6, margin: '12px 0' }}>E-mail da contratação<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
    {erro ? <p className="ruim">{erro}</p> : null}{msg ? <p className="bom">{msg}</p> : null}
    <button className="btn btn-primario" disabled={ocupado || !!msg}>{ocupado ? 'Enviando…' : 'Receber link de confirmação'}</button></form>);
}
