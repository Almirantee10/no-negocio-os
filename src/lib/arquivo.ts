import { Platform } from 'react-native';
// Salva/compartilha um arquivo de texto gerado no app (web: download; celular: folha de compartilhamento).
export async function salvarTexto(nome: string, conteudo: string, mime = 'text/csv'): Promise<void> {
  if (Platform.OS === 'web') {
    const u = URL.createObjectURL(new Blob([conteudo], { type: mime + ';charset=utf-8' })); const a = document.createElement('a'); a.href = u; a.download = nome; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000); return;
  }
  const FS = require('expo-file-system/legacy'); const Sharing = require('expo-sharing'); const destino = `${FS.cacheDirectory}${nome}`;
  await FS.writeAsStringAsync(destino, conteudo, { encoding: FS.EncodingType.UTF8 });
  if (!(await Sharing.isAvailableAsync())) throw new Error('Compartilhamento indisponível neste dispositivo.');
  await Sharing.shareAsync(destino, { mimeType: mime, dialogTitle: nome });
}
