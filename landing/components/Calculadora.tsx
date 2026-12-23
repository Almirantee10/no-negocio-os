'use client';
import { useState } from 'react';
import { PLANOS, brl } from '@/lib/config';
import { track } from '@/lib/track';

function Slider({ rotulo, valor, set, min, max, passo, sufixo }: { rotulo: string; valor: number; set: (n: number) => void; min: number; max: number; passo: number; sufixo: string }) {
  return (<label className="campo"><span className="campo-linha"><span>{rotulo}</span><strong>{valor}{sufixo}</strong></span>
    <input type="range" min={min} max={max} step={passo} value={valor} onChange={(e) => set(Number(e.target.value))} onPointerUp={() => track('uso_calculadora')} /></label>);
}
function Num({ rotulo, valor, set }: { rotulo: string; valor: number; set: (n: number) => void }) {
  return (<label className="campo"><span>{rotulo}</span><input className="entrada" inputMode="decimal" value={valor} onChange={(e) => set(Math.max(0, Number(e.target.value.replace(',', '.')) || 0))} /></label>);
}
export function Calculadora() {
  const [horas, setHoras] = useState(5); const [vHora, setVHora] = useState(150);
  const [km, setKm] = useState(100); const [vKm, setVKm] = useState(2.5); const [pecas, setPecas] = useState(200);
  const mensal = horas * vHora + km * vKm + pecas; const anual = mensal * 12; const pro = PLANOS[0];
  return (
    <div className="cartao calc">
      <Slider rotulo="Horas trabalhadas e não cobradas" valor={horas} set={setHoras} min={0} max={40} passo={1} sufixo="h" />
      <Num rotulo="Valor da sua hora (R$)" valor={vHora} set={setVHora} />
      <Slider rotulo="KM não cobrados por mês" valor={km} set={setKm} min={0} max={1000} passo={10} sufixo=" km" />
      <Num rotulo="Valor por KM (R$)" valor={vKm} set={setVKm} />
      <Num rotulo="Peças e serviços esquecidos por mês (R$)" valor={pecas} set={setPecas} />
      <hr />
      <div className="perdas"><div><small>Perda mensal estimada</small><p className="perda">{brl(mensal)}</p></div><div><small>Perda anual estimada</small><p className="perda">{brl(anual)}</p></div></div>
      <p className="comp">A mensalidade do plano PRO é de {brl(pro.normal)}. {mensal > pro.normal ? `Os valores que você informou superam a mensalidade em ${brl(mensal - pro.normal)}.` : 'Ajuste os valores para o seu caso.'}</p>
      <p className="nota">Simulação ilustrativa baseada nos valores informados por você. Não representa garantia de economia ou de ganho.</p>
    </div>);
}
