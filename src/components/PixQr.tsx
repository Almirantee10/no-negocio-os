import React, { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import QRCode from 'qrcode';
import { pixPayload } from '../lib/pix';
import { Texto } from './ui';

export function PixQr({ chave, valor, nome, cidade, txid }: { chave: string; valor: number; nome: string; cidade: string; txid?: string }) {
  const { payload, m } = useMemo(() => { const payload = pixPayload({ chave, valor, nome, cidade, txid }); const q = QRCode.create(payload, { errorCorrectionLevel: 'M' }); return { payload, m: q.modules }; }, [chave, valor, nome, cidade, txid]);
  const n = m.size; const S = 220; const c = S / (n + 2);
  const rects: React.ReactElement[] = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (m.get(x, y)) rects.push(<Rect key={`${x}-${y}`} x={(x + 1) * c} y={(y + 1) * c} width={c + 0.4} height={c + 0.4} fill="#000" />);
  return (
    <View style={{ alignItems: 'center', gap: 8 }}>
      <View testID="pix-qr" style={{ backgroundColor: '#fff', padding: 4, borderRadius: 8 }}><Svg width={S} height={S}><Rect width={S} height={S} fill="#fff" />{rects}</Svg></View>
      <Texto muted style={{ fontSize: 12, textAlign: 'center' }}>Pix copia e cola:</Texto>
      <View testID="pix-copia"><Texto style={{ fontSize: 11 }}>{payload}</Texto></View>
      <Texto muted style={{ textAlign: 'center' }}>Pix estático: o pagamento NÃO é confirmado automaticamente. Confira no seu banco e registre o recebimento aqui.</Texto>
    </View>
  );
}
