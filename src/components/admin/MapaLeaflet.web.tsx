import React, { useEffect, useRef } from 'react';
import { View } from 'react-native';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import 'leaflet.heat';
import { valorCor, type Cor, type Ponto } from '../../lib/adminMapa';

const PREC: Record<string, string> = { endereco: 'endereço', cep: 'CEP', cidade: 'aproximada (município)', estado: 'aproximada (estado)' };
function linha(r: string, v: string) { const d = document.createElement('div'); const b = document.createElement('b'); b.textContent = r + ': '; d.appendChild(b); d.appendChild(document.createTextNode(v)); return d; }
function ficha(p: Ponto, onAbrir: (id: string) => void) {
  const box = document.createElement('div'); box.style.minWidth = '210px'; box.style.fontSize = '13px'; box.style.lineHeight = '1.5';
  const h = document.createElement('div'); h.textContent = p.nome; h.style.fontWeight = '800'; h.style.fontSize = '15px'; box.appendChild(h);
  [['Local', `${p.cidade}/${p.uf}`], ['Segmento', p.segmento], ['Plano', p.plano], ['Assinatura', p.status.replace(/_/g, ' ')], ['Usuários', String(p.usuarios)], ['O.S. criadas', String(p.os)],
    ['Última atividade', p.ultima ? new Date(p.ultima).toLocaleDateString('pt-BR') : '—'], ['Localização', PREC[p.precisao] ?? p.precisao]].forEach(([r, v]) => box.appendChild(linha(r!, v!)));
  const bt = document.createElement('div'); bt.style.cssText = 'display:flex;gap:6px;margin-top:8px';
  const mk = (t: string, f: () => void, pri: boolean) => { const b = document.createElement('button'); b.textContent = t; b.style.cssText = `padding:6px 10px;border-radius:8px;border:1px solid #16A34A;cursor:pointer;font-weight:700;background:${pri ? '#16A34A' : '#fff'};color:${pri ? '#fff' : '#16A34A'}`; b.onclick = f; return b; };
  bt.appendChild(mk('Visualizar empresa', () => onAbrir(p.id), true));
  if (p.whatsapp) bt.appendChild(mk('Entrar em contato', () => window.open(`https://wa.me/55${p.whatsapp!.replace(/\D/g, '').replace(/^55/, '')}`, '_blank', 'noopener'), false));
  box.appendChild(bt); return box;
}
export function MapaLeaflet({ pontos, cores, por, calor, onAbrir }: { pontos: Ponto[]; cores: Record<string, string>; por: Cor; calor: boolean; onAbrir: (id: string) => void }) {
  const el = useRef<HTMLDivElement | null>(null); const mapa = useRef<L.Map | null>(null); const camada = useRef<L.Layer | null>(null);
  useEffect(() => {
    if (!el.current || mapa.current) return;
    const m = L.map(el.current, { zoomControl: true, minZoom: 3 }).setView([-14.2, -51.9], 4);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap' }).addTo(m);
    mapa.current = m; return () => { m.remove(); mapa.current = null; };
  }, []);
  useEffect(() => {
    const m = mapa.current; if (!m) return;
    if (camada.current) { m.removeLayer(camada.current); camada.current = null; }
    if (!pontos.length) return;
    let c: L.Layer;
    if (calor) c = (L as any).heatLayer(pontos.map((p) => [p.lat, p.lng, 1]), { radius: 28, blur: 22, maxZoom: 9 });
    else {
      const g = (L as any).markerClusterGroup({ showCoverageOnHover: false, maxClusterRadius: 50 });
      pontos.forEach((p) => { const mk = L.circleMarker([p.lat, p.lng], { radius: 9, color: '#fff', weight: 2, fillColor: cores[valorCor(p, por)] ?? '#6B7280', fillOpacity: 0.95 }); mk.bindPopup(() => ficha(p, onAbrir)); g.addLayer(mk); });
      c = g;
    }
    c.addTo(m); camada.current = c;
    try { const b = L.latLngBounds(pontos.map((p) => [p.lat, p.lng] as [number, number])); m.fitBounds(b.pad(0.2), { maxZoom: 8 }); } catch { /* sem pontos */ }
  }, [pontos, cores, por, calor, onAbrir]);
  return <View style={{ height: 520, borderRadius: 14, overflow: 'hidden', borderWidth: 1, borderColor: '#0002' }}><div ref={el} style={{ width: '100%', height: '100%' }} /></View>;
}
