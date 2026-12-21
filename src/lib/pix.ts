// Pix estatico (BR Code). NAO ha confirmacao automatica de pagamento: o recebimento deve ser conferido e registrado manualmente.
export function crc16(s: string): string {
  let c = 0xffff;
  for (let i = 0; i < s.length; i++) { c ^= s.charCodeAt(i) << 8; for (let k = 0; k < 8; k++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff; }
  return c.toString(16).toUpperCase().padStart(4, '0');
}
const f = (id: string, v: string) => id + String(v.length).padStart(2, '0') + v;
const limpa = (s: string, n: number) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 ]/g, '').toUpperCase().trim().slice(0, n);
export function pixPayload(o: { chave: string; valor?: number; nome: string; cidade: string; txid?: string }): string {
  const chave = o.chave.trim(); if (!chave) throw new Error('Chave Pix não informada');
  const conta = f('00', 'br.gov.bcb.pix') + f('01', chave);
  const corpo = f('00', '01') + f('26', conta) + f('52', '0000') + f('53', '986')
    + (o.valor && o.valor > 0 ? f('54', o.valor.toFixed(2)) : '') + f('58', 'BR')
    + f('59', limpa(o.nome, 25) || 'RECEBEDOR') + f('60', limpa(o.cidade, 15) || 'BRASIL')
    + f('62', f('05', (o.txid ?? '***').replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***'));
  const sem = corpo + '6304'; return sem + crc16(sem);
}
