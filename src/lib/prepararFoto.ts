import * as ImageManipulator from 'expo-image-manipulator';
// Compressão inteligente: só reduz fotos muito grandes (lado maior > 1600 px), mantendo boa qualidade (JPEG 80%) para que
// números de série, componentes, vazamentos e danos continuem legíveis. Qualquer falha usa a foto original.
const LADO_MAX = 1600;
export async function prepararFoto(a: { uri: string; width?: number; height?: number; mimeType?: string | null }): Promise<{ uri: string; mime: string }> {
  const mime = a.mimeType ?? 'image/jpeg';
  try {
    const maior = Math.max(a.width ?? 0, a.height ?? 0);
    if (!maior || maior <= LADO_MAX) return { uri: a.uri, mime };
    const horizontal = (a.width ?? 0) >= (a.height ?? 0);
    const r = await ImageManipulator.manipulateAsync(a.uri, [{ resize: horizontal ? { width: LADO_MAX } : { height: LADO_MAX } }], { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG });
    return { uri: r.uri, mime: 'image/jpeg' };
  } catch { return { uri: a.uri, mime }; }
}
