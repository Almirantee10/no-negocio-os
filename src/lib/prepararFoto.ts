import * as ImageManipulator from 'expo-image-manipulator';
// Compressão inteligente: só reduz fotos muito grandes (lado maior > 2048 px), mantendo qualidade alta (JPEG 85%) para que
// números de série, componentes, vazamentos e danos continuem legíveis. Qualquer falha usa a foto original.
const LADO_MAX = 2048;
export async function prepararFoto(a: { uri: string; width?: number; height?: number; mimeType?: string | null }): Promise<{ uri: string; mime: string }> {
  const mime = a.mimeType ?? 'image/jpeg';
  try {
    const maior = Math.max(a.width ?? 0, a.height ?? 0);
    if (!maior || maior <= LADO_MAX) return { uri: a.uri, mime };
    const horizontal = (a.width ?? 0) >= (a.height ?? 0);
    const r = await ImageManipulator.manipulateAsync(a.uri, [{ resize: horizontal ? { width: LADO_MAX } : { height: LADO_MAX } }], { compress: 0.85, format: ImageManipulator.SaveFormat.JPEG });
    return { uri: r.uri, mime: 'image/jpeg' };
  } catch { return { uri: a.uri, mime }; }
}
